"""Independent explicit native public RGB color resolution and composed HDR replay."""
import gzip,hashlib,importlib.util,json,math,struct,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
P=ROOT/'evidence/qualification/native-color-resolution'
D=lambda x:struct.unpack('>f',bytes.fromhex(x))[0]
F=lambda x:struct.unpack('>f',struct.pack('>f',x))[0]
W=lambda x:struct.pack('>f',x).hex()
def transfer(x):
    a=abs(x)
    return math.copysign(F(a*D("3d9e8391")) if a<=D("3d25aee6") else F(F(F(a*D("3f72a76f"))+D("3d55891a"))**D("4019999a")),x)
def matrix(v,m):
    return [F(F(F(a[0]*v[0])+F(a[1]*v[1]))+F(a[2]*v[2])) if a[2]!=0 else F(F(a[0]*v[0])+F(a[1]*v[1])) for a in m]
def csv(x):return ','.join(x)
def main():
    d=json.loads((P/'receipt.json').read_text())
    assert d['target']=='25F80 / Apple M2'
    for k,h in d['sources'].items():assert hashlib.sha256((P/k).read_bytes()).hexdigest()==h
    assert d['matrixWords']==['3f9cc986','be6617c2','00000000','bd2c0831','3f855cfb','00000000','bca161e5','bda0f909','3f8c87fd']
    v=list(map(D,d['matrixWords']));m=[v[i:i+3] for i in (0,3,6)]
    spec=importlib.util.spec_from_file_location('hdr',ROOT/'native/verify-native-hdr-producer.py');hdr=importlib.util.module_from_spec(spec);spec.loader.exec_module(hdr)
    rows=[];counts={};exact={};errors={'srgb':0.,'p3':0.,'chain':0.}
    for name,batch in d['batches'].items():
        data=(P/batch['path']).read_bytes();assert hashlib.sha256(data).hexdigest()==batch['sha256']
        samples=[json.loads(l) for l in gzip.decompress(data).splitlines()]
        counts[name]=len(samples)
        if name=='modifiers':
            for r in samples:
                z=r['base'][:3]+[W(F(D(r['base'][3])*D(r['opacity1']))*D(r['opacity2']))]
                assert r['opacityResult']==z+['nil'] and r['first']==z+[r['h1']] and r['second']==z+[r['h2']]
                rows.append('M '+' '.join([csv(r['base'][:4]),r['opacity1'],r['opacity2'],r['h1'],r['h2'],csv(z)]))
            continue
        s={r['id']:r for r in samples if r['space']=='srgb'}
        for r in samples:
            a=list(map(D,r['input']));space=r['space'];x=a[:3]
            if space!='linear':x=list(map(transfer,x))
            if space=='p3':
                v=s[r['id']]['r'][:3];assert list(map(W,matrix(list(map(D,v)),m)))==r['r'][:3]
                rows.append('P '+csv(v)+' '+csv(r['r'][:3]))
                x=matrix(x,m)
            if space=='linear':assert r['input']==r['r']
            else:
                for f,y in zip(x,map(D,r['r'][:3])):
                    e=abs(f-y)/max(1,abs(y));errors[space]=max(errors[space],e)
                    assert e<=(5e-7 if space=='srgb' else 2e-6)
                    exact[space]=exact.get(space,0)+(W(f)==W(y))
            assert r['hdr']==r['r'] and r['head']=='nil' and r['input'][3]==r['r'][3]
            rows.append('C '+' '.join([space,csv(r['input']),csv(r['r'])]))
            if name=='chain':
                z=struct.unpack('<5f',bytes.fromhex(r['payload']))
                # Independent full path. Near cancellation amplifies errors.
                p=hdr.encode(x+[a[3],None])
                for i,(u,y) in enumerate(zip(p,z)):
                    e=abs(u-y)/max(1,abs(y));errors['chain']=max(errors['chain'],e)
                    if i>=3:assert W(u)==W(y)
                    else:assert e<=.001
                rows.append('H '+' '.join([space,csv(r['input']),csv(map(W,z))]))
    assert counts=={'discovery':9216,'heldOut':12288,'chain':3072,'modifiers':2048}
    path=P/'replay.tsv';out='\n'.join(rows)+'\n'
    if '--generate' in sys.argv:path.write_text(out)
    else:assert path.read_text()==out
    print(json.dumps({'contexts':counts,'exactTransferChannels':exact,'maxNormalizedError':errors}))
if __name__=='__main__':main()

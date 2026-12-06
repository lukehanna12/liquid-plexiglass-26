"""Prior mounted model -> captured optical operands -> owned direct execution.

Original producer and driver capture are retained unchanged. The diagnostic
binds a new explicitly declared source; no original source lineage is inferred.
"""
import argparse
import gzip
import hashlib
import json
import pathlib
import struct
from cases import DATA,ROOT

D=DATA/'active-handoff'
def sha(b):return hashlib.sha256(b).hexdigest()
def f(x):return struct.unpack('<f',struct.pack('<f',x))[0]
def derive():
    W=ROOT/'evidence/qualification/window-activation/bindings.json'
    C=ROOT/'evidence/qualification/native-controls/bindings.json'
    rows=[('window',str(i),r,r['observation'],r['style'],r['scheme'],r['active'],min(r['observation']['size'])) for i,r in enumerate(json.loads(W.read_text())['runs'])]
    rows += [('control',k,r,r['observations'][-1],'clear' if k.startswith('clear') else 'regular',k.split('-')[1],True,min(next(x['model']['bounds'][2:] for x in r['observations'][-1]['graph'] if x['class']=='CASDFElementLayer'))) for k,r in json.loads(C.read_text()).items()]
    result=[]
    for domain,k,r,obs,style,scheme,active,d in rows:
        central=r.get('central',r.get('binding'));b=bytes.fromhex(central['hex'])
        assert sha(b)==central['sha256'] and r['trace']['pending']==0 and not r['trace']['errors']
        filter_,=[t['inputs'] for x in obs['graph'] for t in x['filters'] if t['type']=='glassBackground']
        # Independently derive optical operands from the already observed
        # resolved extrema and active/inactive endpoint, not from the words.
        inner=max(-60,(-.8 if style=='regular' else -1)*d)
        ih=min(20,(.25 if style=='regular' else .36)*d)
        outer=.2*d if active else 0
        oh=.125*d if active else 0
        op=f(.3) if active and style=='regular' else 0
        fields=[inner,ih,outer,oh,-1,-.5,op]
        keys=['InnerRefractionAmount','InnerRefractionHeight','OuterRefractionAmount','OuterRefractionHeight','RefractionDistance0','RefractionDistance1','RefractionOpacity']
        assert [struct.pack('<d',v) for v in fields]==[struct.pack('<d',filter_['input'+s]) for s in keys],(domain,k,fields,[filter_['input'+s] for s in keys])
        expected=struct.pack('<6f',inner,1/ih,outer,1/oh if oh else float('inf'),-1,-.5)+struct.pack('<2e',op,1)
        match=[t for t in r['trace']['rows'] if t['size']==264 and (p:=bytes.fromhex(t['hex']))[48:]==b[48:] and struct.unpack_from('<f',p,8)[0]==4]
        assert match and len(set(t['sha256'] for t in match))==1,(domain,k,len(match))
        t=match[0];raw=bytes.fromhex(t['hex']);assert sha(raw)==t['sha256']
        assert raw[64:88]+raw[240:242]+raw[256:258]==expected,(domain,k)
        result.append(dict(domain=domain,id=k,style=style,scheme=scheme,profile='active' if active else 'inactive',dimension=d,scale=2,hex=raw.hex(),sha256=t['sha256'],refractionHex=expected.hex(),activeOuter=bool(op)))
    return result,{'window':sha(W.read_bytes()),'control':sha(C.read_bytes())}

def generate(rows):
    out=[];seen=set()
    for r in rows:
        if r['sha256'] in seen:continue
        seen.add(r['sha256'])
        # Every raw 264-byte positive-mode payload is preserved; append only
        # explicit zero padding for the diagnostic shader's 272-byte ABI.
        raw=bytes.fromhex(r['hex']);p=list(struct.unpack_from('<12f',raw));hw,hh=p[:2]
        for seed in (0,2):
            for variant in ('original','zero-opacity','zero-amount'):
                b=bytearray(raw+bytes(8))
                if variant=='zero-opacity':struct.pack_into('<e',b,240,0)
                if variant=='zero-amount':struct.pack_into('<f',b,72,0)
                vertices=[]
                for X,Y,sx,sy,u,v in [(-1,1,-2,hh-4,.375,.4375),(1,1,-2,hh,.625,.4375),(1,-1,2,hh,.625,.5625),(-1,-1,2,hh-4,.375,.5625)]:
                    vertices.extend([X,Y,0,1,sx,sy,u,v])
                out.append(dict(name=f"{r['sha256'][:12]}-{seed}-{variant}",prefix=p,uniform=b.hex(),vertices=vertices,seed=seed,sourceWidth=32,sourceHeight=32,levels=1,format='half',sourceFiles=[f'source-{seed}.bin'],bindingSHA256=r['sha256'],activeOuter=r['activeOuter']))
    return out

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--generate',action='store_true');parser.add_argument('--capture',nargs=2,type=pathlib.Path);a=parser.parse_args()
    rows,hashes=derive();cs=generate(rows)
    if a.generate:
        D.mkdir(exist_ok=True)
        (D/'bindings.json').write_text(json.dumps(rows,indent=2)+'\n')
        (D/'bindings.tsv').write_text(''.join(' '.join(str(r[k]) for k in ['style','scheme','profile','dimension','scale','hex','refractionHex'])+'\n' for r in rows))
        (D/'cases.json').write_text(json.dumps(cs,indent=2)+'\n')
        print('bindings',len(rows),'draws',len(cs));return
    assert rows==json.loads((D/'bindings.json').read_text()) and cs==json.loads((D/'cases.json').read_text())
    assert (D/'bindings.tsv').read_text()==''.join(' '.join(str(r[k]) for k in ['style','scheme','profile','dimension','scale','hex','refractionHex'])+'\n' for r in rows)
    if a.capture:
        data=[]
        for c in cs:
            name=c['name'];x,y=[(d/(name+'.bin')).read_bytes() for d in a.capture]
            assert len(x)==2048 and x==y
            data.append(dict(name=name,hex=x.hex(),repeat=y.hex()))
        (D/'readbacks.json.gz').write_bytes(gzip.compress(json.dumps(data,separators=(',',':')).encode(),mtime=0))
    data=json.loads(gzip.decompress((D/'readbacks.json.gz').read_bytes()))
    assert [r['name'] for r in data]==[c['name'] for c in cs]
    assert all(r['hex']==r['repeat'] and len(bytes.fromhex(r['hex']))==2048 for r in data)
    changes=[]
    for i in range(0,len(cs),3):
        c=cs[i];original,b,z=[struct.unpack('<1024H',bytes.fromhex(r['hex'])) for r in data[i:i+3]]
        assert any(original)
        v=[sum(x!=y for x,y in zip(original,r)) for r in (b,z)]
        if c['activeOuter']:assert min(v)>0,(c['name'],v)
        else:assert v==[0,0],(c['name'],v)
        changes.append(dict(name=c['name'],activeOuter=c['activeOuter'],zeroOpacityWords=v[0],zeroAmountWords=v[1]))
    receipt=dict(bindingRows=len(rows),uniqueBindings=len(set(r['sha256'] for r in rows)),activeRows=sum(r['activeOuter'] for r in rows),exactBindingBytes=len(rows)*28,draws=len(cs),repeats=2,wordsPerRun=len(cs)*1024,priorSources=hashes,readbacksSHA256=sha((D/'readbacks.json.gz').read_bytes()),changes=changes)
    if a.capture:(D/'receipt.json').write_text(json.dumps(receipt,indent=2)+'\n')
    else:assert receipt==json.loads((D/'receipt.json').read_text())
    print(json.dumps(receipt))
if __name__=='__main__':main()

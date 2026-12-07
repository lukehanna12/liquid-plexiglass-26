"""Owned direct target shader control: coincident inactive blur distances.

Exact native bytes retained for separate raw/constant-first/constant-last
trios. Normalization is an owned finite execution projection, not recovered
native compositor raw packing or an equality proof for all shader states.
"""
import argparse,collections,gzip,hashlib,json,pathlib,struct,sys
ROOT=pathlib.Path(__file__).resolve().parents[2]
P=ROOT/'evidence/qualification/native-container-transfer-v1'
sys.path.insert(0,str(ROOT/'native/background-v1'))
import spatial as sp
sha=lambda b:hashlib.sha256(b).hexdigest()
def cases():
    rows=[];prior=sp.cases()
    fixt=[x.split() for x in (P/'transfer.tsv').read_text().splitlines()]
    for line in fixt[::5]:
        n=int(line[15]);idx=16+8*n
        for j in range(2):
            face=float(line[idx]);fields=list(map(float,line[idx+9:idx+27]));blur=list(map(float,line[idx+27:idx+32]));idx+=32+5*n
            for seed in (0,3):
                variant=(len(rows)//3)%4
                c=next(x for x in prior if x['name']==f'spatial-combined-{seed}-0-{variant}')
                b=bytearray.fromhex(c['uniform'])
                f=lambda x:struct.unpack('<f',struct.pack('<f',x))[0]
                def put(o,v):struct.pack_into('<f',b,48+o,v)
                def half(o,v):struct.pack_into('<e',b,48+o,v)
                for o,v in [(16,fields[1]),(20,1/fields[2]),(24,0),(28,float('inf')),(32,-face),(36,-.5*face),(40,5.625),(44,0),(48,0),(52,float('inf')),(56,fields[9]),(60,1/fields[10]),(72,0),(76,0),(152,0)]:put(o,v)
                for o,v in [(180,0),(182,face),(188,0),(190,0),(192,0),(194,0),(202,0),(204,1),(206,0),(208,1)]:half(o,v)
                w=[blur[0],f(blur[0]-blur[1]),f(blur[1]-blur[2]),f(blur[2]-blur[3])]
                for kind in ('coincident','constant-first','constant-last'):
                    u=bytearray(b)
                    ww=w if kind=='coincident' else [w[0] if kind=='constant-first' else blur[3],0,0,0]
                    ds=[0]*4 if kind=='coincident' else [-8,-4,-1,2]
                    for k,v in enumerate(ww+ds):struct.pack_into('<e',u,48+160+2*k,v)
                    rows.append(dict(c,name=f'case-{len(rows)//3:02d}-{kind}',uniform=u.hex(),bleed=False))
    return rows
def replay():
    cs=cases();assert cs==json.loads((P/'direct-cases.json').read_text())
    rs=json.loads(gzip.decompress((P/'direct-readbacks.json.gz').read_bytes()));assert len(rs)==len(cs)==60
    sources={}
    for seed in (0,3):
        b=[]
        for l in range(4):
            raw=sp.texture(seed,l);assert raw==(P/'direct-source'/f'tex-{seed}-{l}.bin').read_bytes()
            b.append(struct.unpack('<'+'H'*(len(raw)//2),raw))
        sources[seed]=b
    finite=json.loads((P/'finite-cases.json').read_text())
    finite_rb=json.loads(gzip.decompress((P/'finite-readbacks.json.gz').read_bytes()))
    assert len(finite)==len(finite_rb)==20
    count=collections.Counter();lines=[];perCase=[];res=[]
    for i in range(0,len(cs),3):
        raw,first,last=cs[i:i+3];rr=rs[i:i+3]
        for c,r in zip([raw,first,last],rr):assert c['name']==r['name'] and r['first']==r['repeat']
        a,b,z=[struct.unpack('<1024H',bytes.fromhex(r['first'])) for r in rr]
        assert a==b
        diffs=sum(x!=y for x,y in zip(a,z));assert diffs>0
        count['cases']+=1;count['nativeDrawsIncludingRepeat']+=6;count['rawFirstWords']+=1024;count['rawLastResiduals']+=diffs
        count['nativeRepeatWords']+=3072
        bb=bytearray.fromhex(first['uniform'])
        for off in (28,52):struct.pack_into('<f',bb,48+off,1.)
        c=dict(first,name=first['name'].replace('constant-first','finite-first'),uniform=bb.hex())
        assert c==finite[i//3]
        r=finite_rb[i//3];assert r['name']==c['name'] and r['first']==r['repeat']==rr[0]['first']
        count['finiteDeadLaneWords']+=1024;count['nativeDrawsIncludingRepeat']+=2;count['nativeRepeatWords']+=1024
        lines.append('\t'.join(['C',c['name'],c['uniform'],str(sp.word(c['edr'])),'0',','.join(str((P/'direct-source'/fn).relative_to(ROOT)) for fn in c['sourceFiles'])]))
        for y in range(4):
            for x in range(64):
                p=sp.point(c,x,y);want=list(a[(64*y+x)*4:(64*y+x)*4+4])
                got=list(map(sp.word,sp.evaluate(c,sources[c['seed']],p,'float','fused','fused','alpha-first')))
                count['independentWords']+=4;count['exact']+=sum(u==v for u,v in zip(want,got))
                if want!=got:res.append([c['name'],x,y,p,want,got])
                uv,n,d,cov,sd=p
                lines.append('\t'.join(map(str,['P',*uv,*n,d,cov,sd,1.,*want])))
        perCase.append(dict(name=raw['name'],seed=raw['seed'],controlDifferentWords=diffs))
    assert count['exact']==20480 and count['rawLastResiduals']==7695 and not res
    data=('\n'.join(lines)+'\n').encode()
    paths=[P/'direct-cases.json',P/'direct-readbacks.json.gz',P/'finite-cases.json',P/'finite-readbacks.json.gz',P/'transfer.tsv',ROOT/'native/background-v1/Probe.swift',ROOT/'native/background-v1/spatial.py',ROOT/'native/background-v1/cases.py',ROOT/'native/background-v1/replay.py']
    paths+=sorted((P/'direct-source').glob('*.bin'))
    receipt=dict(scope='Owned straight-field direct native shader, observed mounted scalar/alpha operands with independent owned texture/matrix/field contexts. Raw collapsed-zero vs normalized constant-first vs last control. Not an actual mounted draw binding or original compositor source.',counts=dict(count),perCase=perCase,residuals=res,fixtureSHA256=sha(data),sources={str(p.relative_to(ROOT)):sha(p.read_bytes()) for p in paths})
    return data,receipt
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--write',action='store_true');a=p.parse_args();data,r=replay()
    if a.write:(P/'optical-replay.tsv').write_bytes(data);(P/'optical-receipt.json').write_text(json.dumps(r,indent=2)+'\n')
    else:assert data==(P/'optical-replay.tsv').read_bytes() and r==json.loads((P/'optical-receipt.json').read_text())
    print(r['counts'])

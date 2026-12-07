"""Independent direct shader cases from ordered transfer/alpha producers.
Only owned straight-field textures and explicit finite controls; not mounted
screen or original compositor resource equivalence."""
import argparse,collections,gzip,hashlib,json,pathlib,struct,sys
from verify import inactive
ROOT=pathlib.Path(__file__).resolve().parents[2]
P=ROOT/'evidence/qualification/native-container-transition-strengthening-v1'
sys.path.insert(0,str(ROOT/'native/background-v1'))
import spatial as sp
sha=lambda x:hashlib.sha256(x).hexdigest()
F=lambda x:struct.unpack('<f',struct.pack('<f',x))[0]
def alpha(p,a):
    q=F(p);return F(q*F(q+F(F(a)*F(1-p))))
def cases():
    old=sp.cases();out=[];seen=set()
    for line in (P/'transfer.tsv').read_text().splitlines():
        a=line.split();name=a[0];style=int(a[3]);p=float(a[5])/float(a[6]);n=int(a[15]);i=16
        members={}
        for _ in range(n):
            members[a[i]]=list(map(float,a[i+3:i+7]));i+=8
        ids=[list(members),a[-n:]]
        # One new independent phase per source stimulus; distinct seeds.
        if (name,p) in seen:continue
        seen.add((name,p))
        for j in range(2):
            q=1-p if j==0 else p;rs=[]
            for id in ids[j]:
                x,y,w,h=members[id];dx=min(8,.1*w)*(1-q);dy=min(8,.1*h)*(1-q)
                rs.append([x-dx,y-dy,w+2*dx,h+2*dy])
            lo=min(min(r[2:]) for r in rs);hi=min(max(rs,key=lambda r:r[2]*r[3])[2:])
            f=[v*q for v in inactive(style,lo,hi)]
            phase=F(q);a1=alpha(q,.2);a3=alpha(q,.4)
            weights=[phase,F(phase-a1),0.,F(a1-a3)]
            seed=0 if len(out)%4==0 else 3;variant=(len(out)//2)%4
            base=next(x for x in old if x['name']==f'spatial-combined-{seed}-0-{variant}')
            b=bytearray.fromhex(base['uniform'])
            def put(o,v):struct.pack_into('<f',b,48+o,v)
            def half(o,v):struct.pack_into('<e',b,48+o,v)
            for o,v in [(16,f[1]),(20,1/f[2]),(24,0),(28,1.),(32,F(-q)),(36,F(-.5*q)),(40,5.625),(44,0),(48,0),(52,1.),(56,f[9]),(60,1/f[10]),(72,0),(76,0),(152,0)]:put(o,v)
            for o,v in [(180,0),(182,phase),(188,0),(190,0),(192,0),(194,0),(202,0),(204,1),(206,0),(208,1)]:half(o,v)
            for kind in ('raw','normalized'):
                u=bytearray(b);ws=weights if kind=='raw' else [phase,0,0,0]
                ds=[0]*4 if kind=='raw' else [-8,-4,-1,2]
                for k,v in enumerate(ws+ds):struct.pack_into('<e',u,48+160+2*k,v)
                out.append(dict(base,name=f'phase-{len(out)//2:03d}-{kind}',uniform=u.hex(),bleed=False))
    return out
def main():
    p=argparse.ArgumentParser();p.add_argument('--prepare',type=pathlib.Path);p.add_argument('--capture',type=pathlib.Path);a=p.parse_args()
    cs=cases()
    if a.prepare:
        a.prepare.mkdir(exist_ok=True,parents=True);(a.prepare/'cases.json').write_text(json.dumps(cs,indent=2)+'\n')
        (a.prepare/'source').mkdir(exist_ok=True)
        for seed in (0,3):
            for l in range(4):(a.prepare/'source'/f'tex-{seed}-{l}.bin').write_bytes(sp.texture(seed,l))
        print('Prepared',len(cs),'owned native draws');return
    if a.capture:
        (P/'optical-cases.json').write_text(json.dumps(cs,indent=2)+'\n')
        rows=[]
        for c in cs:
            r=(a.capture/'first'/(c['name']+'.bin')).read_bytes();t=(a.capture/'repeat'/(c['name']+'.bin')).read_bytes()
            assert r==t and len(r)==2048
            rows.append(dict(name=c['name'],first=r.hex(),repeat=t.hex()))
        (P/'optical-readbacks.json.gz').write_bytes(gzip.compress(json.dumps(rows,separators=(',',':')).encode(),mtime=0))
        d=P/'optical-source';d.mkdir(exist_ok=True)
        for path in (a.capture/'source').glob('*.bin'):(d/path.name).write_bytes(path.read_bytes())
    assert cs==json.loads((P/'optical-cases.json').read_text())
    rb=json.loads(gzip.decompress((P/'optical-readbacks.json.gz').read_bytes()));assert len(rb)==len(cs)
    sources={}
    for seed in (0,3):
        levels=[]
        for l in range(4):
            raw=sp.texture(seed,l);assert raw==(P/'optical-source'/f'tex-{seed}-{l}.bin').read_bytes()
            levels.append(struct.unpack('<'+'H'*(len(raw)//2),raw))
        sources[seed]=levels
    lines=[];cnt=collections.Counter();res=[]
    for i in range(0,len(cs),2):
        raw,c=cs[i:i+2];a0,a1=rb[i:i+2]
        assert raw['name']==a0['name'] and c['name']==a1['name']
        assert a0['first']==a0['repeat']==a1['first']==a1['repeat']
        want=struct.unpack('<1024H',bytes.fromhex(a0['first']))
        cnt['cases']+=1;cnt['nativeDrawsIncludingRepeat']+=4;cnt['nativeWordsIncludingRepeat']+=4096;cnt['rawNormalizedWords']+=1024
        lines.append('\t'.join(['C',c['name'],c['uniform'],str(sp.word(c['edr'])),'0',','.join(str((P/'optical-source'/fn).relative_to(ROOT)) for fn in c['sourceFiles'])]))
        for y in range(4):
            for x in range(64):
                point=sp.point(c,x,y);obs=list(want[(64*y+x)*4:(64*y+x)*4+4])
                got=list(map(sp.word,sp.evaluate(c,sources[c['seed']],point,'float','fused','fused','alpha-first')))
                if got!=obs:res.append([c['name'],x,y,got,obs])
                cnt['independentWords']+=4;cnt['exact']+=sum(x==y for x,y in zip(got,obs))
                uv,n,d,cov,sd=point;lines.append('\t'.join(map(str,['P',*uv,*n,d,cov,sd,1.,*obs])))
    assert not res,res[:10]
    data=('\n'.join(lines)+'\n').encode()
    paths=[P/'optical-cases.json',P/'optical-readbacks.json.gz',P/'transfer.tsv',ROOT/'native/background-v1/Probe.swift',ROOT/'native/background-v1/spatial.py',ROOT/'native/background-v1/cases.py',ROOT/'native/background-v1/replay.py',*sorted((P/'optical-source').glob('*.bin'))]
    receipt={'scope':'Independent ordered transfer geometry, largest-area short dimension and Float32 blur alpha producers to owned native direct shader controls; not original mounted native draw or source lineage.','counts':dict(cnt),'residuals':res,'fixtureSHA256':sha(data),'sources':{str(x.relative_to(ROOT)):sha(x.read_bytes()) for x in paths}}
    if a.capture:
        (P/'optical-replay.tsv').write_bytes(data);(P/'optical-receipt.json').write_text(json.dumps(receipt,indent=2)+'\n')
    else:
        assert data==(P/'optical-replay.tsv').read_bytes() and receipt==json.loads((P/'optical-receipt.json').read_text())
    print(cnt)
if __name__=='__main__':main()

"""Independent encoded BGRA8 source composition, no format selection claim."""
import collections,gzip,json,math,pathlib,struct,sys
import paired as p
import causal as c
import lod
from lod_order import operand,log
D=p.D/'bgra'
sys.path.insert(0,str(p.ROOT/'native/source-v1'))
from arithmetic import products,value
def cases():
    return [dict(r,format='bgra8') for r in lod.cases()]
def tex(seed,l):
    n=32>>l
    if seed==0:return bytes([17+43*l,201-37*l,29+59*l,255])*(n*n)
    return bytes(v for y in range(n) for x in range(n)
                 for a in [41+(x*23+y*37+l*19)%215]
                 for v in [(a*((x*13+y*7+l*3)%251))//255,(a*((x*5+y*19+l*11)%253))//255,(a*((x*17+y*3+l*29)%255))//255,a])
def build():
    D.mkdir(exist_ok=True)
    for seed in (0,1):
        for l in range(4):(D/f'tex-{seed}-{l}.bin').write_bytes(tex(seed,l))
    (D/'cases.json').write_text(json.dumps(cases(),separators=(',',':'))+'\n')
def capture(a,b):
    rows=[]
    for r in cases():
        x,y=[(pathlib.Path(q)/(r['name']+'.bin')).read_bytes() for q in (a,b)]
        assert len(x)==2048 and x==y
        rows.append([r['name'],x.hex(),y.hex()])
    (D/'readbacks.json.gz').write_bytes(gzip.compress(json.dumps(rows,separators=(',',':')).encode(),mtime=0))
def sample(ls,uv,z):
    return c.snap([c.h(value(products(ls,*uv,z,k,80),80,k)) for k in (2,1,0,3)])
def lens(ls,b,d,uv,n,m,a,inv):
    h,f,sat=c.h,c.f,c.sat
    normal=[h(f(f(m[i]*n[0])+f(m[i+1]*n[1]))) for i in (0,2)]
    t=sat(h(-d*h(inv)));shift=h(h(a)-h(a)*h(math.sqrt(h(h(2-t)*t))))
    z=log(operand(d,shift,b,'right'))
    return sample(ls,[f(u+v*shift) for u,v in zip(uv,normal)],z),z
def analyze():
    cs=cases();assert cs==json.loads((D/'cases.json').read_text())
    levels={}
    for seed in (0,1):
        levels[seed]=[]
        for l in range(4):
            raw=tex(seed,l);assert raw==(D/f'tex-{seed}-{l}.bin').read_bytes();levels[seed].append((32>>l,32>>l,list(raw)))
    rows=json.loads(gzip.decompress((D/'readbacks.json.gz').read_bytes()))
    assert [r[0] for r in rows]==[r['name'] for r in cs] and all(a==b for _,a,b in rows)
    stats=collections.defaultdict(collections.Counter);res=[]
    for r,(_,raw,_) in zip(cs,rows):
        b=bytes.fromhex(r['uniform']);m=struct.unpack_from('<4f',b,48);ia,ii,oa,oi,st,en=struct.unpack_from('<6f',b,64);op=struct.unpack_from('<e',b,240)[0];wide=struct.unpack_from('<e',b,254)[0]>0
        ls=levels[r['seed']];want=struct.unpack('<1024e',bytes.fromhex(raw));s=stats[r['name'].rsplit('-',3)[0]]
        for y in range(4):
            for x in range(64):
                j=(y*64+x)*4;rawD,uv,n=p.point(r,x,y);d=c.distance(rawD);cov=want[j+3]
                if cov!=1:continue
                a,l0=lens(ls,b,d,uv,n,m,ia,ii);z,l1=lens(ls,b,d,uv,n,m,oa,oi)
                got=c.rgba(a,z,c.weight(d,st,en,op) if op else 0,wide,cov)
                s['words']+=4;s['exact']+=sum(q==t for q,t in zip(got,want[j:j+4]));s['nonzeroLod']+=l0>0;s['distinctLod']+=op>0 and l0!=l1
                if got!=list(want[j:j+4]):res.append([r['name'],x,y,rawD,d,l0,l1,got,want[j:j+4]])
    return dict(cases=len(cs),repeats=2,wordsPerRun=len(cs)*1024,stats={k:dict(v) for k,v in stats.items()},residuals=res,sha256=p.sha((D/'readbacks.json.gz').read_bytes()))
if __name__=='__main__':
    if '--generate' in sys.argv:build()
    elif '--capture' in sys.argv:capture(*sys.argv[-2:])
    else:
        r=analyze()
        if '--write' in sys.argv:(D/'receipt.json').write_text(json.dumps(r,indent=2)+'\n')
        else:assert r==json.loads((D/'receipt.json').read_text())
        print(r['cases'],sum(x['exact'] for x in r['stats'].values()),sum(x['words'] for x in r['stats'].values()),'residuals',len(r['residuals']),r['residuals'][:5])

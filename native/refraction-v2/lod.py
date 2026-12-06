"""Owned four-mip refraction controls: uniform levels isolate explicit LOD;
patterned levels discriminate the joint UV/LOD/sample pipeline."""
import collections, gzip, json, math, pathlib, struct, sys
import causal as c
import paired as p
D=p.D/'lod'
h,f,sat=c.h,c.f,c.sat
def tex(seed,level):
    n=32>>level
    if seed==0:
        a=1.;rgb=[(level+1)/8,(4-level)/8,(1+level*level)/16]
        return struct.pack('<4e',*rgb,a)*(n*n)
    return b''.join(struct.pack('<4e',*(v*a for v in [(1+(x*5+y*3+level*7)%29)/32,(1+(x*3+y*11+level*13)%31)/32,(1+(x*7+y*5+level*3)%23)/32]),a)
      for y in range(n) for x in range(n) for a in [(5+(x*3+y*5+level*2)%11)/16])
def cases():
    out=[]
    for base in p.bases():
        if base['seed'] not in [0,4] or base['name'].split('-')[0] in ['inner','outer','threshold']:continue
        for profile,blur,w,ds in [
            ('constant',1.375,[1,0,0,0],[-16,-8,-2,0]),
            ('ramp',5.625,[1,.5,.25,-.125],[-16,-8,-2,2]),
            ('held',3.3125,[.875,-.125,.5,.25],[-13.5,-6.25,-1.125,3.75]),
            ('wide',7.1875,[1,.25,-.5,.125],[-18,-11.25,-3.625,1.5])]:
            for seed in [0,1]:
                for variant in ['inner','outer','mixed','wide']:
                    row=dict(base);b=bytearray.fromhex(base['uniform'])
                    if variant=='outer':b[64:72]=b[72:80]
                    if variant in ['inner','outer']:struct.pack_into('<e',b,240,0)
                    if variant=='wide':struct.pack_into('<e',b,254,1)
                    struct.pack_into('<f',b,88,blur);struct.pack_into('<4e',b,208,*w);struct.pack_into('<4e',b,216,*ds)
                    row.update(name=f'{base["name"]}-{profile}-{seed}-{variant}',uniform=b.hex(),seed=seed,levels=4,sourceFiles=[f'tex-{seed}-{l}.bin' for l in range(4)])
                    out.append(row)
    return out
def build():
    D.mkdir(exist_ok=True)
    for seed in [0,1]:
        for level in range(4):(D/f'tex-{seed}-{level}.bin').write_bytes(tex(seed,level))
    (D/'cases.json').write_text(json.dumps(cases(),separators=(',',':'))+'\n')
def capture(a,b):
    rows=[]
    for r in cases():
        x,y=[(pathlib.Path(q)/(r['name']+'.bin')).read_bytes() for q in (a,b)]
        assert len(x)==2048 and x==y
        rows.append([r['name'],x.hex(),y.hex()])
    (D/'readbacks.json.gz').write_bytes(gzip.compress(json.dumps(rows,separators=(',',':')).encode(),mtime=0))
def axis(v,n):
    z=max(0,min(n-1,f(f(v)*n)-.5));i=math.floor(z)
    return i,min(i+1,n-1),math.floor((z-i)*256+.5)
def aligned(ls,uv,l,r,ch):
    n=32>>l;src=ls[l];x,X,a=axis(uv[0],n);y,Y,b=axis(uv[1],n)
    w0=((256-a)*(256-b)*r+32)//64;w1=(a*(256-b)*r+32)//64
    weights=[w0,w1,(256-a)*r*4-w0,a*r*4-w1]
    terms=[]
    for xx,yy,w in zip([x,X,x,X],[y,y,Y,Y],weights):
        v=src[4*(yy*n+xx)+ch];e=(v>>10)&31;m=(v&1023)+(1024 if e else 0);scale=e-25 if e else -24
        if m and w:terms.append((m*w,scale,scale+m.bit_length()+w.bit_length()-18))
    if not terms:return 0,-128
    ex=max(t[2] for t in terms)
    return sum(v<<(s+1-ex) if s+1>=ex else v>>(ex-s-1) for v,s,_ in terms),ex
def sample(ls,uv,lod):
    q=math.floor(h(max(0,min(len(ls)-1,lod)))*64);i,r=divmod(q,64);j=min(i+1,len(ls)-1)
    out=[]
    for k in range(4):
        a,e=aligned(ls,uv,i,64-r,k);b,z=aligned(ls,uv,j,r,k);ex=max(e,z)
        s=(a>>(ex-e))+(b>>(ex-z))
        if not s:out.append(0.);continue
        e=s.bit_length()-1+ex-17;n=max(e,-14)-10-(ex-17);m=(s+(1<<(n-1)))>>n if n>0 else s<<(-n)
        out.append(math.ldexp(m,max(e,-14)-10))
    return c.snap(out)
def lod(d,shift,b):
    w=struct.unpack_from('<4e',b,208);ds=struct.unpack_from('<4e',b,216)
    z=h(d+shift);terms=[]
    for i in range(3):
        span=f(ds[i+1]-ds[i])
        t=h(sat(f(z*f(1/span)+f(-ds[i]/span))))
        terms.append(h(w[i+1]*t))
    q=h(w[0]-h(h(terms[0]+terms[1])+terms[2]));v=h(f(struct.unpack_from('<f',b,88)[0]*q))
    return max(0,h(math.log2(h(.5*v+1) if v<2 else v)))
def lens(ls,b,d,uv,n,m,a,inv):
    normal=[h(f(f(m[i]*n[0])+f(m[i+1]*n[1]))) for i in [0,2]]
    t=sat(h(-d*h(inv)));root=h(math.sqrt(h(h(2-t)*t)));shift=h(h(a)-h(a)*root)
    z=lod(d,shift,b)
    return sample(ls,[f(u+v*shift) for u,v in zip(uv,normal)],z),z
def analyze():
    cs=cases();assert cs==json.loads((D/'cases.json').read_text())
    levels={}
    for seed in (0,1):
        ls=[]
        for l in range(4):
            b=tex(seed,l);assert b==(D/f'tex-{seed}-{l}.bin').read_bytes()
            ls.append(struct.unpack('<'+'H'*(len(b)//2),b))
        levels[seed]=ls
    rows=json.loads(gzip.decompress((D/'readbacks.json.gz').read_bytes()))
    assert [r[0] for r in rows]==[r['name'] for r in cs] and all(x==y for _,x,y in rows)
    stats={};res=[];fixture=[]
    for r,(_,raw,_) in zip(cs,rows):
        b=bytes.fromhex(r['uniform']);m=struct.unpack_from('<4f',b,48);ia,ii,oa,oi,st,en=struct.unpack_from('<6f',b,64);op=struct.unpack_from('<e',b,240)[0];wide=struct.unpack_from('<e',b,254)[0]>0
        ls=levels[r['seed']];want=struct.unpack('<1024e',bytes.fromhex(raw))
        key='-'.join(r['name'].split('-')[2:]);s=stats.setdefault(key,collections.Counter())
        for y in range(4):
            for x in range(64):
                j=(y*64+x)*4;rawD,uv,n=p.point(r,x,y);d=c.distance(rawD);cov=want[j+3]
                if cov!=1:continue
                a,l0=lens(ls,b,d,uv,n,m,ia,ii);z,l1=lens(ls,b,d,uv,n,m,oa,oi)
                w=c.weight(d,st,en,op) if op else 0
                got=c.rgba(a,z,w,wide,cov)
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
        print(json.dumps({k:v for k,v in r.items() if k!='residuals'}))
        print('residuals',len(r['residuals']),r['residuals'][:10])

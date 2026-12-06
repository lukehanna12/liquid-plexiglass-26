"""Independent spatial/four-mip background optical intervention.
No captured original compositor resources and no output-fitted coefficients.
"""
import collections,gzip,json,math,pathlib,struct,sys
from cases import DATA,build_cases
from replay import h,f,word,val,sat,EPS,POLY,LUMA,distance,decoded
D=DATA/'spatial'
def texture(seed,l):
    n=32>>l
    if seed==0:
        # Level-coded opaque control isolates LOD from UV.
        return struct.pack('<4e',(l+1)/8,(4-l)/8,(l*l+1)/16,1)*(n*n)
    out=[]
    for y in range(n):
        for x in range(n):
            a=1 if seed==1 else (4+(x*3+y*5+l*7+seed)%13)/16
            rgb=[(1+(x*5+y*3+l*7+seed*2)%31)/32,(1+(x*3+y*11+l*13+seed*7)%29)/32,(1+(x*7+y*5+l*3+seed*11)%23)/32]
            out.append(struct.pack('<4e',*(v*a for v in rgb),a))
    return b''.join(out)
def cases():
    rows=[]
    for c in build_cases():
        family,seed,wide,variant=c['name'].split('-');seed,wide,variant=map(int,(seed,wide,variant))
        if seed>=4:continue
        b=bytearray.fromhex(c['uniform']);p=list(c['prefix'])
        def put(off,v):struct.pack_into('<f',b,48+off,v)
        def half(off,v):struct.pack_into('<e',b,48+off,v)
        m=[[1/32,0,0,1/32],[1/32,1/128,-1/64,1/32],[-1/64,1/32,1/64,1/32],[3/128,-1/64,1/128,-3/128]][variant]
        n=[[1,0],[.75,-.5],[-.625,.375],[.375,.875]][variant]
        p[4],p[6]=n;struct.pack_into('<12f',b,0,*p)
        for off,v in zip(range(0,16,4),m):put(off,v)
        put(40,[0,1.375,3.3125,5.625][variant])
        if family in ('shadow','combined'):
            put(56,[0,3.125,-4.375,5.625][variant]);put(60,[.125,.1875,.25,.3125][variant])
            put(72,[0,1.625,3.75,5.125][variant]);half(188,[0,.375,-.5,.625][variant])
        if family in ('bleed','combined'):
            put(48,[0,4.375,-5.125,6.25][variant]);put(52,[.125,.1875,.25,.3125][variant])
            put(44,[0,1.875,3.125,6.375][variant])
            if variant>=2:half(176,1);half(178,-3)
        if family=='combined':
            put(16,[0,3.125,-4.25,5.375][variant]);put(20,.125)
            put(24,[0,-4.375,5.625,-3.75][variant]);put(28,.1875)
            put(32,-3 if variant<2 else 1);put(36,1 if variant<2 else -3)
            half(192,[0,.375,.625,.875][variant]);half(208,int(variant>0))
            for off,v in zip(range(160,176,2),[1,.375,-.125,.25,-8,-4,-1,2]):half(off,v)
        v=list(c['vertices'])
        phase=[0,.015625,-.0234375,.03125][variant]
        for i in range(4):v[i*8+4]+=phase
        row=dict(c,name='spatial-'+c['name'],prefix=p,vertices=v,uniform=b.hex(),levels=4,sourceFiles=[f'tex-{seed}-{l}.bin' for l in range(4)],heldout=seed==3 or variant==3)
        rows.append(row)
    return rows
def build():
    for seed in range(4):
        for l in range(4):(D/f'tex-{seed}-{l}.bin').write_bytes(texture(seed,l))
    (D/'cases.json').write_text(json.dumps(cases(),indent=2)+'\n')
def capture(a,b):
    rows=[]
    for c in cases():
        x,y=[(pathlib.Path(p)/(c['name']+'.bin')).read_bytes() for p in (a,b)]
        assert len(x)==2048 and x==y,c['name']
        rows.append(dict(name=c['name'],first=x.hex(),repeat=y.hex()))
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
    return out
def lod(v):
    v=h(v);return max(0,h(math.log2(h(.5*v+1) if v<2 else v)))
def point(c,x,y):
    v=c['vertices']
    def raw(i):return f(v[4]+(v[12]-v[4])*(i+.5)/64-24)
    d=distance(raw(x));w=h(abs(distance(raw(x//2*2+1))-distance(raw(x//2*2))))
    cov=h(sat(f(.5+h(-d/max(w,EPS)))))
    n=[h(c['prefix'][4]),h(c['prefix'][6])]
    if c['prefix'][2]<0:d,cov,n=0,0,[0,0]
    ff,hh=decoded(c)
    sd=distance(f(raw(x)+ff(64)))
    return [.375+(x+.5)/256,.4375+(y+.5)/32],n,d,cov,sd
def evaluate(c,ls,p,aux='float',dot_kind='fused',shadow_mat='separate',holding='literal',sampler=sample):
    ff,hh=decoded(c);uv,n,d,cov,sd=p;wide=hh(206)==1
    normal=[h(f(f(ff(i)*n[0])+f(ff(i+4)*n[1]))) for i in [0,8]]
    def shift(d,a,i):
        t=sat(h(-d*h(i)));return h(h(a)-h(a)*h(math.sqrt(h(h(2-t)*t))))
    def displaced(s,mode):
        if mode=='float':return [f(v+s*k) for v,k in zip(uv,normal)]
        if mode=='half':return [h(h(v)+s*k) for v,k in zip(uv,normal)]
        return [h(h(v)+h(s*k)) for v,k in zip(uv,normal)]
    def snap(v):return 0 if abs(v)<EPS else v
    def straight(src,pre=False):
        return [h((snap(v) if pre else v)/max(src[3],EPS)) if pre else snap(h(v/max(src[3],EPS))) for v in src[:3]]
    def dot(a,b):
        p=[x*y for x,y in zip(a,b)]
        if dot_kind=='fused':return h(h(h(p[0])+p[1])+p[2])
        if dot_kind=='reverse':return h(p[0]+h(p[1]+h(p[2])))
        if dot_kind=='full':return h(sum(p))
        return h(h(h(p[0])+h(p[1]))+h(p[2]))
    def mix(a,b,w):return h(a+(b-a)*w) if wide else h(h(a*(1-w))+b*w)
    def mat(base,rgb,scale=1):
        return [h(dot([hh(base+8*i+2*j) for j in range(3)],rgb)*scale+hh(base+8*i+6)) if base==128 and shadow_mat=='fused' else h(h(dot([hh(base+8*i+2*j) for j in range(3)],rgb)*scale)+hh(base+8*i+6)) for i in range(3)]
    def ramp(z,a,b):return h(sat(f(z*f(1/f(b-a))+f(-a/f(b-a)))))
    def lens(a,i):
        s=shift(d,a,i);z=h(d+s)
        w=[hh(160+2*i) for i in range(4)];ds=[hh(168+2*i) for i in range(4)]
        r=[h(w[i+1]*ramp(z,ds[i],ds[i+1])) for i in range(3)]
        c=h(w[0]-h(r[0]+h(r[1]+r[2])))
        src=sampler(ls,displaced(s,'float'),lod(f(ff(40)*c)))
        return [*map(snap,src[:3]),src[3]]
    face=[0.]*4;shadow=[0.]*4
    if cov<1:
        t=h(h(4*sat(h(h(.25*h(f(ff(76)*sd)))+.5)))-2);z=h(t*t)
        p=h(POLY[0]*z+POLY[1]);p=h(p*z+POLY[2]);p=h(p*z+POLY[3]);p=h(p*t+POLY[4])
        w=h(p*hh(190))
        if w<EPS and cov==0:return [0.]*4
        if ff(152)>EPS:
            s=shift(h(d+hh(188)),ff(56),ff(60))
            src=sampler(ls,displaced(s,aux),lod(ff(72)))
            rgb=mat(128,straight(src),h(ff(152)));a=mix(h(ff(156)),1,h(ff(152)))
        else:rgb=[hh(i) for i in (134,142,150)];a=h(ff(156))
        shadow=[h(v*w) for v in rgb+[a]]
    if cov>0:
        if hh(208):
            src=lens(ff(16),ff(20))
            if hh(192)>0:
                b=lens(ff(24),ff(28));w=h(hh(192)*ramp(d,ff(32),ff(36)));src=[mix(v,z,w) for v,z in zip(src,b)]
        else:
            src=sampler(ls,uv,lod(ff(40)))
        rgb=straight(src,True);mapped=mat(80,rgb)
        face=[mix(v,z,hh(182)) for v,z in zip(rgb,mapped)]+[1.]
        if c['bleed'] and hh(180)>0:
            s=shift(d,ff(48),ff(52));src=sampler(ls,displaced(s,aux),lod(ff(44)))
            mapped=mat(104,straight(src));t=ramp(d,hh(176),hh(178))
            dark=h(h(hh(184)*sat(dot(face[:3],LUMA)))+hh(186));w=h(h(dark*dark)*t);w=h(h(w*w)*hh(180))
            face=[mix(v,z,w) for v,z in zip(face[:3],mapped)]+[1.]
    m=[mix(a,b,cov) for a,b in zip(shadow,face)]
    if hh(194)>0:
        start,end=hh(196),hh(198)
        r=1 if d<start else 0 if d>=end else mix(1,0,h(h(d-start)/h(end-start)))
        a=h(sat(m[3]));den=max(m[3],EPS)
        cand=[(h(h(h(hh(204)*v)*a)/den) if holding=='literal' else h(h(h(hh(204)*a)*v)/den) if holding=='alpha-first' else h(h(hh(204)*v)*h(a/den)) if holding=='ratio' else h(hh(204)*v*a/den) if holding=='wide' else h(h(hh(204)*v)*a/den)) for v in m[:3]]+[a]
        m=[mix(v,z,h(r*hh(194))) for v,z in zip(m,cand)]
    if hh(200)>0:
        a=m[3];rgb=[h(v/max(a,EPS)) for v in m[:3]]
        if hh(202)>0:
            if max(rgb)>hh(200):rgb=[h(v*h(hh(200)/max(rgb))) for v in rgb]
        else:rgb=[max(-.75,min(hh(200),v)) for v in rgb]
        m=[h(v*a) for v in rgb]+[a]
    return [h(v*h(c['edr'])) for v in m[:3]]+[m[3]]
def analyze():
    cs=cases();assert cs==json.loads((D/'cases.json').read_text())
    rs=json.loads(gzip.decompress((D/'readbacks.json.gz').read_bytes()))
    levels={}
    for seed in range(4):
        levels[seed]=[]
        for l in range(4):
            b=texture(seed,l);assert b==(D/f'tex-{seed}-{l}.bin').read_bytes()
            levels[seed].append(struct.unpack('<'+'H'*(len(b)//2),b))
    stats={};res=[]
    for c,r in zip(cs,rs):
        assert c['name']==r['name'] and r['first']==r['repeat']
        want=struct.unpack('<1024H',bytes.fromhex(r['first']));ls=levels[c['seed']]
        for y in range(4):
            for x in range(64):
                p=point(c,x,y);target=list(want[(y*64+x)*4:(y*64+x)*4+4])
                for aux,dot in [('float','fused'),('half','fused'),('separate','fused'),('float','reverse'),('float','full'),('float','separate')]:
                    got=list(map(word,evaluate(c,ls,p,aux,dot)))
                    key='/'.join([c['name'].split('-')[1],'heldout' if c['heldout'] else 'discovery',aux,dot])
                    s=stats.setdefault(key,[0,0]);s[0]+=sum(a==b for a,b in zip(got,target));s[1]+=4
                    if (aux,dot)==('float','fused') and got!=target:res.append([c['name'],x,y,list(p),got,target])
    return dict(cases=len(cs),wordsPerRun=len(cs)*1024,stats=stats,residuals=res,scope='Owned straight-field four-mip half source; independent candidates; no automatic producer or original compositor lineage.')
if __name__=='__main__':
    if '--build' in sys.argv:build()
    elif '--capture' in sys.argv:capture(*sys.argv[-2:])
    else:
        r=analyze();p=D/'receipt.json'
        if '--write' in sys.argv:p.write_text(json.dumps(r,separators=(',',':'))+'\n')
        else:assert r==json.loads(p.read_text())
        print({k:v for k,v in r['stats'].items() if k.endswith('/float/fused')});print('residual points',len(r['residuals']))
        for family in ('face','clamp','shadow','bleed','combined'):
            for group in ('discovery','heldout'):
                print(family,group,sorted(((k,v) for k,v in r['stats'].items() if k.startswith(family+'/'+group+'/')),key=lambda kv:-kv[1][0])[:3])

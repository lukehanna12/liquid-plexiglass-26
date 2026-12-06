"""Independent straight-edge fractional-coverage and affine foreground cases."""
import collections,gzip,json,math,pathlib,struct,sys
from foreground import DATA,h,f,sat,word,sample,source,EPS,THIRD,SEVENTH
from spatial import distance

D=DATA/'edge'
def cases():
    rows=[]
    for i,(ra,aa,ro,ao,edr,os,oe,m,raxy,aaxy,phase,n,mode) in enumerate([
        (3.125,4.375,0,0,1,.125,.75,[1/32,0,0,1/32],[1,0],[1,0],.015625,[1,0],4),
        (-2.75,5.625,.375,-.25,1.5,.75,.125,[1/64,1/128,-1/32,1/64],[.625,-.375],[.25,.875],-.015625,[.75,-.5],4),
        (4.625,-3.375,-.625,.5,.75,.25,.625,[-3/128,1/64,1/32,-1/128],[.75,.25],[-.625,.5],.03125,[.625,.875],4),
        (0,0,0,0,1,0,0,[1/32,0,0,1/32],[1,0],[1,0],0,[1,0],-4),
        # Held-out signed shifts, fractional normal, reversed edge ramp.
        (5.375,2.625,-.125,.3125,1.25,.625,.0625,[.03125,-.01171875,.015625,.02734375],[-.75,.375],[.625,-.125],-.0234375,[-.875,.625],4),
        (-4.125,-6.375,.75,-.5,1.75,.375,.875,[-.01953125,.0078125,.02734375,.015625],[.3125,.9375],[-.25,-.75],.0078125,[.3125,.9375],4),
    ]):
        for seed in (0,2,3,4,5,6,7):
            prefix=[24,32,mode,0,n[0],0,n[1],1,1,1,4,0]
            start,end=(-1.5,0.5) if i<4 else (.5,-1.5)
            u=struct.pack('<32f',*prefix,*m,ra,.125,ro,aa,.1875,ao,*aaxy,start,end,os,oe,*raxy,0,0)
            v=[]
            for X,Y,sx,sy,x,y in [(-1,1,22,4,.375,.4375),(1,1,26,4,.625,.4375),(1,-1,26,12,.625,.5625),(-1,-1,22,12,.375,.5625)]:
                v.extend([X,Y,0,1,sx+phase,sy,x,y])
            rows.append(dict(name=f'edge{i}-{seed}',prefix=prefix,uniform=u.hex(),vertices=v,seed=seed,edr=edr,sourceWidth=32,sourceHeight=32,levels=1,format='half',sourceFiles=[f'source-{seed}.bin'],heldout=i>=4))
    return rows

def build():
    D.mkdir(exist_ok=True)
    for seed in (0,2,3,4,5,6,7):(D/f'source-{seed}.bin').write_bytes(source(seed))
    (D/'cases.json').write_text(json.dumps(cases(),indent=2)+'\n')

def capture(a,b):
    rows=[]
    for c in cases():
        x,y=[(pathlib.Path(p)/(c['name']+'.bin')).read_bytes() for p in (a,b)]
        assert len(x)==2048 and x==y,c['name']
        rows.append(dict(name=c['name'],first=x.hex(),repeat=y.hex()))
    (D/'readbacks.json.gz').write_bytes(gzip.compress(json.dumps(rows,separators=(',',':')).encode(),mtime=0))

def point(c,x,y):
    v=c['vertices']
    def d(i):return distance(f(v[4]+(v[12]-v[4])*(i+.5)/64-24))
    normal=[h(c['prefix'][4]),h(c['prefix'][6])]
    return [*([.375+(x+.5)/256,.4375+(y+.5)/32]),*normal,d(x),f(abs(d(x//2*2+1)-d(x//2*2))),1.0]  # foreground SDF uses abs(mode)

def evaluate(c,src,p,sampler=sample):
    u0,u1,nx,ny,d,width,opacity=p
    if opacity<f(.001):return [0.]*4
    coverage=sat(f(.5-f(d/max(width,f(.0001)))))
    m0,m1,m2,m3,ra,ri,ro,aa,ai,ao,ax,ay,start,end,os,oe,rx,ry=struct.unpack_from('<18f',bytes.fromhex(c['uniform']),48)
    def shift(amount,inv,offset):
        t=sat(h(h(f(-d-offset))*h(inv)));root=h(math.sqrt(h(h(2-t)*t)))
        return h(h(amount)-h(amount)*root)
    def trans(x,y):
        r=[f(nx*x-f(ny*y)),f(nx*y+f(ny*x))]
        return [f(r[0]*m0+f(r[1]*m1)),f(r[0]*m2+f(r[1]*m3))]
    r=shift(ra,ri,ro);a=shift(aa,ai,ao)
    ref=trans(rx,ry);ab=trans(ax,ay)[::-1]
    center=[f(u+r*v) for u,v in zip([u0,u1],ref)]
    delta=[f(a*v) for v in ab]
    acc=[0.]*4
    def add(i,k,z):
        v=h(z[3] if i==3 else z[i]/max(z[3],EPS))
        acc[i]=h(f(acc[i]+k*v))
    k=1.
    for _ in range(3):
        z=sampler(src,[f(u+k*v) for u,v in zip(center,delta)])
        add(0,k,z);add(1,f(1-k),z);add(3,1,z);k=f(k-THIRD)
    k=0.
    for _ in range(4):
        z=sampler(src,[f(u-k*v) for u,v in zip(center,delta)])
        add(1,f(1-k),z);add(2,k,z);add(3,1,z);k=f(k+THIRD)
    alpha=h(f(f(f(opacity*SEVENTH)*coverage)*acc[3]))
    t=sat(f(d*f(1/f(end-start))+f(-start/f(end-start))))
    atten=h(f(1-f(os+f(oe-os)*t)))
    a=h(alpha*atten)
    return [h(v*h(h(w*h(c['edr']))*a)) for v,w in zip(acc,[.5,.333251953125,.5])]+[a]

def analyze():
    cs=cases();assert cs==json.loads((D/'cases.json').read_text())
    rows=json.loads(gzip.decompress((D/'readbacks.json.gz').read_bytes()));assert [r['name'] for r in rows]==[c['name'] for c in cs]
    stats={};residuals=[];partial=0
    for c,r in zip(cs,rows):
        assert r['first']==r['repeat'] and (D/c['sourceFiles'][0]).read_bytes()==source(c['seed'])
        want=struct.unpack('<1024H',bytes.fromhex(r['first']));src=struct.unpack('<4096H',source(c['seed']))
        for y in range(4):
            for x in range(64):
                p=point(c,x,y);cov=sat(f(.5-f(p[4]/max(p[5],f(.0001)))));partial+=0<cov<1 and p[6]>0
                off=4*(y*64+x);target=want[off:off+4];got=[word(v) for v in evaluate(c,src,p)]
                k=c['name'].rsplit('-',1)[0]+'/'+('partial' if 0<cov<1 else 'full' if cov==1 else 'outside')
                s=stats.setdefault(k,[0,0]);s[0]+=sum(a==b for a,b in zip(got,target));s[1]+=4
                if got!=list(target):residuals.append([c['name'],x,y,p,got,list(target)])
    return dict(cases=len(cs),repeatWords=len(cs)*1024,partialCoveragePoints=partial,stats=stats,residuals=residuals,scope='Straight mode4 explicit finite field, fractional transformed normals, signed shifts, edge coverage; retained counterexamples.')

if __name__=='__main__':
    if sys.argv[1:]==['--build']:build()
    elif sys.argv[1:2]==['--capture']:capture(*sys.argv[2:])
    else:
        r=analyze()
        if '--write' in sys.argv:(D/'receipt.json').write_text(json.dumps(r,separators=(',',':'))+'\n')
        else:assert r==json.loads((D/'receipt.json').read_text())
        print({k:v for k,v in r.items() if k!='residuals'});print('residual points',len(r['residuals']));print('first',r['residuals'][:8])

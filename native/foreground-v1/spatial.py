"""Apply recovered accumulation/final order to varying source/geometry.

Pass18 finite straight mode4 distance is reused as a separate execution
state; continuous geometry remains untouched.
"""
import collections,itertools,json,gzip,struct,math,sys
from foreground import DATA,h,f,sat,word,sample,source,cases,point,EPS,THIRD,SEVENTH

def distance(d):
    # Pass18 equal-blend mode4 radius 4, exact f32 constants.
    k=f(4*1.5286649465560913)
    n=max(0,f(f(d+k)/k))
    q=max(0,f(f(n*1.5286649465560913)-.5286650061607361))
    norm=h(f(f(f(q*.6541655659675598)+.3458344340324402)-1))
    return h(h(min(0,f(d+4)))+h(f(k*norm)))

def candidate(c,src,d,uv,geometry,envelope,coordinates,accum,ramp):
    m0,m1,m2,m3,ra,ri,ro,aa,ai,ao,ax,ay,start,end,os,oe,rx,ry=struct.unpack_from('<18f',bytes.fromhex(c['uniform']),48)
    d=distance(d) if geometry=='finite' else h(d)
    def shift(amount,inv,offset):
        t=sat(h(h(f(-d-offset))*h(inv)));root=h(math.sqrt(h(h(2-t)*t)))
        return h(h(amount)-(h(amount)*root if envelope=='fused' else h(h(amount)*root)))
    r=shift(ra,ri,ro);a=shift(aa,ai,ao)
    ref=[f(f(m0*rx)+f(m1*ry)),f(f(m2*rx)+f(m3*ry))]
    ab=[f(f(m2*ax)+f(m3*ay)),f(f(m0*ax)+f(m1*ay))]
    center=[f(u+(r*v if coordinates=='fused' else f(r*v))) for u,v in zip(uv,ref)]
    delta=[f(a*v) for v in ab]
    acc=[0.]*4
    def add(i,k,z):
        v=h(z[3] if i==3 else z[i]/max(z[3],EPS))
        acc[i]=h(f(acc[i]+(k*v if accum=='fused' else f(k*v))))
    k=1.
    for _ in range(3):
        z=sample(src,[f(u+(k*v if coordinates=='fused' else f(k*v))) for u,v in zip(center,delta)])
        add(0,k,z);add(1,f(1-k),z);add(3,1,z);k=f(k-THIRD)
    k=0.
    for _ in range(4):
        z=sample(src,[f(u-(k*v if coordinates=='fused' else f(k*v))) for u,v in zip(center,delta)])
        add(1,f(1-k),z);add(2,k,z);add(3,1,z);k=f(k+THIRD)
    a=h(f(SEVENTH*acc[3]))
    t=sat(f(d*f(1/f(end-start))+f(-start/f(end-start))))
    if ramp=='mix-fused':v=f(os+f(oe-os)*t)
    elif ramp=='mix-weighted':v=f(f(os*f(1-t))+f(oe*t))
    else:v=f(os+f(f(oe-os)*t))
    alpha=h(a*h(f(1-v)))
    return [h(c*h(h(w*h(c0))*alpha)) for c,w,c0 in zip(acc,[.5,.333251953125,.5],[c['edr']]*3)]+[alpha]

def analyze():
    rows=json.loads(gzip.decompress((DATA/'readbacks.json.gz').read_bytes()));obs={r['name']:struct.unpack('<1024H',bytes.fromhex(r['first'])) for r in rows}
    stats={}
    for c in cases():
        src=struct.unpack('<4096H',source(c['seed']));want=obs[c['name']]
        group=c['name'].rsplit('-',1)[0]
        for y in range(4):
            for x in range(64):
                d,uv=point(c,x,y)
                if d>=-.25:continue
                off=4*(y*64+x);target=want[off:off+4]
                for key in itertools.product(('finite','continuous'),('fused','separate'),('fused','separate'),('fused','separate'),('mix-fused','mix-weighted','mix-separate')):
                    got=[word(v) for v in candidate(c,src,d,uv,*key)]
                    s=stats.setdefault(group+'/'+('/'.join(key)),[0,0]);s[0]+=sum(a==b for a,b in zip(got,target));s[1]+=4
    return stats

if __name__=='__main__':
    out=analyze();p=DATA/'spatial-candidates.json'
    if '--write' in sys.argv:p.write_text(json.dumps(out,indent=2)+'\n')
    else:assert out==json.loads(p.read_text())
    for g in ('zero','refract','chroma','combined','edge','held','held2'):
        top=sorted(((k,v) for k,v in out.items() if k.startswith(g+'/')),key=lambda kv:-kv[1][0])[:3]
        print(g,top)
    totals=collections.defaultdict(lambda:[0,0])
    for k,v in out.items():
        q=totals[k.split('/',1)[1]];q[0]+=v[0];q[1]+=v[1]
    print('total',sorted(totals.items(),key=lambda kv:-kv[1][0])[:8])

"""Owned direct SDF foreground experiments; independent finite AIR candidate."""
import collections
import gzip
import hashlib
import json
import math
import pathlib
import struct
import sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
DATA = ROOT / 'evidence/qualification/native-foreground-v1'
sys.path.insert(0, str(ROOT/'native/refraction-v1'))
from verify import h, f, sat, sample, word

EPS = 1678/16777216
THIRD = f(1/3)
SEVENTH = f(1/7)

def source(seed):
    out = bytearray()
    for y in range(32):
        for x in range(32):
            if seed == 0:
                a,r,g,b = 1,.25,.5,.75
            elif seed == 1:
                a,r,g,b = .375,.75,.25,.125
            elif seed == 2:
                a,r,g,b = 1,(x+1)/32,0,0
            elif seed == 3:
                a,r,g,b = 1,0,(y+1)/32,0
            elif seed == 4:
                a,r,g,b = 1,0,0,((x*7+y*3)%31+1)/32
            elif seed == 5:
                a=(4+(x+3*y)%13)/16
                r,g,b=.75,.375,.125
            elif seed == 6:
                a=(5+(x*3+y*7)%11)/16
                r,g,b=(x+1)/16,(y+1)/32,((x*11+y*7)%31+1)/32
            else:
                a=(3+(x*5+y*3)%13)/16
                r,g,b=((x*9+y*13)%29+1)/32,(x+1)/16,(y+1)/32
            out += struct.pack('<4e',r*a,g*a,b*a,a)
    return bytes(out)

def cases():
    # Independent discovery / held-out profiles, not tuned to readback.
    profiles=[
        ('zero',0,0,0,0,-8,-1,0,0,1,[1/32,0,0,1/32],[1,0],[1,0]),
        ('refract',5,0,0,0,-8,-1,0,0,1,[1/32,0,0,1/32],[1,0],[1,0]),
        ('chroma',0,6,0,0,-8,-1,0,0,1,[1/32,0,0,1/32],[1,0],[1,0]),
        ('combined',5,6,0,0,-8,-1,0,0,1,[1/32,0,0,1/32],[1,0],[1,0]),
        ('edge',5,6,0,0,-8,-1,.125,.875,.75,[1/32,0,0,1/32],[1,0],[1,0]),
        ('held',-3.125,4.375,.375,-.625,-1,-8,.75,.125,1.5,[1/32,1/128,-1/64,1/32],[.75,.25],[.5,-.75]),
        ('held2',2.75,-5.625,-.25,.5,-10,-2,.375,.625,1.25,[-1/64,1/32,1/64,1/32],[.625,-.375],[-.25,.875]),
    ]
    rows=[]
    for name,ra,aa,ro,ao,start,end,os,oe,edr,m,angle,ab in profiles:
        for seed in range(8):
            # Mode4 straight edge, geometry retained from Pass18.
            prefix=[24,32,4,0,1,0,0,1,1,1,4,0]
            u=struct.pack('<32f',*prefix,*m,ra,.125,ro,aa,.125,ao,*ab,start,end,os,oe,*angle,0,0)
            v=[]
            for X,Y,sx,sy,x,y in [(-1,1,8,4,.375,.4375),(1,1,24,4,.625,.4375),(1,-1,24,12,.625,.5625),(-1,-1,8,12,.375,.5625)]:
                v.extend([X,Y,0,1,sx,sy,x,y])
            rows.append(dict(name=f'{name}-{seed}',prefix=prefix,uniform=u.hex(),vertices=v,seed=seed,edr=edr,sourceWidth=32,sourceHeight=32,levels=1,format='half',sourceFiles=[f'source-{seed}.bin']))
    return rows

def build():
    DATA.mkdir(exist_ok=True)
    for seed in range(8):
        (DATA/f'source-{seed}.bin').write_bytes(source(seed))
    (DATA/'cases.json').write_text(json.dumps(cases(),indent=2)+'\n')

def capture(a,b):
    rows=[]
    for c in cases():
        x,y=[(pathlib.Path(p)/(c['name']+'.bin')).read_bytes() for p in (a,b)]
        assert len(x)==2048 and x==y,c['name']
        rows.append(dict(name=c['name'],first=x.hex(),repeat=y.hex()))
    (DATA/'readbacks.json.gz').write_bytes(gzip.compress(json.dumps(rows,separators=(',',':')).encode(),mtime=0))

def point(c,x,y):
    return -16+(x+.5)/4,[.375+(x+.5)/256,.4375+(y+.5)/32]

def evaluate(c,src,d,uv,fused=True,accfused=True):
    m0,m1,m2,m3,ra,ri,ro,aa,ai,ao,ax,ay,start,end,os,oe,rx,ry=struct.unpack_from('<18f',bytes.fromhex(c['uniform']),48)
    def shift(amount,inv,offset):
        t=sat(h(h(-d-offset)*h(inv)))
        root=h(math.sqrt(h(h(2-t)*t)))
        return h(h(amount)-(h(amount)*root if fused else h(h(amount)*root)))
    r=shift(ra,ri,ro);a=shift(aa,ai,ao)
    ref=[f(f(m0*rx)+f(m1*ry)),f(f(m2*rx)+f(m3*ry))]
    ab=[f(f(m2*ax)+f(m3*ay)),f(f(m0*ax)+f(m1*ay))]
    center=[f(u+f(r*v)) for u,v in zip(uv,ref)]
    delta=[f(a*v) for v in ab]
    acc=[0.]*4
    def add(i,k,z):
        v=h(z[3] if i==3 else z[i]/max(z[3],EPS))
        acc[i]=h(f(acc[i]+(k*v if accfused else f(k*v))))
    k=1.
    for _ in range(3):
        z=sample(src,[f(u+f(k*v)) for u,v in zip(center,delta)])
        add(0,k,z);add(1,f(1-k),z);add(3,1,z);k=f(k-THIRD)
    k=0.
    for _ in range(4):
        z=sample(src,[f(u-f(k*v)) for u,v in zip(center,delta)])
        add(1,f(1-k),z);add(2,k,z);add(3,1,z);k=f(k+THIRD)
    alpha=h(f(f(SEVENTH*1)*acc[3]))
    t=sat(f(d*f(1/f(end-start))+f(-start/f(end-start))))
    atten=h(f(1-f(os+f((oe-os)*t))))
    rgbscale=h(h(c['edr'])*alpha)
    return [h(h(h(v*w)*rgbscale)*atten) for v,w in zip(acc,[.5,0.333251953125,.5])]+[h(alpha*atten)]

def analyze():
    rows=json.loads(gzip.decompress((DATA/'readbacks.json.gz').read_bytes()))
    cs=cases()
    assert cs==json.loads((DATA/'cases.json').read_text())
    assert [r['name'] for r in rows]==[c['name'] for c in cs]
    for seed in range(8):
        assert (DATA/f'source-{seed}.bin').read_bytes()==source(seed)
    stats={}; differences={}; residuals=[]
    byname={r['name']:bytes.fromhex(r['first']) for r in rows}
    for c,row in zip(cs,rows):
        name=c['name']; group=name.rsplit('-',1)[0]; seed=c['seed']
        assert row['first']==row['repeat'] and len(byname[name])==2048
        want=struct.unpack('<1024H',byname[name])
        src=struct.unpack('<4096H',source(seed))
        differences[name]=sum(a!=b for a,b in zip(want,struct.unpack('<1024H',byname[f'zero-{seed}'])))
        for y in range(4):
            for x in range(64):
                d,uv=point(c,x,y)
                # Full coverage on the straight side, away from helper-lane edge.
                if d>=-.25: continue
                off=4*(64*y+x)
                for fused in (False,True):
                    for accfused in (False,True):
                        got=[word(v) for v in evaluate(c,src,d,uv,fused,accfused)]
                        target=want[off:off+4]
                        key=f'{group}/{int(fused)}/{int(accfused)}'
                        s=stats.setdefault(key,dict(words=0,exact=0,maxAbs=0))
                        s['words']+=4;s['exact']+=sum(a==b for a,b in zip(got,target))
                        s['maxAbs']=max(s['maxAbs'],*(abs(struct.unpack('<e',struct.pack('<H',a))[0]-struct.unpack('<e',struct.pack('<H',b))[0]) for a,b in zip(got,target)))
                        if fused and accfused and got!=list(target):
                            residuals.append([name,x,y,got,list(target)])
    return dict(cases=len(cs),repeatWords=len(cs)*1024,changedWords=differences,candidates=stats,residuals=residuals,scope='Owned half4 SDF foreground direct reads; finite AIR candidates, not original compositor or authoritative native ISA proof.')
if __name__=='__main__':
    if sys.argv[1:]==['--build']:build()
    elif sys.argv[1:2]==['--capture']:capture(*sys.argv[2:])
    else:
        r=analyze()
        if '--write' in sys.argv:(DATA/'receipt.json').write_text(json.dumps(r,separators=(',',':'))+'\n')
        else:assert r==json.loads((DATA/'receipt.json').read_text())
        print(json.dumps({k:v for k,v in r.items() if k not in ('residuals','changedWords')},indent=2))
        print('residual points',len(r['residuals']))

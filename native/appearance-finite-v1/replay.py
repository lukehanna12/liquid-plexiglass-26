import json,struct,math,itertools,gzip,sys,collections
from cases import E,generate
def h(x):return struct.unpack('<e',struct.pack('<e',x))[0]
def f(x):return struct.unpack('<f',struct.pack('<f',x))[0]
def dec(w):return struct.unpack('<e',struct.pack('<H',w))[0]
def enc(x):return struct.unpack('<H',struct.pack('<e',x))[0]
def sat(x):return min(1,max(0,x))
EPS=dec(0x68e)
SENT=tuple(map(enc,[-.25,.125,.375,.5]))
def rows():
    cases=generate()
    if '--capture' in sys.argv:
        from pathlib import Path
        a,b=map(Path,sys.argv[-2:])
        raw=[]
        for c in cases:
            aa=(a/(c['name']+'.bin')).read_bytes()
            bb=(b/(c['name']+'.bin')).read_bytes()
            assert aa==bb and len(aa)==1024
            raw.append([c['name'],list(struct.unpack('<512H',aa))])
        (E/'readbacks.json.gz').write_bytes(gzip.compress(json.dumps(raw,separators=(',',':')).encode(),mtime=0))
    raw=json.loads(gzip.decompress((E/'readbacks.json.gz').read_bytes()))
    for c,(name,out) in zip(cases,raw,strict=True):
        assert c['name']==name
        yield c,out
def vibrant(c,i,order=(4,1,0,2,3),fused=True,div=True,over=True,combine=True):
    src=list(map(dec,(c['destination'] if c['kind']=='vibrant' else c['sampled'])[i:i+4]))
    dst=list(map(dec,c['destination'][i:i+4]))
    u=list(map(dec,c['uniform'][48:70]))
    a=src[3];den=max(a,EPS)
    v=[h(x/den) if div else h(x*h(1/den)) for x in src[:3]]+[a,1]
    m=[]
    for r in range(4):
        s=h(v[order[0]]*u[4*order[0]+r])
        for k in order[1:]:s=h(s+v[k]*u[4*k+r]) if fused else h(s+h(v[k]*u[4*k+r]))
        m.append(s)
    a=sat(m[3]);cov=dec(c['color'][3]);alpha=h(a*cov)
    color=[h(x*alpha) if combine else h(h(x*a)*cov) for x in m[:3]]
    if u[20]>0:
        color=[h(x/max(alpha,EPS)) if div else h(x*h(1/max(alpha,EPS))) for x in color]
        peak=max(color)
        if u[21]>0:
            if peak>u[20]:color=[h(x*h(u[20]/peak)) for x in color]
        else:color=[max(-.75,min(x,u[20])) for x in color]
        color=[h(x*alpha) for x in color]
    out=[h(x+y*h(1-alpha)) if over else h(x+h(y*h(1-alpha))) for x,y in zip(color+[alpha],dst)]
    out[3]=sat(out[3])
    return tuple(map(enc,out))
def field(c,i,mode=0):
    d,nx,ny,_=map(dec,c['sampled'][i:i+4])
    off=dec(c['uniform'][115])
    dot=h(nx*nx+ny*ny) if mode==0 else h(h(nx*nx)+h(ny*ny))
    inv=h(1/math.sqrt(dot))
    return f(-h(d+off)*inv),h(nx*inv),h(ny*inv)
def highlight(c,i,mode=1,order=0,fused=True):
    u=list(map(dec,c['uniform'][104:124]))
    d,nx,ny=field(c,i,mode)
    p=i//4;x=p%16;y=p//16
    dx=abs(field(c,4*(y*16+(x^1)),mode)[0]-d)
    dy=abs(field(c,4*((y^1)*16+x),mode)[0]-d)
    fw=max(f(dx+dy),f(.0001))
    def weight(width,threshold,vx,vy):
        t=sat(f(d/width));gate=f((1 if t<1 else 0)*(1-u[10])+f(1-t)*u[10])
        lo=sat(f(f(d/fw)+.5));hi=sat(f(f(f(width-d)/fw)+.5))
        dot=h(vx*nx+vy*ny) if mode==0 else h(h(vx*nx)+h(vy*ny))
        direction=sat(f(f(dot-threshold)/max(h(1-threshold),EPS)))
        return h(f(f(f(lo*gate)*hi)*direction)) if d>=-5 else 0
    a=weight(u[0],u[1],u[3],u[4]);b=weight(u[5],u[6],u[8],u[9])
    if h(a+b)<EPS:return SENT
    a=h(a/max(h(f(1+f(f(1-a)*u[2]))),EPS))
    b=h(b/max(h(f(1+f(f(1-b)*u[7]))),EPS))
    vals=[h(x*a+y*b) if order==2 else h(h(x*a)+y*b) if fused and order==0 else h(x*a+h(y*b)) if fused else h(h(x*a)+h(y*b)) for x,y in zip(u[12:16],u[16:20])]
    return tuple(map(enc,vals))
if __name__=='__main__':
    data=list(rows());stats=collections.Counter()
    for c,out in data:
        if c['kind']=='field':
            assert c['sampled']==out
            continue
        fun=vibrant if c['kind']!='highlight' else highlight
        for i in range(0,512,4):
            want=tuple(out[i:i+4]);got=fun(c,i)
            stats[c['kind'],'words']+=4
            stats[c['kind'],'exact']+=sum(a==b for a,b in zip(got,want))
            stats[c['kind'],'nonzero']+=want!=SENT and any(want)
    print(stats)
    if '--search' in sys.argv:
        subset=[(c,i,tuple(out[i:i+4])) for c,out in data if c['kind']!='field' and c['name'].startswith('discovery') for i in range(0,512,28)]
        vs=[r for r in subset if r[0]['kind']!='highlight'];hs=[r for r in subset if r[0]['kind']=='highlight']
        scores=[]
        for order in itertools.permutations(range(5)):
            for fused in [True,False]:
                score=sum(sum(x==y for x,y in zip(vibrant(c,i,order,fused),w)) for c,i,w in vs)
                scores.append((score,order,fused))
        print('matrix',sorted(scores,reverse=True)[:12])
        for _,order,fused in sorted(scores,reverse=True)[:4]:
            for div,over,combine in itertools.product([False,True],repeat=3):
                score=sum(sum(x==y for x,y in zip(vibrant(c,i,order,fused,div,over,combine),w)) for c,i,w in vs)
                print(score,order,fused,div,over,combine)
        print('highlight',[(sum(sum(x==y for x,y in zip(highlight(c,i,m,o,fu),w)) for c,i,w in hs),m,o,fu) for m,o,fu in itertools.product([0,1],range(3),[True,False])])

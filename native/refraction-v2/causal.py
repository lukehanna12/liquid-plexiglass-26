"""Independent stage-by-stage replay, preserving the original v1 residuals.

Only equal-blend circular mode-4 straight edges are claimed. The explicit
native half-distance cast follows AIR 1125, 1141-1150; not a geometry fit.
"""
import collections, math, json, struct, sys
import paired as p
import isolated as iso
K=1.5286649465560913
L=.5286650061607361
M=.6541655659675598
N=.3458344340324402
h,f,sat=p.h,p.f,p.sat
EPS=1678/16777216
def distance(d,r=4):
    k=f(r*K)
    n=max(0,f(f(d+k)/k))
    q=max(0,f(f(n*K)-L))
    normalized=h(f(f(f(q*M)+N)-1))
    return h(h(min(0,f(d+r)))+h(f(k*normalized)))
def weight(d,st,en,op):
    den=f(en-st)
    return h(h(op)*h(sat(f(d*f(1/den)+f(-st/den)))))
def mix(a,b,w,wide):
    return h(a+(b-a)*w) if wide else h(h(a*(1-w))+b*w)
def rgba(a,b,w,wide,cov):
    z=[mix(v,t,w,wide) for v,t in zip(a,b)]
    face=[h(q/max(z[3],EPS)) for q in z[:3]]
    v=[h(q*cov) for q in face]
    return [h(min(1,max(-.75,h(q/max(cov,EPS))))*cov) for q in v]+[cov]
def snap(a):return [0 if i<3 and abs(v)<EPS else v for i,v in enumerate(a)]
def sample_at(src,d,uv,n,m,a,inv):
    normal=[h(f(f(m[i]*n[0])+f(m[i+1]*n[1]))) for i in (0,2)]
    t=sat(h(-h(d)*h(inv)));root=h(math.sqrt(h(h(2-t)*t)))
    shift=h(h(a)-h(a)*root)
    return snap(p.sample(src,[f(u+v*shift) for u,v in zip(uv,normal)]))
def add(s,k,got,want):
    s[k+'Words']+=len(want);s[k+'Exact']+=sum(a==b for a,b in zip(got,want))
    return [i for i,(a,b) in enumerate(zip(got,want)) if a!=b]
def analyze():
    obs=p.read();iobs=iso.read();groups={};res=[]
    for group,st,en,op in iso.parameters():
        s=groups.setdefault(group,collections.Counter())
        for x in range(64):
            d=distance(-16+(x+.5)/4)
            w=weight(d,st,en,op)
            for wide in (0,1):
                for src in ['weight0','weight1','weight2']:
                    a=struct.unpack('<4e',iso.texture(src)[:8]);b=struct.unpack('<4e',iso.texture(src)[-8:])
                    got=[mix(v,t,w,wide) for v,t in zip(a[:3],b[:3])]
                    want=iobs[f'w-{group}-{x}-{wide}-{src}'][:3]
                    if add(s,'isolated-mix',got,want):res.append(['weight',group,x,wide,src,d,w,got,want])
    for c in p.bases():
        group=c['name'].rsplit('-',1)[0];s=groups.setdefault(group,collections.Counter())
        b=bytes.fromhex(c['uniform']);m=struct.unpack_from('<4f',b,48);ia,ii,oa,oi,st,en=struct.unpack_from('<6f',b,64);op=struct.unpack_from('<e',b,240)[0]
        src=struct.unpack('<4096H',(p.D/f'original-{c["seed"]}.bin').read_bytes());opaque=struct.unpack('<4096H',(p.D/f'rgb-{c["seed"]}.bin').read_bytes())
        for y in range(4):
            for x in range(64):
                j=(y*64+x)*4;raw,uv,n=p.point(c,x,y);d=distance(raw)
                cov=obs[c['name']+'-original'][j+3]
                if cov!=1:continue
                w=weight(d,st,en,op) if op else 0
                a=sample_at(src,d,uv,n,m,ia,ii);b=sample_at(src,d,uv,n,m,oa,oi)
                for label,amount,inv in [('inner',ia,ii),('outer',oa,oi)]:
                    got=sample_at(opaque,d,uv,n,m,amount,inv)[:3];want=obs[c['name']+'-'+label+'-rgb'][j:j+3]
                    if add(s,label,got,want):res.append([label,c['name'],x,y,raw,d,got,want])
                for wide in (0,1):
                    tag='mix32-' if wide else ''
                    aa=obs[c['name']+'-inner-rgb'][j:j+3]+(obs[c['name']+'-inner-alpha'][j],)
                    bb=obs[c['name']+'-outer-rgb'][j:j+3]+(obs[c['name']+'-outer-alpha'][j],)
                    got=[mix(v,z,w,wide) for v,z in zip(aa,bb)]
                    want=obs[c['name']+'-'+tag+'rgb'][j:j+3]+(obs[c['name']+'-'+tag+'alpha'][j],)
                    if add(s,'paired-mix',got,want):res.append(['mix',c['name'],x,y,wide,d,w,got,want])
                    got=rgba(a,b,w,wide,cov);want=obs[c['name']+'-'+tag+'original'][j:j+4]
                    if add(s,'composed',got,want):res.append(['compose',c['name'],x,y,wide,raw,d,got,want])
    # Original v1 opaque and premultiplied cases, including partial coverage.
    old=p.json.loads(p.gzip.decompress((p.OLD/'readbacks.json.gz').read_bytes()))
    old={r['name']:struct.unpack('<1024e',bytes.fromhex(r['first'])) for r in old}
    summary=collections.Counter();oldres=[]
    for c in p.cases():
        if c['format']!='half':continue
        group=c['name'].rsplit('-',1)[0]
        b=bytes.fromhex(c['uniform']);m=struct.unpack_from('<4f',b,48);ia,ii,oa,oi,st,en=struct.unpack_from('<6f',b,64);op=struct.unpack_from('<e',b,240)[0]
        src=struct.unpack('<4096H',(p.OLD/c['sourceFiles'][0]).read_bytes())
        s=collections.Counter()
        for y in range(4):
            for x in range(64):
                j=(y*64+x)*4;raw,uv,n=p.point(c,x,y);d=distance(raw)
                # Same primitive horizontal derivative, half arithmetic.
                prev=-16+(x//2*2+.5)/4+(.125 if group=='threshold' else 0)
                width=h(abs(distance(prev+.25)-distance(prev)))
                cov=0 if group=='negative' else h(sat(f(h(-d/max(width,EPS))+.5)))
                if group=='negative':a=b=[0,0,0,1]
                elif group=='simple':a=b=snap(p.sample(src,uv))
                else:a=sample_at(src,d,uv,n,m,ia,ii);b=sample_at(src,d,uv,n,m,oa,oi)
                got=rgba(a,b,weight(d,st,en,op) if op else 0,0,cov);want=old[c['name']][j:j+4]
                if add(s,'original',got,want):oldres.append([c['name'],x,y,raw,d,got,want])
        summary.update(s)
        groups.setdefault(group,collections.Counter()).update(s)
    return dict(groups={k:dict(v) for k,v in groups.items()},original=dict(summary),residuals=res,originalResiduals=oldres)
if __name__=='__main__':
    r=analyze()
    if '--write' in sys.argv:(p.D/'causal.json').write_text(json.dumps(r,indent=2)+'\n')
    else:assert r==json.loads((p.D/'causal.json').read_text())
    for k,s in r['groups'].items():print(k,{a:(v,s[a[:-5]+'Words']) for a,v in s.items() if a.endswith('Exact')})
    print('original',r['original'],'residuals',len(r['residuals']),len(r['originalResiduals']));print(r['residuals'][:8]);print(r['originalResiduals'][:8])

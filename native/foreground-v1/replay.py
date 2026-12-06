"""AIR Float32 accumulation boundaries and alternative final order."""
import collections,itertools,json,struct,sys
from foreground import h,f,word,EPS,SEVENTH,THIRD
from accumulation import weights,evaluate
from paired_taps import D,cases

def candidate(c,division,weight,rounding,output):
    p=[struct.unpack('<4e',bytes.fromhex(v)) for v in c['pixels']]
    acc=[]
    for i,w in enumerate(weights(weight)):
        if division=='half':v=[h(x[i]/max(x[3],EPS)) for x in p]
        elif division=='reciprocal':v=[h(x[i]*h(1/max(x[3],EPS))) for x in p]
        elif division=='float':v=[f(x[i]/max(x[3],EPS)) for x in p]
        elif division=='f32recip':v=[h(f(x[i]*f(1/max(x[3],EPS)))) for x in p]
        acc.append(evaluate(v,w,'forward',rounding))
    a=0.
    for v in p:a=h(a+v[3])
    alpha=h(f(SEVENTH*a));att=h(1-c['op']);edr=h(c['edr'])
    aw=h(alpha*att)
    rgb=[]
    for v,w in zip(acc,[.5,.333251953125,.5]):
        q=h(v*w)
        if output=='air':z=h(h(q*h(edr*alpha))*att)
        elif output=='late':z=h(h(q*edr)*aw)
        elif output=='alpha-late':z=h(h(q*aw)*edr)
        elif output=='scale-f32':z=h(q*h(f(f(edr*alpha)*att)))
        elif output=='scale-half':z=h(q*h(h(edr*alpha)*att))
        elif output=='scaled-attenuated':z=h(q*h(edr*aw))
        elif output=='full':z=h(q*edr*alpha*att)
        elif output=='full-alpha':z=h(q*edr*aw)
        elif output=='full-rgb':z=h(v*w*edr*alpha*att)
        elif output=='atten-first':z=h(h(q*att)*h(edr*alpha))
        elif output=='atten-before-alpha':z=h(h(h(q*att)*edr)*alpha)
        rgb.append(z)
    return [word(x) for x in rgb+[aw]]

def analyze():
    cs=cases();rows=json.loads((D/'readbacks.json').read_text());obs={r['name']:struct.unpack('<4H',bytes.fromhex(r['first'])) for r in rows}
    stats={}
    for key in itertools.product(('half','reciprocal','float','f32recip'),('loop','unrolled','direct'),('f32','f32fused','fused'),('air','late','alpha-late','scale-f32','scale-half','scaled-attenuated','full','full-alpha','full-rgb','atten-first','atten-before-alpha')):
        g=collections.defaultdict(lambda:[0,0])
        for c in cs:
            mode=c['name'].split('-',2)[2];group='heldout' if c['heldout'] else 'discovery'
            got=candidate(c,*key);want=obs[c['name']]
            s=g[(mode,group)];s[0]+=sum(x==y for x,y in zip(got,want));s[1]+=4
        stats['/'.join(key)]={'/'.join(k):v for k,v in g.items()}
    return stats

if __name__=='__main__':
    out=analyze();p=D/'replay-candidates.json'
    if '--write' in sys.argv:p.write_text(json.dumps(out,separators=(',',':'))+'\n')
    else:assert out==json.loads(p.read_text())
    modes=['base','base-edr','base-atten','base-both','straight','straight-edr','straight-atten','straight-both','reciprocal','alpha','opaque']
    for mode in modes:
        best=sorted(out.items(),key=lambda kv:(-kv[1][mode+'/discovery'][0],-kv[1][mode+'/heldout'][0]))[:3]
        print(mode,[(k,v[mode+'/discovery'],v[mode+'/heldout']) for k,v in best])
    for k,v in sorted(out.items(),key=lambda kv:-sum(x[0] for x in kv[1].values()))[:8]:print('overall',k,sum(x[0] for x in v.values()),sum(x[1] for x in v.values()))

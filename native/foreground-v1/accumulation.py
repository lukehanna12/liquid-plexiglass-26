"""Test only algebraically derived AIR weight/order candidates; no fitted weights."""
import itertools,json,struct,math
from foreground import h,f,word,THIRD
from paired_taps import D,cases

def weights(kind):
    if kind=='loop':
        p=[1.]
        for _ in range(2):p.append(f(p[-1]-THIRD))
        n=[0.]
        for _ in range(3):n.append(f(n[-1]+THIRD))
        g=[f(1-x) for x in p+n]
    elif kind=='unrolled':
        p=[f(i/3) for i in (3,2,1)]
        n=[f(i/3) for i in (0,1,2,3)]
        g=[f(1-x) for x in p+n]
    elif kind=='direct':
        p=[f(i/3) for i in (3,2,1)]
        n=[f(i/3) for i in (0,1,2,3)]
        g=[f(i/3) for i in (0,1,2,3,2,1,0)]
    elif kind=='half':
        p=[h(i/3) for i in (3,2,1)]
        n=[h(i/3) for i in (0,1,2,3)]
        g=[h(i/3) for i in (0,1,2,3,2,1,0)]
    elif kind=='rational':
        p=[i/3 for i in (3,2,1)]
        n=[i/3 for i in (0,1,2,3)]
        g=[i/3 for i in (0,1,2,3,2,1,0)]
    return [p+[0.]*4,g,[0.]*3+n]

def evaluate(values,weights,order,rounding):
    terms=[(x,w) for x,w in zip(values,weights) if w!=0]
    if order=='reverse':terms=terms[::-1]
    if order=='center-first':terms=sorted(terms,key=lambda t:-t[1])
    if order=='outer-first':terms=sorted(terms,key=lambda t:t[1])
    if rounding=='all32':return h(sum(x*w for x,w in terms))
    if rounding=='products':return h(sum(h(x*w) for x,w in terms))
    s=0.
    for x,w in terms:
        if rounding=='fused':s=h(s+x*w)
        elif rounding=='f32':s=h(f(s+f(x*w)))
        elif rounding=='f32fused':s=h(f(s+x*w))
        elif rounding=='separate':s=h(s+h(x*w))
    return s

def analyze():
    rows=json.loads((D/'readbacks.json').read_text());obs={r['name']:struct.unpack('<4H',bytes.fromhex(r['first'])) for r in rows}
    cs=[c for c in cases() if c['name'].endswith(('-straight','-opaque'))]
    out={}
    for i in range(3):
        results=[]
        for kind,order,rounding in itertools.product(('loop','unrolled','direct','half','rational'),('forward','reverse','center-first','outer-first'),('all32','products','fused','f32','f32fused','separate')):
            w=weights(kind)[i];counts=[0,0];totals=[0,0]
            for c in cs:
                vals=[struct.unpack('<4e',bytes.fromhex(v))[i] for v in c['pixels']]
                got=word(h(evaluate(vals,w,order,rounding)*[.5,.333251953125,.5][i]))
                g=int(c['heldout']);totals[g]+=1;counts[g]+=got==obs[c['name']][i]
            results.append(dict(weights=kind,order=order,rounding=rounding,discovery=counts[0],heldout=counts[1],totals=totals))
        out[str(i)]=results
    return out

if __name__=='__main__':
    import sys
    out=analyze()
    p=D/'accumulation-candidates.json'
    if '--write' in sys.argv:p.write_text(json.dumps(out,indent=2)+'\n')
    else:assert out==json.loads(p.read_text())
    for i,v in out.items():
        print('lane',i, sorted(v,key=lambda x:(-x['discovery'],-x['heldout']))[:12])

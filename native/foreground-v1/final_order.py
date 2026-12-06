"""Enumerate reassociation of retained five multiplicative AIR operands.

No new coefficients; test single shared tree across RGB lanes and cases.
Discovery and held-out scores reported separately.
"""
import functools,itertools,json,struct,sys
from foreground import h,f,word,EPS,SEVENTH
from accumulation import weights,evaluate
from paired_taps import D,cases

@functools.lru_cache(None)
def trees(leaves):
    if len(leaves)==1:return [leaves[0]]
    out=[]
    for n in range(1,len(leaves)):
        for left in itertools.combinations(leaves,n):
            if leaves[0] not in left:continue
            right=tuple(x for x in leaves if x not in left)
            for a in trees(left):
                for b in trees(right):out.append((a,b))
    return out

def expr(t):
    return t if isinstance(t,str) else '('+expr(t[0])+'*'+expr(t[1])+')'

def calc(t,operands,rounding,root=True):
    if isinstance(t,str):return operands[t]
    v=calc(t[0],operands,rounding,False)*calc(t[1],operands,rounding,False)
    if root or rounding=='half':return h(v)
    if rounding=='float':return f(v)
    return v

def analyze():
    rows=json.loads((D/'readbacks.json').read_text());obs={r['name']:struct.unpack('<4H',bytes.fromhex(r['first'])) for r in rows}
    inputs=[]
    for c in cases():
        p=[struct.unpack('<4e',bytes.fromhex(x)) for x in c['pixels']]
        a=0.
        for x in p:a=h(a+x[3])
        alpha=h(f(SEVENTH*a))
        for i,w in enumerate(weights('loop')):
            v=[h(x[i]/max(x[3],EPS)) for x in p]
            acc=evaluate(v,w,'forward','f32')
            inputs.append((dict(c=acc,w=[.5,.333251953125,.5][i],e=h(c['edr']),a=alpha,t=h(1-c['op'])),obs[c['name']][i],int(c['heldout'])))
    results=[]
    for tree in trees(tuple('cweat')):
        for rounding in ('half','float','full'):
            exact=[0,0];total=[0,0]
            for v,w,g in inputs:
                exact[g]+=word(calc(tree,v,rounding))==w;total[g]+=1
            results.append(dict(tree=expr(tree),rounding=rounding,exact=exact,total=total))
    return results

if __name__=='__main__':
    out=analyze();p=D/'final-order.json'
    if '--write' in sys.argv:p.write_text(json.dumps(out,indent=2)+'\n')
    else:assert out==json.loads(p.read_text())
    for v in sorted(out,key=lambda r:(-r['exact'][0],-r['exact'][1]))[:15]:print(v)

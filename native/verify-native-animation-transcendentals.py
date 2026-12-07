"""Directed finite interval reference for the resolved analytic candidate.

No host exp/log/sin/cos or private native helper is used for the reference.
Basic binary64 arithmetic is the existing candidate operation order, not a
claim that native uses that order outside the retained cases.
"""
from decimal import Decimal, Context, ROUND_HALF_EVEN, ROUND_FLOOR, ROUND_CEILING
from fractions import Fraction
from functools import lru_cache
import hashlib, json, math, struct, sys
from pathlib import Path

N=Context(prec=90,rounding=ROUND_HALF_EVEN)
L=Context(prec=90,rounding=ROUND_FLOOR)
H=Context(prec=90,rounding=ROUND_CEILING)
D=lambda w:struct.unpack('>d',bytes.fromhex(w))[0]
W=lambda x:struct.pack('>d',x).hex()
Q=lambda x:Decimal.from_float(x) if isinstance(x,float) else Decimal(x)
I=lambda x:(Q(x),Q(x))
def add(a,b):return (L.add(a[0],b[0]),H.add(a[1],b[1]))
def neg(a):return (a[1].copy_negate(),a[0].copy_negate())
def mul(a,b):
    xs=[(i,j) for i in a for j in b]
    return min(L.multiply(i,j) for i,j in xs),max(H.multiply(i,j) for i,j in xs)
def div(a,b):
    assert b[0]>0 or b[1]<0
    xs=[(i,j) for i in a for j in b]
    return min(L.divide(i,j) for i,j in xs),max(H.divide(i,j) for i,j in xs)
def enclose(x,fn):
    # Decimal sqrt/exp/ln are correctly rounded at the working precision.
    # Expand by one adjacent Decimal on either side of that rounded result.
    y=fn(N,Q(x))
    return N.next_minus(y),N.next_plus(y)
def unique(a):
    """Prove both endpoints lie in one IEEE nearest-even rounding cell."""
    lo,hi=a;f=float(lo);g=float(hi)
    assert f==g and math.isfinite(f),(a,f,g)
    rf=Fraction(f)
    prev=Fraction(math.nextafter(f,-math.inf))
    nxt=Fraction(math.nextafter(f,math.inf))
    left=(prev+rf)/2;right=(rf+nxt)/2
    even=(int(W(f),16)&1)==0
    assert Fraction(lo)>left or even and Fraction(lo)==left,(a,f)
    assert Fraction(hi)<right or even and Fraction(hi)==right,(a,f)
    return f
@lru_cache(maxsize=None)
def sqrt(x):
    if x==0:return x
    return unique(enclose(x,Context.sqrt))
@lru_cache(maxsize=None)
def exp(x):
    if x==0:return 1.
    return unique(enclose(x,Context.exp))
@lru_cache(maxsize=None)
def log(x):
    if x==1:return 0.
    return unique(enclose(x,Context.ln))
@lru_cache(maxsize=None)
def sincos(x):
    if x==0:return x,1.
    steps=0
    while abs(x)>1:
        h=x*.5
        assert Fraction(h)*2==Fraction(x)
        x=h;steps+=1
    # Taylor polynomials through degrees 69 and 68 on [-1,1].
    # Lagrange remainder bounds 1/70! and 1/69!, respectively.
    a=I(x);a2=mul(a,a);s=st=a;c=ct=I(1)
    for i in range(1,35):
        st=div(neg(mul(st,a2)),I((2*i)*(2*i+1)))
        ct=div(neg(mul(ct,a2)),I((2*i-1)*(2*i)))
        s=add(s,st);c=add(c,ct)
    es=H.divide(Decimal(1),Decimal(math.factorial(70)))
    ec=H.divide(Decimal(1),Decimal(math.factorial(69)))
    s=add(s,(es.copy_negate(),es));c=add(c,(ec.copy_negate(),ec))
    for _ in range(steps):
        s,c=mul(I(2),mul(s,c)),add(mul(c,c),neg(mul(s,s)))
    return unique(s),unique(c)

def parameters(m,k,d,iv):
    w=sqrt(k/m);z=min(d/(2*sqrt(m*k)),1.);a=z*w
    if z==0:end=math.inf
    elif z<1:
        b=w*sqrt(1-z*z)
        end=log((1+abs((a-iv)/b))/.001)/a
    else:
        end=0.
        start=1/w+1/(iv-w) if iv>w else 0.
        if abs(exp(-w*start)*(1+(w-iv)*start))<=.001:start=0.
        steps=0
        while end<start or abs(exp(-w*end)*(1+(w-iv)*end))>.001:
            end+=.1;steps+=1
            assert steps<100000
    return w,z,a,end
def factor(w,z,a,iv,t):
    if z<1:
        b=w*sqrt(1-z*z);s,c=sincos(b*t)
        return 1-exp(-a*t)*(c+(a-iv)/b*s)
    return 1-exp(-w*t)*(1+(w-iv)*t)

def main(path):
    rows=[json.loads(line) for line in path.read_text().splitlines()]
    analytic=[r for r in rows if r['kind']=='analytic']
    terminal=[];positions=[];counts=dict(contexts=0,samples=0,active=0,exactActive=0,admitted=0,guarded=0,terminalExact=0)
    worst=Fraction(0)
    for r in analytic:
        words=[r[k] for k in ['mass','stiffness','damping','iv']]
        m,k,d,iv=map(D,words)
        w,z,a,end=parameters(m,k,d,iv)
        counts['contexts']+=1
        expected_end=r['results'][0]['end']
        if W(end)==expected_end:counts['terminalExact']+=1
        else:
            u=abs(int(W(end),16)-int(expected_end,16))
            assert math.isfinite(end) and u<=8
            terminal.append({'parameters':words,'native':expected_end,'reference':W(end),'ulp':u})
        for res in r['results']:
            target=D(res['target'])
            for v in res['samples']:
                t=D(v['t']);counts['samples']+=1
                guard=0<z<1 and math.isfinite(end) and abs(t-D(expected_end))<=4*math.ulp(D(expected_end))
                if guard:counts['guarded']+=1
                else:
                    counts['admitted']+=1
                    assert (t>=end)==(v['p'] is None),(words,v)
                if v['p'] is None:continue
                counts['active']+=1
                actual=target*factor(w,z,a,iv,t)
                native=D(v['p'])
                err=abs(Fraction(actual)-Fraction(native))/max(Fraction(1),abs(Fraction(native)))
                assert err<=Fraction(1,500000000000),(words,v,actual)
                worst=max(worst,err)
                if W(actual)==v['p']:counts['exactActive']+=1
                else:positions.append({'parameters':words,'target':res['target'],'time':v['t'],'native':v['p'],'reference':W(actual)})
    result={'counts':counts,'terminalResiduals':terminal,'positionResiduals':positions,
            'maxNormalizedError':str(worst),'rawSHA256':hashlib.sha256(path.read_bytes()).hexdigest(),
            'certifiedPrimitiveArguments':{f.__name__:f.cache_info().currsize for f in [sqrt,exp,log,sincos]}}
    return result

def public_control(root):
    path=root/'boundary1.jsonl'
    first=root/'public-spring1.jsonl'
    second=root/'public-spring2.jsonl'
    assert first.read_bytes()==second.read_bytes()
    native=[r for r in map(json.loads,path.read_text().splitlines()) if r['kind']=='analytic']
    public=list(map(json.loads,first.read_text().splitlines()))
    assert len(native)==len(public)==405
    counts=dict(contexts=405,terminalExact=0,terminalBeyond8ULP=0,nativeFinite=0,massExact=0,stiffnessExact=0)
    for a,b in zip(native,public):
        for key in ('mass','stiffness','damping','iv'):assert a[key]==b[key]
        x,y=D(a['results'][0]['end']),D(b['publicSettling'])
        counts['terminalExact']+=x==y
        counts['terminalBeyond8ULP']+=x!=y and (not math.isfinite(x) or not math.isfinite(y) or abs(int(W(x),16)-int(W(y),16))>8)
        counts['nativeFinite']+=math.isfinite(x)
        counts['massExact']+=a['mass']==b['publicMass']
        counts['stiffnessExact']+=a['stiffness']==b['publicStiffness']
    assert counts==dict(contexts=405,terminalExact=200,terminalBeyond8ULP=205,nativeFinite=360,massExact=405,stiffnessExact=315),counts
    files=['SpringPublic.swift','public-spring1.jsonl','public-spring2.jsonl','boundary1.jsonl']
    return dict(target='macOS 26.5.1 (25F80), Apple M2',scope='Negative substitution control: public Spring construction and settlingDuration(target: 1, initialVelocity: iv, epsilon: 0.001) are not the Animation.interpolatingSpring terminal producer.',counts=counts,sha256={f:hashlib.sha256((root/f).read_bytes()).hexdigest() for f in files})

if __name__=='__main__':
    root=Path(__file__).resolve().parents[1]/'evidence/qualification/native-animation-selection-v1'
    result=main(root/'boundary1.jsonl')
    assert result==json.loads((root/'transcendental-reference.json').read_text())
    control=public_control(root)
    if sys.argv[1:]==['--write-public-receipt']:
        (root/'public-spring-receipt.json').write_text(json.dumps(control,indent=2,sort_keys=True)+'\n')
    else:
        assert not sys.argv[1:]
        assert control==json.loads((root/'public-spring-receipt.json').read_text())
    print(json.dumps(dict(reference=result['counts'],certifiedPrimitiveArguments=result['certifiedPrimitiveArguments'],maxNormalizedError=result['maxNormalizedError'],publicControl=control['counts'])))

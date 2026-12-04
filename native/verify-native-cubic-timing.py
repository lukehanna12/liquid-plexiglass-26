"""Independent finite-domain native cubic timing replay."""
import collections,hashlib,importlib.util,json,math,struct,sys
from pathlib import Path
P=Path(__file__).resolve().parents[1]/'evidence/qualification/native-cubic-timing'
D=lambda x:struct.unpack('>d',bytes.fromhex(x))[0]
W=lambda x:struct.pack('>d',x).hex()
F=lambda x:struct.unpack('>f',struct.pack('>f',x))[0]
E=2**-20
def coeff(a,b):
    c=3*a;d=3*(b-a)-c
    return 1-c-d,d,c
def sample(c,t):
    a,b,d=c
    return ((a*t+b)*t+d)*t
def deriv(c,t):
    a,b,d=c
    return (3*a*t+2*b)*t+d
def root(c,x):
    t=x
    for i in range(8):
        error=sample(c,t)-x
        if abs(error)<E:return t
        d=deriv(c,t)
        if abs(d)<1e-6:break
        t-=error/d
    lo=0.;hi=1.;t=x
    for _ in range(128):
        v=sample(c,t)
        if abs(v-x)<E:return t
        if x>v:lo=t
        else:hi=t
        z=(hi-lo)*.5+lo
        if z==t:return t
        t=z
    raise AssertionError('unresolved root')
def quant(v):
    a=abs(v/E);n=math.floor(a)
    return math.copysign((n+(a-n>=.5))*E,v)
def curve(c,x):
    x=max(0,min(1,x))
    a=coeff(c[0],c[2]);b=coeff(c[1],c[3]);t=root(a,x)
    dx=deriv(a,t);dy=deriv(b,t)
    slope=quant(dy/dx) if dx!=0 else 1. if dy==0 else math.copysign(math.inf,dy)
    return quant(sample(b,t)),slope
def main():
    d=json.loads((P/'receipt.json').read_text())
    assert d['target']=='25F80 / Apple M2'
    for p,h in d['sourceSHA256'].items():assert hashlib.sha256((P/p).read_bytes()).hexdigest()==h
    for b in d['staticRanges']:
        assert b['module']=='SwiftUICore' and b['uuid']=='A8FC6D2D-DFE9-3557-A734-7F2B231F8C97'
        assert len(bytes.fromhex(b['bytes']))==int(b['end'],16)-int(b['start'],16)
        assert len(b['instructions'])*4==len(bytes.fromhex(b['bytes']))
    words={}
    for b in d['staticRanges']:
        data=bytes.fromhex(b['bytes']);start=int(b['start'],16)
        words.update({start+i:data[i:i+4].hex() for i in range(0,len(data),4)})
    assert [words[a] for a in range(0x22d41876c,0x22d418780,4)]==['0826e8d2','0101679e','0008611e','0040661e','0008691e']
    assert [words[a] for a in range(0x22dc41f5c,0x22dc41f70,4)]==['0926e8d2','2101679e','0008611e','0040661e','0008681e']
    counts=collections.Counter();rows=[]
    for batch in ('discovery','heldOut'):
        for r in d[batch]:
            c=list(map(D,r['c']));t=D(r['t'])
            if r['kind']=='curve':
                y,v=curve(c,t)
                assert W(y)==r['y'] and W(v)==r['v'],r
                rows.append('C '+' '.join([*r['c'],r['t'],r['y'],r['v'] if math.isfinite(v) else '-']))
                counts[batch+'Curve']+=1
                counts['finiteVelocity' if math.isfinite(v) else 'singularVelocity']+=1
            else:
                dur=D(r['duration']);p=None if dur<=0 or t>dur else curve(c,t/dur)[0]
                assert r['p']==(None if p is None else W(p*2.5))
                assert r['f']==(None if p is None else struct.pack('>f',F(p)*F(2.5)).hex())
                assert r['v'] is None and not r['complete']
                rows.append('A '+' '.join([*r['c'],r['duration'],r['t'],r['p'] or '-',r['f'] or '-']))
                counts[batch+'Animation']+=1
    assert counts['discoveryCurve']==5852 and counts['heldOutCurve']==19980
    assert counts['discoveryAnimation']==1045 and counts['heldOutAnimation']==12825
    expected='\n'.join(rows)+'\n'
    if '--generate' in sys.argv:(P/'replay.tsv').write_text(expected)
    else:assert (P/'replay.tsv').read_text()==expected
    # Independent direct timing-curve -> fluid spring join. No captured
    # previous position is fed into the portable solver.
    spec=importlib.util.spec_from_file_location('spring_batch',P.parents[2]/'native/verify-native-spring-batch.py')
    spring=importlib.util.module_from_spec(spec);spec.loader.exec_module(spring)
    cross=json.loads((P.parent/'native-cross-merge/receipt.json').read_text())
    controls={'linear':[0,0,1,1],'easeIn':[.42,0,1,1],'easeOut':[0,0,.58,1],'easeInOut':[.42,0,.58,1],'timingCurve':[.1,.7,.8,.2]}
    kinds={'double':'scalar64','float':'scalar32','pair':'pair64'}
    joins=[];contexts=samples=0
    for q in cross['runs']:
        if q['old'] not in controls:continue
        k=q['kind'];t=D(q['time']);n=4 if k=='pair' else 1
        oldtarget=[1.,-2.,.1,9.] if k=='pair' else [2.5]
        f=F if k=='float' else float
        c=controls[q['old']];factor=1. if t>.5 else curve(c,t/.5)[0]
        p=[f(x*f(factor)) for x in oldtarget]
        assert spring.words(p,k)==q['sample']
        state=(p,[0.]*n,[0.]*n,t,t,0.,False)
        assert not q['complete']
        target=q['target'];x=list(map(D,target)) if k=='pair' else [f(D(target))]
        params=(D(q['response']),.8,.1)
        joins.append('Z '+kinds[k])
        joins.append('I '+' '.join([*map(W,c),','.join(map(W,oldtarget)),q['time']]))
        contexts+=1
        for row in q['after']:
            state,done=spring.advance(state,x,*params,D(row['t']),k)
            assert row['position']==(None if done else spring.words(state[0],k))
            assert row['velocity']==spring.words(state[1],k)
            assert row['complete']==state[-1]
            joins.append('A '+' '.join([*map(W,params),spring.csv(target),row['t'],str(int(done)),str(int(state[-1])),spring.csv(row['position']) if row['position'] is not None else '-',spring.csv(row['velocity'])]))
            samples+=1
    assert contexts==675
    expected='\n'.join(joins)+'\n'
    if '--generate' in sys.argv:(P/'handoff.tsv').write_text(expected)
    else:assert (P/'handoff.tsv').read_text()==expected
    print(json.dumps(dict(counts),sort_keys=True),f'; {contexts} end-to-end native timing-to-spring contexts, {samples} joined samples')

if __name__=='__main__':main()

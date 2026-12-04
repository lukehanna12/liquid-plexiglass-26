"""Independent direct native circular and interpolating spring replay."""
import collections,hashlib,importlib.util,json,math,struct,sys
from pathlib import Path
P=Path(__file__).resolve().parents[1]/'evidence/qualification/native-circular-analytic'
D=lambda w:struct.unpack('>d',bytes.fromhex(w))[0]
W=lambda x:struct.pack('>d',x).hex()
F=lambda x:struct.unpack('>f',struct.pack('>f',x))[0]
FW=lambda x:struct.pack('>f',x).hex()
def div(a,b):return a/b if b else math.inf if a else math.nan
def circle(k,x):
    if k==1:
        r=math.sqrt(1-x*x);return 1-r,abs(div(x,r))
    if k==2:
        d=x-1
        return math.sqrt(1-d*d),abs(div(d,math.sqrt(-(x-2)*x)))
    if x<.5:
        return (1-math.sqrt(1-x*(4*x)))*.5,abs(div(x+x,math.sqrt(1+x*(-4*x))))
    return (math.sqrt(x*(8-4*x)-3)+1)*.5,abs(div(x+x-2,math.sqrt(x*(-4*x+8)-3)))
def parameters(m,k,c,iv):
    w=math.sqrt(k/m);z=min(c/(2*math.sqrt(m*k)),1);a=z*w
    if z==0:end=math.inf
    elif z<1:
        b=w*math.sqrt(1-z*z);end=math.log((1+abs((a-iv)/b))/.001)/a
    else:
        end=0.
        start=1/w+1/(iv-w) if iv>w else 0.
        if abs(math.exp(-w*start)*(1+(w-iv)*start))<=.001:start=0.
        while end<start or abs(math.exp(-w*end)*(1+(w-iv)*end))>.001:end+=.1
    return w,z,a,end
def factor(w,z,a,iv,t):
    if z<1:
        b=w*math.sqrt(1-z*z);return 1-math.exp(-a*t)*(math.cos(b*t)+(a-iv)/b*math.sin(b*t))
    return 1-math.exp(-w*t)*(1+(w-iv)*t)
def fmt(words):
    if words is None:return '-'
    if isinstance(words,list):return ','.join(words)
    return words
def main():
    d=json.loads((P/'receipt.json').read_text())
    assert d['target']=='25F80 / Apple M2'
    for p,h in d['sourceSHA256'].items():assert hashlib.sha256((P/p).read_bytes()).hexdigest()==h
    counts=collections.Counter();rows=[]
    for batch in ('circular','circularHeldOut'):
        xs=[1.25,-2.5,.125,9.] if batch=='circular' else [1.2345,-2.6789,.13579,9.02468]
        scalar=2.5 if batch=='circular' else 2.1234567
        for r in d[batch]:
            k=r['kind'];t=D(r['t'])
            if k==0:continue # .linear UnitCurve is a separate public representation.
            if 'duration' not in r:
                y,v=circle(k,t)
                assert W(y)==r['p'] and W(v)==r['v']
                rows.append('C '+' '.join([str(k),r['t'],r['p'],r['v'] if math.isfinite(v) else '-']))
                counts['circularCurves']+=1
            else:
                dur=D(r['duration'])
                if dur==0 or t>dur:
                    assert all(r[n] is None for n in ('p','f','v','floatV','pair','pairV'))
                    velocity=['-']*3
                else:
                    y,v=circle(k,max(0,min(1,t/dur)))
                    assert W(y*scalar)==r['p']
                    assert FW(F(y)*F(scalar))==r['f']
                    assert [W(y*x) for x in xs]==r['pair']
                    assert W((scalar/dur)*v)==r['v']
                    assert FW(F(F(scalar)*F(1/dur))*F(v))==r['floatV']
                    assert [W((x*(1/dur))*v) for x in xs]==r['pairV']
                    velocity=[fmt(r[n]) if math.isfinite(v) else '-' for n in ('v','floatV','pairV')]
                    counts['circularSingularAnimation']+=int(not math.isfinite(v))
                assert not r['complete']
                rows.append('T '+' '.join([str(k),r['duration'],r['t'],W(scalar),','.join(map(W,xs)),fmt(r['p']),fmt(r['f']),fmt(r['pair']),*velocity]))
                counts['circularAnimation']+=1
    for batch in ('analytic','analyticHeldOut'):
        for q in d[batch]:
            m,k,c,iv=map(D,[q['mass'],q['stiffness'],q['damping'],q['iv']]);w,z,a,end=parameters(m,k,c,iv)
            target=D(q.get('target',W(2.5)));sticky=False
            rows.append('Z '+' '.join([q['mass'],q['stiffness'],q['damping'],q['iv'],W(target)]))
            counts['analyticContexts']+=1
            for r in q['rows']:
                t=D(r['t']);done=t>=end
                assert done==(r['p'] is None)
                sticky=sticky or (not done and t>=2*math.pi/math.sqrt(k))
                assert sticky==r['complete'] and r['v'] is None
                if not done:
                    v=factor(w,z,a,iv,t)
                    assert abs(v*target-D(r['p']))<=2e-12*max(1,abs(D(r['p'])))
                    assert FW(F(v)*F(target))==r['f']
                    if 'pair' in r:
                        assert all(abs(v*x-D(y))<=2e-12*max(1,abs(D(y))) for x,y in zip([1.25,-2.5,.125,9.],r['pair']))
                    counts['analyticActive']+=1
                rows.append('A '+' '.join([r['t'],str(int(sticky)),fmt(r['p']),fmt(r['f']),fmt(r.get('pair'))]))
                counts['analyticSamples']+=1
    for q in d['boundary']:
        m,k,c,iv=map(D,[q['mass'],q['stiffness'],q['damping'],q['iv']]);_,z,_,end=parameters(m,k,c,iv)
        for r in q['rows']:
            native=D(r['end'])
            assert native==end or (math.isfinite(native) and abs(native-end)<=8*math.ulp(native))
            if math.isfinite(native):
                assert r['atEnd'][0] and not r['beforeEnd'][0]
            for name,expected in [('beforeDuration',False),('atDuration',True),('afterDuration',True)]:
                nil,logical=r[name]
                if not nil:assert logical==expected
                counts['logicalBoundaryChecks']+=1
            counts['terminalBoundaries']+=1
            if native!=end:counts['terminalWordResiduals']+=1
        rows.append('B '+' '.join([q['mass'],q['stiffness'],q['damping'],q['iv'],q['rows'][0]['end']]))
    assert counts['analyticContexts']==768 and counts['analyticSamples']==15360
    assert counts['circularCurves']==6201 and counts['circularAnimation']==363
    assert counts['terminalBoundaries']==1536 and counts['logicalBoundaryChecks']==4608
    fixture='\n'.join(rows)+'\n'
    if '--generate' in sys.argv:(P/'replay.tsv').write_text(fixture)
    else:assert (P/'replay.tsv').read_text()==fixture
    # Reuse pinned native UnitCurve instruction ranges, rather than capture
    # the already retained operations a second time.
    old=json.loads((P.parent/'native-cubic-timing/receipt.json').read_text())
    words={}
    for b in old['staticRanges'][:2]:
        assert b['uuid']=='A8FC6D2D-DFE9-3557-A734-7F2B231F8C97'
        data=bytes.fromhex(b['bytes']);start=int(b['start'],16)
        words.update({start+i:data[i:i+4].hex() for i in range(0,len(data),4)})
    expected={0x22d4186ac:'0110621e',0x22d4186b0:'0108611e',0x22d4186c8:'63c0611e',0x22d4186cc:'8338631e',0x22d4186e8:'00c0611e',0x22d4186f4:'604c601e',0x22d418784:'0008601e',0x22d418788:'01106e1e',0x22d418790:'00c0611e',0x22d418794:'2038601e',0x22d41879c:'01107e1e',0x22d4187ac:'2038601e',0x22d4187b0:'00c0611e',0x22d418580:'0108601e',0x22d41858c:'21c0611e',0x22d418590:'0018611e',0x22d4185a8:'4088601e',0x22d4185d4:'00c0611e',0x22d4185d8:'2018601e',0x22d4185dc:'00c0601e'}
    assert all(words[a]==v for a,v in expected.items())
    spec=importlib.util.spec_from_file_location('spring_batch',P.parents[2]/'native/verify-native-spring-batch.py')
    spring=importlib.util.module_from_spec(spec);spec.loader.exec_module(spring)
    cross=json.loads((P.parent/'native-cross-merge/receipt.json').read_text())
    kinds={'double':'scalar64','float':'scalar32','pair':'pair64'}
    joins=[];contexts=samples=0
    for q in cross['runs']:
        if q['old']!='interpolatingSpring':continue
        kind=q['kind'];t=D(q['time']);n=4 if kind=='pair' else 1
        oldtarget=[1.,-2.,.1,9.] if kind=='pair' else [2.5]
        f=F if kind=='float' else float
        w,z,a,end=parameters(1.,150.,15.,.2)
        p=oldtarget if t>=end else [f(x*f(factor(w,z,a,.2,t))) for x in oldtarget]
        native= q['sample']
        # Scalar32 exact; finite Float64 bounded for host libm differences.
        expected_pos=spring.words(p,kind)
        if kind=='float':assert expected_pos==native
        else:
            actual=native if kind=='pair' else [native]
            assert all(abs(x-D(y))<=2e-12*max(1,abs(D(y))) for x,y in zip(p,actual))
        logical=t<end and t>=2*math.pi/math.sqrt(150.)
        assert logical==q['complete']
        state=(p,[0.]*n,[0.]*n,t,t,0.,logical)
        target=q['target'];x=list(map(D,target)) if kind=='pair' else [f(D(target))]
        params=(D(q['response']),.8,.1)
        joins.append('Z '+kinds[kind])
        joins.append('I '+','.join(map(W,oldtarget))+' '+q['time'])
        contexts+=1
        for row in q['after']:
            state,done=spring.advance(state,x,*params,D(row['t']),kind)
            assert (row['position'] is None)==done and row['complete']==state[-1]
            def verify(v,native):
                if kind=='float':assert spring.words(v,kind)==native
                else:
                    actual=native if kind=='pair' else [native]
                    assert all(abs(x-D(y))<=2e-12*max(1,abs(D(y))) for x,y in zip(v,actual))
            if not done:verify(state[0],row['position'])
            verify(state[1],row['velocity'])
            joins.append('A '+' '.join([*map(W,params),spring.csv(target),row['t'],str(int(done)),str(int(state[-1])),spring.csv(row['position']) if row['position'] is not None else '-',spring.csv(row['velocity'])]))
            samples+=1
    assert (contexts,samples)==(135,954)
    expected='\n'.join(joins)+'\n'
    if '--generate' in sys.argv:(P/'handoff.tsv').write_text(expected)
    else:assert (P/'handoff.tsv').read_text()==expected
    print(json.dumps(dict(counts),sort_keys=True),f'; {contexts} reused interpolating-to-fluid contexts, {samples} joined samples')

if __name__=='__main__':main()

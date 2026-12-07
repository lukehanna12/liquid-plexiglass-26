"""Independent replay of pinned public animation selection and boundary controls.

Native captures were made twice for each corpus on owned SwiftUI views.
No private family/parameter selection or unrestricted libm identity is inferred.
"""
import collections
import hashlib
import importlib.util
import json
import math
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
P = ROOT / 'evidence/qualification/native-animation-selection-v1'

def load(name, path):
    spec = importlib.util.spec_from_file_location(name, ROOT / path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod

cubic = load('cubic', 'native/verify-native-cubic-timing.py')
analytic = load('analytic', 'native/verify-native-circular-analytic.py')
fluid = load('fluid', 'native/verify-native-spring-batch.py')
D, W = cubic.D, cubic.W
PRESETS = {
    'default': (.5, 1., 0.), 'spring': (.5, 1., 0.), 'smooth': (.5, 1., 0.),
    'snappy': (.5, .85, 0.), 'bouncy': (.5, .7, 0.),
    'interactiveSpring': (.15, .85, .25),
    'springExplicit': (.5, 1., 0.), 'springDuration': (.5, 1., 0.),
}
CURVES = {
    'linear': [0.,0.,1.,1.], 'easeIn': [.42,0.,1.,1.],
    'easeOut': [0.,0.,.58,1.], 'easeInOut': [.42,0.,.58,1.],
}
CIRCLES = {'in':1, 'out':2, 'inOut':3}
PARAMS = (1.,150.,15.,.2)

def hashfile(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()

def rows(name):
    return [json.loads(line) for line in (P/name).read_text().splitlines()]

def word_or_absent(w):
    return '-' if w is None or not math.isfinite(D(w)) else w

def expect_descriptor(name):
    if name == 'none':
        return {'family':'nil'}
    if name in ('default','withAnimationDefault'):
        return {'family':'SwiftUI.DefaultAnimation','fields':{}}
    if name in PRESETS:
        return {'family':'SwiftUI.FluidSpringAnimation','fields':dict(zip(('response','dampingFraction','blendDuration'), map(W, PRESETS[name])))}
    if name in CURVES:
        return {'family':'SwiftUI.BezierAnimation','fields':{'duration':W(.35)}}
    assert name == 'interpolatingSpring'
    return {'family':'SwiftUI.SpringAnimation','fields':dict(zip(('mass','stiffness','damping'),map(W,PARAMS[:3])))}

def close(actual, expected):
    assert abs(actual-expected) <= 2e-12*max(1.,abs(expected)), (actual,expected)

def main():
    files=['Selection.swift','Boundary.swift','run1.jsonl','run2.jsonl','held1.jsonl','held2.jsonl','boundary1.jsonl','boundary2.jsonl','pass21-physical-gpu.json']
    retained=['native-cubic-timing','native-circular-analytic','native-spring-parameters','native-cross-merge','native-wrapper-transaction','native-spring-batch']
    hashes={name:hashfile(P/name) for name in files}
    old={f'evidence/qualification/{name}/receipt.json':hashfile(ROOT/f'evidence/qualification/{name}/receipt.json') for name in retained}
    counts=collections.Counter()
    fixture=[]
    report={'endWordResiduals':[],'positionWordResiduals':[]}
    for stem in ('run','held'):
        assert (P/f'{stem}1.jsonl').read_bytes()==(P/f'{stem}2.jsonl').read_bytes()
        data=rows(f'{stem}1.jsonl')
        previous=None
        for r in data:
            kind=r['kind']
            if kind=='descriptor':
                assert r['animation']==expect_descriptor(r['name']),r
                counts['descriptors']+=1
            elif kind=='transaction':
                root=r['root'];implicit=r['implicit'];disabled=r['disabled']
                selected=root if disabled else implicit
                expected=[{'stage':'root','disabled':disabled,'animation':expect_descriptor(root)},{'stage':'leaf','disabled':disabled,'animation':expect_descriptor(selected)}]
                assert r['records'][:2]==expected,r
                if len(r['records'])==4:
                    assert r['records'][2:]==[{'stage':k,'disabled':False,'animation':{'family':'nil'}} for k in ('root','leaf')],r
                    counts['defaultReplayVisits']+=1
                else:
                    assert len(r['records'])==2,r
                counts['transactions']+=1
                counts['transactionCheckpoints']+=len(r['records'])
                fixture.append('T '+' '.join([root,implicit,str(int(disabled)),selected]))
            elif kind=='sample':
                name=r['name'];target,t=map(D,[r['target'],r['time']])
                key=(name,r['target'])
                if key!=previous:
                    state=fluid.zero(1);sticky=False;previous=key
                    counts['namedContexts']+=1
                if name in PRESETS:
                    state,done=fluid.advance(state,[target],*PRESETS[name],t,'double')
                    assert r['position']==(None if done else W(state[0][0])),r
                    assert r['velocity']==W(state[1][0]) and r['logical']==state[-1],r
                    counts['exactNamedSamples']+=1
                elif name in CURVES:
                    p=None if t>.35 else W(cubic.curve(CURVES[name],t/.35)[0]*target)
                    assert r['position']==p and r['velocity'] is None and not r['logical'],r
                    counts['exactNamedSamples']+=1
                else:
                    assert name=='interpolatingSpring'
                    w,z,a,end=analytic.parameters(*PARAMS)
                    done=t>=end
                    sticky=sticky or (not done and t>=2*math.pi/math.sqrt(PARAMS[1]))
                    assert (r['position'] is None)==done and r['velocity'] is None and r['logical']==sticky,r
                    if not done:
                        close(target*analytic.factor(w,z,a,PARAMS[3],t),D(r['position']))
                    counts['boundedNamedAnalyticSamples']+=1
                counts['namedSamples']+=1
                fixture.append('S '+' '.join([name,r['target'],r['time'],word_or_absent(r['position']),word_or_absent(r['velocity']),str(int(r['logical']))]))
            else:
                raise AssertionError(kind)
    assert (P/'boundary1.jsonl').read_bytes()==(P/'boundary2.jsonl').read_bytes()
    for r in rows('boundary1.jsonl'):
        kind=r['kind']
        counts[kind]+=1
        if kind in ('cubic','circular'):
            t=D(r['t'])
            if kind=='cubic':
                p,v=cubic.curve(list(map(D,r['controls'])),t)
                prefix=['C',*r['controls']]
            else:
                p,v=analytic.circle(CIRCLES[r['curve']],t)
                prefix=['R',r['curve']]
            assert W(p)==r['p'],r
            assert W(v)==r['v'] or (not math.isfinite(v) and not math.isfinite(D(r['v']))),r
            if not math.isfinite(v):counts['singularCurveVelocities']+=1
            fixture.append(' '.join([*prefix,r['t'],r['p'],word_or_absent(r['v'])]))
        elif kind=='circularZero':
            t,d=map(D,[r['t'],r['duration']])
            if d==0 or t>d:
                assert r['p'] is None and r['v'] is None
                counts['circularZeroTerminal']+=1
            else:
                _,v=analytic.circle(CIRCLES[r['curve']],max(0.,min(1.,t/d)))
                assert D(r['p'])==0 and r['v'] is not None
                if math.isfinite(v):
                    assert D(r['v'])==0
                else:
                    assert not math.isfinite(D(r['v']))
                    counts['circularZeroSingular']+=1
            assert not r['logical']
            fixture.append('V '+' '.join([r['curve'],r['duration'],r['t'],word_or_absent(r['p']),word_or_absent(r['v'])]))
        else:
            assert kind=='analytic'
            names=('mass','stiffness','damping','iv')
            words=[r[n] for n in names];m,k,d,iv=map(D,words)
            w,z,a,end=analytic.parameters(m,k,d,iv)
            native_end=D(r['results'][0]['end'])
            assert native_end==end or (math.isfinite(native_end) and abs(native_end-end)<=8*math.ulp(native_end)),r
            if native_end!=end:
                report['endWordResiduals'].append({'parameters':words,'native':W(native_end),'candidate':W(end),'ulp':int(round((native_end-end)/math.ulp(native_end)))})
            if z==0:counts['undamped']+=1
            elif z<1:counts['underdamped']+=1
            else:counts['criticalOrClamped']+=1
            fixture.append('B '+' '.join([*words,word_or_absent(W(native_end))]))
            for res in r['results']:
                assert D(res['end'])==native_end,r
                counts['terminalTargetJoins']+=1
                target=D(res['target'])
                for q in res['samples']:
                    t=D(q['t']);done=q['p'] is None
                    assert q['v'] is None and q['logical']==(not done and t>=2*math.pi/math.sqrt(k)),q
                    # Native exact threshold observations are retained but the
                    # portable underdamped decision rejects the ambiguous band.
                    # This is a finite conservative contract, not a proof of
                    # an unrestricted libm error bound.
                    guard=0<z<1 and math.isfinite(native_end) and abs(t-native_end)<=4*math.ulp(native_end)
                    if guard:
                        assert abs(t-end)<=16*2**-52*max(1.,abs(end)),q
                        counts['guardedSamples']+=1
                    else:
                        assert done==(t>=end),q
                        counts['admittedBoundarySamples']+=1
                    if not done:
                        pred=target*analytic.factor(w,z,a,iv,t);actual=D(q['p'])
                        close(pred,actual)
                        counts['activeBoundarySamples']+=1
                        if W(pred)!=q['p']:
                            report['positionWordResiduals'].append({'parameters':words,'target':res['target'],'time':q['t'],'native':q['p'],'candidate':W(pred)})
                    counts['analyticSamples']+=1
                    fixture.append(('G' if guard else 'A')+' '+' '.join([*words,res['target'],q['t'],word_or_absent(q['p']),str(int(q['logical']))]))
    expected={'descriptors':26,'transactions':48,'transactionCheckpoints':180,'defaultReplayVisits':42,'namedContexts':78,'namedSamples':1560,'exactNamedSamples':1440,'boundedNamedAnalyticSamples':120,'cubic':143,'circular':39,'circularZero':60,'circularZeroTerminal':24,'circularZeroSingular':9,'analytic':405,'terminalTargetJoins':1215,'analyticSamples':12960,'activeBoundarySamples':9255,'underdamped':180,'guardedSamples':1620,'admittedBoundarySamples':11340}
    for k,v in expected.items():assert counts[k]==v,(k,counts[k],v)
    receipt={'target':'25F80 / Apple M2','sourceSHA256':hashes,'retainedReceiptSHA256':old,'counts':dict(sorted(counts.items()))}
    fixture='\n'.join(fixture)+'\n'
    if '--generate' in sys.argv:
        (P/'receipt.json').write_text(json.dumps(receipt,indent=2,sort_keys=True)+'\n')
        (P/'replay.tsv').write_text(fixture)
        (P/'apple-candidate-residuals.json').write_text(json.dumps(report,indent=2,sort_keys=True)+'\n')
    else:
        assert json.loads((P/'receipt.json').read_text())==receipt
        assert (P/'replay.tsv').read_text()==fixture
        pinned=json.loads((P/'apple-candidate-residuals.json').read_text())
        assert len(pinned['endWordResiduals'])==8 and max(abs(r['ulp']) for r in pinned['endWordResiduals'])==2
        assert len(pinned['positionWordResiduals'])==4
        # Host libm may differ from the pinned Apple candidate. Verify the
        # actual native words in the raw evidence, not a host-specific census.
        if sys.platform=='darwin' and '--check-apple-candidate' in sys.argv:
            assert pinned==report
    print(json.dumps(dict(counts),sort_keys=True))
    print(json.dumps({'hostEndWordResiduals':len(report['endWordResiduals']),'hostPositionWordResiduals':len(report['positionWordResiduals'])}))
if __name__=='__main__':
    main()

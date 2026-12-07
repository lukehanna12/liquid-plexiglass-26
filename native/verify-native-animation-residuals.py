"""Independent finite discrimination of the remaining analytic residuals.

The C and Swift probes are public primitives in owned executables, not
inspection of a blocked native implementation. Candidate alternatives
are controls, not runtime fitting or a new terminal rule.
"""
import collections
import hashlib
import importlib.util
import json
import math
import sys
from fractions import Fraction
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
E=ROOT/'evidence/qualification/native-animation-strengthening-v1'
OLD=E.parent/'native-animation-selection-v1'
def load(name,p):
    s=importlib.util.spec_from_file_location(name,ROOT/'native'/p);m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
ref=load('directed','verify-native-animation-transcendentals.py')
D,W=ref.D,ref.W
def fma(x,y,z):return float(Fraction(x)*Fraction(y)+Fraction(z))
def rows(p):return list(map(json.loads,p.read_text().splitlines()))
def ulp(a,b):return abs(int(W(a),16)-int(W(b),16))
def terminal_candidates(m,k,d,iv):
    w=ref.sqrt(k/m);z=d/(2*ref.sqrt(m*k));a=z*w
    if not 0<z<1:return {}
    b=w*ref.sqrt(1-z*z);u=abs((a-iv)/b);v=1+u
    out={
      'directed':ref.log(v/.001)/a,
      'multiply1000':ref.log(v*1000)/a,
      'logDifference':(ref.log(v)-ref.log(.001))/a,
      'logSum':(ref.log(v)+ref.log(1000.))/a,
      'reciprocalMultiply':ref.log(v/.001)*(1/a),
    }
    for name,aa,bb in [
      ('directDamping',d/(2*m),b),
      ('factorizedRadicand',a,w*ref.sqrt((1-z)*(1+z))),
      ('fusedRadicand',a,w*ref.sqrt(fma(-z,z,1.))),
      ('frequencyDifference',a,ref.sqrt(max(0.,w*w-a*a))),
      ('massFrequencyDifference',a,ref.sqrt(max(0.,k/m-a*a))),
      ('frequencyProduct',a,ref.sqrt(max(0.,(w-a)*(w+a)))),
    ]:
        if aa>0 and bb>0:out[name]=ref.log((1+abs((aa-iv)/bb))/.001)/aa
    return out
def main():
    files=['Residuals.swift','SinCos.c','residuals-a.jsonl','residuals-b.jsonl','sincos-a.tsv','sincos-b.tsv','owned-primitive-symbols.txt']
    hashes={f:hashlib.sha256((E/f).read_bytes()).hexdigest() for f in files}
    assert (E/'residuals-a.jsonl').read_bytes()==(E/'residuals-b.jsonl').read_bytes()
    assert (E/'sincos-a.tsv').read_bytes()==(E/'sincos-b.tsv').read_bytes()
    assert '___sincos_stret' in (E/'owned-primitive-symbols.txt').read_text()
    primitives={a[0]:a[1:] for a in (s.split() for s in (E/'sincos-a.tsv').read_text().splitlines())}
    counts=collections.Counter()
    variants=collections.defaultdict(collections.Counter)
    position_controls=collections.Counter()
    differences=[]
    terminals=[]
    original=json.loads((OLD/'apple-candidate-residuals.json').read_text())
    original_pos={tuple(x['parameters'])+(x['target'],x['time']):x['native'] for x in original['positionWordResiduals']}
    recovered=set()
    for r in rows(E/'residuals-a.jsonl'):
        m,k,d,iv=map(D,r['parameters']);w,z,a,end=ref.parameters(m,k,d,iv)
        label=r['label'];group='held' if label=='held' else 'neighborhood'
        counts['contexts']+=1
        counts['criticalNeighbors']+=z>=1
        native=D(r['results'][0]['end'])
        for v in r['results']:assert D(v['end'])==native
        counts['targetThresholdJoins']+=len(r['results'])
        if end!=native:
            assert math.isfinite(end) and ulp(end,native)<=8
            terminals.append(dict(label=label,parameters=r['parameters'],native=W(native),reference=W(end),ulp=ulp(end,native)))
        counts['directedTerminalExact']+=int(end==native)
        if z<1:
            b=w*ref.sqrt(1-z*z);q=(a-iv)/b
            # Arithmetic inputs are independently reproduced; public primitive
            # words (not native animation internals) are kept separate.
            for key,value in [('w',w),('z',z),('a',a),('b',b),('q',q),('logArgument',(1+abs(q))/.001)]:
                assert r[key]==W(value),(key,r)
            logarg=D(r['logArgument'])
            assert ulp(D(r['log']),ref.log(logarg))<=1
            assert r['candidate']==W(D(r['log'])/a)
            counts['swiftTerminalExact']+=int(r['candidate']==W(native))
            for name,candidate in terminal_candidates(m,k,d,iv).items():
                variants[name][group+'Total']+=1
                variants[name][group+'Exact']+=candidate==native
            arg=W(b*.013);ss,sc,cs,cc=primitives[arg]
            assert (cs,cc)==(r['sin'],r['cos'])
            if (ss,sc)!=(cs,cc):
                counts['combinedPrimitiveAffectedContexts']+=1
                differences.append(dict(label=label,argument=arg,separate=[ss,sc],combined=[cs,cc]))
            si,co,e=map(D,[cs,cc,r['exp']])
            drs,drc=ref.sincos(b*.013)
            assert ulp(D(cs),drs)<=1 and ulp(D(cc),drc)<=1
            assert ulp(e,ref.exp(-a*.013))<=1
            for target in r['results']:
                x=D(target['target'])
                v=next(v for v in target['samples'] if D(v['t'])==.013)
                assert v['p'] is not None
                p=D(v['p'])
                separate=1-e*(D(sc)+q*D(ss))
                combined=1-e*(co+q*si)
                assert W(x*combined)==v['p'],r
                position_controls['combinedExact']+=1
                position_controls['separateExact']+=x*separate==p
                for name,inner in [('fusedInner',fma(q,si,co)),('multiplyThenDivide',co+(a-iv)*si/b),('divideThenMultiply',co+(a-iv)*(si/b))]:
                    position_controls[name+'Exact']+=x*(1-e*inner)==p
                position_controls['fusedOuterExact']+=x*fma(-e,co+q*si,1)==p
                key=tuple(r['parameters'])+(target['target'],v['t'])
                if key in original_pos:
                    assert v['p']==original_pos[key] and W(x*separate)!=v['p']
                    recovered.add(key)
        for res in r['results']:
            target=D(res['target'])
            for v in res['samples']:
                t=D(v['t']);done=v['p'] is None
                assert v['v'] is None
                assert v['logical']==(not done and t>=2*math.pi/ref.sqrt(k))
                guard=0<z<1 and abs(t-end)<=16*2**-52*max(1.,abs(end))
                if guard:counts['guarded']+=1
                else:
                    counts['admitted']+=1
                    assert done==(t>=end),(label,r['parameters'],v,end,native)
                if not done:
                    p=target*ref.factor(w,z,a,iv,t)
                    assert abs(p-D(v['p']))<=2e-12*max(1.,abs(D(v['p'])))
                    counts['directedActivePositions']+=1
                    counts['directedExactPositions']+=W(p)==v['p']
                counts['samples']+=1
    counts['originalFourPositionResidualsReproduced']=len(recovered)
    assert len(recovered)==4
    assert counts['contexts']==171 and counts['criticalNeighbors']==4
    assert position_controls['combinedExact']==501
    assert len(primitives)==54 and sum(v[:2]!=v[2:] for v in primitives.values())==1
    result=dict(target='25F80 / Apple M2',sourceSHA256=hashes,priorResidualSHA256=hashlib.sha256((OLD/'apple-candidate-residuals.json').read_bytes()).hexdigest(),
      counts=dict(sorted(counts.items())),primitiveArguments=len(primitives),positionControls=dict(position_controls),terminalCandidates={k:dict(v) for k,v in variants.items()},
      combinedPrimitiveDifferences=differences,terminalResiduals=terminals,
      scope='Finite public primitive causal discrimination, not a universal libm or terminal proof. Original underdamped guard unchanged; neighboring critical/underdamped transitions and admitted outer boundary samples tested.')
    if '--generate' in sys.argv:(E/'residual-study.json').write_text(json.dumps(result,indent=2,sort_keys=True)+'\n')
    else:assert json.loads((E/'residual-study.json').read_text())==result
    print(json.dumps({k:v for k,v in result.items() if k not in ['sourceSHA256','combinedPrimitiveDifferences','terminalResiduals']}))
if __name__=='__main__':main()

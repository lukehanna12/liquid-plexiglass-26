"""Independent evaluation of actual public animation objects selected by mounted
transactions and of analytic wrapper contexts. Captures are repeated native
owned-view observations, not private graph-clock or control-internal inference."""
import collections
import hashlib
import importlib.util
import json
import math
import sys
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
E=ROOT/'evidence/qualification/native-animation-strengthening-v1'
def load(name,file):
    spec=importlib.util.spec_from_file_location(name, ROOT/'native'/file)
    mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod);return mod
cubic=load('cubic','verify-native-cubic-timing.py')
analytic=load('analytic','verify-native-circular-analytic.py')
fluid=load('fluid','verify-native-spring-batch.py')
D,W=cubic.D,cubic.W
CIRC={'circularEaseIn':1,'circularEaseOut':2,'circularEaseInOut':3}
WRAPPERS={
 'base':[],'delay':[('delay',.125)],'speed':[('speed',2.)],'slow':[('speed',.5)],'logical':[('logical',.25)],
 'delaySpeedLogical':[('delay',.125),('speed',2.),('logical',.25)],
 'repeat':[('repeat',(2,False))],'reverse':[('repeat',(2,True))],
 'nested':[('repeat',(2,True)),('repeat',(3,False))],
 'repeatDelay':[('repeat',(2,True)),('delay',.125)],'delayRepeat':[('delay',.125),('repeat',(2,True))],
 'repeatLogical':[('repeat',(2,True)),('logical',.25)],'logicalRepeat':[('logical',.25),('repeat',(2,True))]
}
def native_words(x):
    return '-' if x is None or not math.isfinite(D(x)) else x
def ws_token(ws):
    return ','.join('r:'+('-' if v[0] is None else str(v[0]))+':'+str(int(v[1])) if k=='repeat' else k+':'+W(v) for k,v in ws) or '-'
def desc_parts(desc):
    kind=desc['kind'];ws=[(w['kind'],(w['count'],w['autoreverses']) if w['kind']=='repeat' else D(w['value'])) for w in desc.get('wrappers',[])]
    if kind=='default':p=(.5,1.,0.)
    elif kind in ('spring','interpolating'):p=tuple(map(D,desc['parameters']))
    elif kind=='cubic':p=(*map(D,desc['coefficients']),D(desc['duration']))
    elif kind=='circular':p=(CIRC[desc['curve']],D(desc['duration']))
    else:assert kind=='nil';p=()
    return kind,p,ws
def desc_token(desc):
    k,p,ws=desc_parts(desc)
    return k+':'+':'.join(W(float(v)) for v in p)+';'+ws_token(ws)
def row_json(path):
    return list(map(json.loads,path.read_text().splitlines()))
def near(x):
    return [x,math.nextafter(x,-math.inf),math.nextafter(x,math.inf),math.nextafter(math.nextafter(x,-math.inf),-math.inf),math.nextafter(math.nextafter(x,math.inf),math.inf)]
def invert(coeff):
    out=[]
    for (a,b,c),lo,hi in ((coeff[:3],0,1),(coeff[3:6],-4,4)):
        cand=[(p,q) for p in near(c/3) for q in near(p+(b+c)/3) if lo<=p<=hi and lo<=q<=hi and list(map(W,cubic.coeff(p,q)))==list(map(W,(a,b,c)))]
        assert cand,coeff
        out.append(cand[0])
    return [out[0][0],out[1][0],out[0][1],out[1][1]]
def close(a,b):
    assert abs(a-b)<=2e-12*max(1.,abs(b)),(a,b)
def replay(desc,target,rows,counts,tsv):
    kind,p,ws=desc_parts(desc)
    if kind=='nil':assert not rows;return
    ss=fluid.zero(1);start=0.;cycle=0;logical=False
    if kind=='cubic':controls=invert(p[:6])
    if kind=='interpolating':w,z,a,end=analytic.parameters(*p)
    tsv.append('Q\t'+desc_token(desc)+'\t'+W(target))
    for row in rows:
        t=D(row['t']);ct=t;times=[];prev_logical=logical
        for k,v in reversed(ws):
            times.insert(0,ct)
            if k=='delay':ct=max(0.,ct-v)
            if k=='speed':ct*=v
            if k=='repeat':ct-=start
        if ct<0 and kind=='interpolating':
            counts['negativeClockRejections']+=1
            tsv.append('X\t'+row['t']);break
        if kind=='interpolating' and 0<z<1 and abs(ct-end)<=16*2**-52*max(1.,abs(end)):
            counts['terminalGuardRejections']+=1
            tsv.append('X\t'+row['t']);break
        velocity=None
        if kind in ('spring','default'):
            ss,done=fluid.advance((*ss[:-1],logical),[target],*p,ct,'double')
            position=None if done else ss[0][0];logical=ss[-1];velocity=ss[1][0]
        elif kind=='interpolating':
            done=ct>=end
            position=None if done else target*analytic.factor(w,z,a,p[3],ct)
            logical=logical or (not done and ct>=2*math.pi/math.sqrt(p[1]))
        elif kind=='cubic':
            position=None if ct>p[-1] else target*cubic.curve(controls,ct/p[-1])[0]
        else:
            if ct>p[1]:position=None
            else:
                f,v=analytic.circle(int(p[0]),max(0.,min(1.,ct/p[1])))
                position=target*f;velocity=(target/p[1])*v
        child=position
        ns=start;nc=cycle;reset=False
        for (k,v),t0 in zip(ws,times):
            if k=='logical':logical=prev_logical or t0>=v
            if k=='repeat':
                reverse=v[1] and cycle%2==1
                if position is None:
                    ns=t0;nc=cycle+1;reset=True
                    if v[0] is None or nc<max(1,v[0]):position=0. if reverse else target
                elif reverse:position=target-position
        start,cycle=ns,nc
        if reset and position is not None:ss=fluid.zero(1)
        if ws:velocity=None
        v=row['v'];n=row['p']
        assert (n is None)==(position is None) and logical==row['logical'],(desc,row,ct,position,logical)
        if position is not None:
            if kind=='interpolating':close(position,D(n));counts['boundedPositions']+=1
            else:assert W(position)==n,(desc,row,position)
            counts['exactNonanalyticPositions']+=int(kind!='interpolating')
            if kind=='interpolating':counts['hostExactAnalyticPositions']+=int(W(position)==n)
        assert (velocity is None or not math.isfinite(velocity))==(v is None or not math.isfinite(D(v))), (desc,row,velocity)
        if velocity is not None and math.isfinite(velocity):assert W(velocity)==v,(desc,row,velocity)
        singular=velocity is not None and not math.isfinite(velocity)
        counts['singularVelocities']+=int(singular);counts['finiteVelocities']+=int(velocity is not None and math.isfinite(velocity))
        counts['admittedSamples']+=1
        counts['terminalSamples']+=int(position is None)
        counts['logicalSamples']+=int(logical)
        tsv.append('\t'.join(['S',row['t'],native_words(n),native_words(v),str(int(logical)),str(cycle),W(start),W(ct),str(int(child is not None)),str(int(singular))]))
        if position is None:break
def main():
    counts=collections.Counter();tsv=[];hashes={}
    for file in ('Wrappers.swift','Transactions.swift','wrapper-a.jsonl','wrapper-b.jsonl','held-a.jsonl','held-b.jsonl','tx-a.jsonl','tx-b.jsonl','tx-held-a.jsonl','tx-held-b.jsonl'):
        hashes[file]=hashlib.sha256((E/file).read_bytes()).hexdigest()
    for stem in ('wrapper','held'):
        assert (E/(stem+'-a.jsonl')).read_bytes()==(E/(stem+'-b.jsonl')).read_bytes()
        for r in row_json(E/(stem+'-a.jsonl')):
            ws=[dict(kind=k,**({'count':v[0],'autoreverses':v[1]} if k=='repeat' else {'value':W(v)})) for k,v in WRAPPERS[r['name']]]
            desc=dict(kind='interpolating',parameters=r['parameters'],wrappers=ws)
            counts['wrapperContexts']+=1;counts['wrapperObservedSamples']+=len(r['rows'])
            replay(desc,D(r['target']),r['rows'],counts,tsv)
    for stem in ('tx','tx-held'):
        assert (E/(stem+'-a.jsonl')).read_bytes()==(E/(stem+'-b.jsonl')).read_bytes()
        rows=row_json(E/(stem+'-a.jsonl'))
        groups=collections.defaultdict(dict);family={}
        for r in rows:
            if r['kind']=='control':
                assert r['sent'] and r['before']!=r['after']
                counts['controlActions']+=1;continue
            assert r['kind']=='capture'
            counts['mountedCheckpoints']+=1
            groups[r['label']][r['stage']]=r
            if r['label'].startswith('m-') and r['stage']=='glass-root':
                j=int(r['label'].split('-')[3]);d=r['descriptor']
                assert family.setdefault(j,d)==d
            if r['label'].startswith('control-'):
                assert r['descriptor']=={'kind':'nil'} and not r['disabled'];counts['controlNilCheckpoints']+=1
            for sub in r['rows']:
                counts['selectedSolverContexts']+=1;counts['selectedObservedSamples']+=len(sub['samples'])
                replay(r['descriptor'],D(sub['target']),sub['samples'],counts,tsv)
        assert set(family)==set(range(6))
        for label,g in groups.items():
            if not label.startswith('m-'):continue
            _,i,flag,j,disabled=label.split('-');i,flag,j,disabled=map(int,(i,flag,j,disabled))
            assert set(g)=={'glass-root','glass-explicit','glass-leaf'}
            selected=(i+2)%6 if flag else j if disabled else i
            assert g['glass-root']['descriptor']==family[j]
            assert g['glass-explicit']['descriptor']==g['glass-leaf']['descriptor']==family[selected]
            assert all(r['disabled']==bool(disabled) for r in g.values())
            counts['mountedVisits']+=1
            tsv.append('\t'.join(['T',str(int(disabled)),str(flag),desc_token(family[j]),desc_token(family[i]),desc_token(family[(i+2)%6]),desc_token(family[selected])]))
    host_exact=counts.pop('hostExactAnalyticPositions',0)
    receipt=dict(target='25F80 / Apple M2',sourceSHA256=hashes,counts=dict(sorted(counts.items())),scope='Repeated public mounted transaction descriptors and their actual selected Animation evaluator; independent wrapper model on admitted nonnegative local clocks. Control action bindings nil, no internal control solver inference.')
    out='\n'.join(tsv)+'\n'
    if '--generate' in sys.argv:
        (E/'receipt.json').write_text(json.dumps(receipt,indent=2,sort_keys=True)+'\n');(E/'replay.tsv').write_text(out)
    else:
        assert json.loads((E/'receipt.json').read_text())==receipt;assert (E/'replay.tsv').read_text()==out
    print(json.dumps(receipt['counts'],sort_keys=True));print('host exact analytic positions',host_exact)
if __name__=='__main__':main()

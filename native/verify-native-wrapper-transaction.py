"""Replay native observed clock transforms, repeat state and transaction propagation."""
import collections,hashlib,importlib.util,json,math,struct,sys
from pathlib import Path
P=Path(__file__).resolve().parents[1]/'evidence/qualification/native-wrapper-transaction'
ROOT=P.parents[2]
def load(name):
    spec=importlib.util.spec_from_file_location(name,ROOT/('native/verify-native-'+name+'.py'))
    m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m
s=load('spring-batch');c=load('cubic-timing');a=load('circular-analytic')
D=s.D;W=s.W;F=s.F
WRAPPERS={'delay':[(0,.1)],'negativeDelay':[(0,-.1)],'zeroDelay':[(0,0.)],'slow':[(1,.5)],'fast':[(1,2.)],'zeroSpeed':[(1,0.)],'negativeSpeed':[(1,-1.)],'logical':[(2,.25)],'logicalZero':[(2,0.)],'logicalLate':[(2,2.)],'delayFast':[(0,.1),(1,2.)],'fastDelay':[(1,2.),(0,.1)],'logicalFast':[(2,.25),(1,2.)],'fastLogical':[(1,2.),(2,.25)]}
LOGICAL={'logicalEarly':[(2,.1)],'logicalLate':[(2,.4)],'nestedEarly':[(2,.1),(2,.4)],'nestedLate':[(2,.4),(2,.1)],'delayLogical':[(0,.1),(2,.25)],'logicalDelay':[(2,.25),(0,.1)],'logicalNegative':[(2,-.1)],'logicalFast':WRAPPERS['logicalFast'],'fastLogical':WRAPPERS['fastLogical']}
def clock(wrappers,time,sticky):
    override=None
    for k,v in reversed(wrappers):
        if k==0:time=max(0.,time-v)
        elif k==1:time*=v
        elif override is None:override=sticky or time>=v
    return time,override
def fmt(ws):
    return ','.join(str(k)+':'+W(v) for k,v in ws)
def main():
    d=json.loads((P/'receipt.json').read_text());assert d['target']=='25F80 / Apple M2'
    for p,h in d['sourceSHA256'].items():assert hashlib.sha256((P/p).read_bytes()).hexdigest()==h
    counts=collections.Counter();fixture=[]
    # Held-out and discovery causal clock traces: the child sees the OLD
    # logical flag, and an outer logical wrapper overwrites the child's flag.
    for batch in ('delegation','logical','heldClock'):
        last=None
        for q in d[batch]:
            name=q.get('name')
            ws=[(w['kind'],D(w['value'])) for w in q['wrappers']] if batch=='heldClock' else (LOGICAL if batch=='logical' else WRAPPERS).get(name)
            if ws is None:continue
            ident=q.get('id',(q['duration'],name))
            if ident!=last:last=ident;sticky=False
            ct,ov=clock(ws,D(q['t']),sticky)
            assert len(q['calls'])==1 and q['calls'][0]=={'op':'animate','time':W(ct),'logical':sticky}
            child=sticky or (batch!='delegation' and ct>=.2)
            out=child if ov is None else ov
            assert q['logical']==out and q['v'] is None and not q['merged']
            assert q['p']==(None if ct>D(q['duration']) else W(2.5*ct))
            fixture.append('C '+' '.join([fmt(ws),q['t'],str(int(sticky)),W(ct),'-' if ov is None else str(int(ov)),str(int(child)),str(int(out))]))
            sticky=out;counts[batch+'Clock']+=1
    for batch in ('repeat','heldRepeat'):
        last=None
        for q in d[batch]:
            name=q.get('name','')
            ident=q.get('id',(q['duration'],name))
            if ident!=last:
                last=ident;start=0.;cycle=0;counter=0;sticky=False
                count=q.get('count',int(name[-1]) if name and name[-1].isdigit() else 0)
                forever=q.get('forever','orever' in name)
                auto=q.get('reverse',name.startswith('reverse'))
                fixture.append('R '+' '.join(['-' if forever else str(count),str(int(auto))]))
            t=D(q['t']);ct=t-start;rev=auto and cycle%2!=0
            assert q['calls']==[{'op':'animate','time':W(ct),'logical':sticky,'counter':counter,'target':W(2.5)}]
            child=sticky or ct>=.2
            nil=ct>D(q['duration'])
            result=None
            if nil:
                cycle+=1;start=t;counter=0
                if forever or cycle<max(1,count):result=0. if rev else 2.5
            else:
                value=2.5*ct;result=2.5-value if rev else value;counter+=1
            assert q['p']==(None if result is None else W(result))
            assert q['logical']==child and q['v'] is None and not q['merged']
            fixture.append('S '+' '.join([q['t'],W(ct),str(int(sticky)),str(int(child)),'-' if nil else W(2.5*ct),'-' if result is None else W(result),str(int(nil and result is not None))]))
            sticky=child;counts[batch]+=1
    # Actual native timing and spring paths, separate from custom child witness.
    for q in d['direct']:
        if q['name'] not in WRAPPERS:continue
        base=q['base'];ws=WRAPPERS[q['name']];states=[s.zero(1),s.zero(1)];sticky=False
        fixture.append('Z '+str(base)+' '+fmt(ws))
        for row in q['rows']:
            t=D(row['t']);ct,ov=clock(ws,t,sticky);flags=[]
            for i,kind in enumerate(('double','float')):
                f=F if kind=='float' else float
                if base==2:
                    state=(*states[i][:-1],sticky)
                    state,done=s.advance(state,[2.5],.5,.8,.1,ct,kind)
                    pos=None if done else s.words(state[0],kind);flags.append(state[-1]);states[i]=state
                else:
                    factor=c.curve([0,0,1,1],max(0,min(1,ct/.5)))[0] if base==0 else a.circle(3,max(0,min(1,ct/.5)))[0]
                    pos=None if ct>.5 else s.words([f(2.5*f(factor))],kind);flags.append(sticky)
                assert pos==row['p' if i==0 else 'f']
            sticky=ov if ov is not None else flags[0]
            assert sticky==row['logical'] and row['v'] is None and row['fv'] is None
            fixture.append('A '+' '.join([row['t'],row['p'] or '-',row['f'] or '-',str(int(sticky))]))
            counts['direct']+=1
    # Repeated real native timing and spring children in each vector domain.
    # Each vector lane has its own child context/terminal state.
    def word(v,kind):
        return s.words(v,kind)
    def check(actual,expected,kind,bounded=False):
        if actual is None:assert expected is None;return
        assert expected is not None
        if bounded and kind!='float':
            values=expected if isinstance(expected,list) else [expected]
            assert all(abs(x-D(y))<=2e-12*max(1,abs(D(y))) for x,y in zip(actual,values))
        else:assert word(actual,kind)==expected
    def value_words(x):
        if x is None:return '-'
        return ','.join(x) if isinstance(x,list) else x
    for r in d['realRepeat']:
        base=r['base'];kinds=['double','float','pair'];targets=[[2.5],[2.5],[1.25,-2.5,.125,9.]]
        states=[s.zero(1),s.zero(1),s.zero(4)];starts=[0.]*3;cycles=[0]*3;sticky=[False]*3;terminal=[False]*3
        fixture.append('V '+' '.join([str(base),'-' if r['forever'] else str(r['count']),str(int(r['reverse']))]))
        counts['realRepeatContexts']+=1
        for row in r['rows']:
            t=D(row['t']);expected_words=[]
            for i,kind in enumerate(kinds):
                if terminal[i]:
                    expected_words+=['x','x'];continue
                ct=t-starts[i];rev=r['reverse'] and cycles[i]%2!=0;f=F if i==1 else float;target=targets[i]
                if base==2:
                    state=(*states[i][:-1],sticky[i]);state,done=s.advance(state,target,.5,.8,.1,ct,kind);pos=state[0];sticky[i]=state[-1];states[i]=state
                elif base==3:
                    w,z,aa,end=a.parameters(1.,150.,15.,.2);done=ct>=end
                    sticky[i]=sticky[i] or (not done and ct>=2*math.pi/math.sqrt(150.))
                    pos=[f(x*f(a.factor(w,z,aa,.2,ct))) for x in target]
                else:
                    done=ct>.5
                    factor=c.curve([0,0,1,1],max(0,min(1,ct/.5)))[0] if base==0 else a.circle(3,max(0,min(1,ct/.5)))[0]
                    pos=[f(x*f(factor)) for x in target]
                if done:
                    cycles[i]+=1;starts[i]=t
                    terminal[i]=not r['forever'] and cycles[i]>=max(1,r['count'])
                    pos=None if terminal[i] else [0.]*len(target) if rev else target
                    states[i]=s.zero(len(target))
                elif rev:pos=[f(x-y) for x,y in zip(target,pos)]
                actual=row[['p','f','pair'][i]]
                check(pos,actual,kind,base==3)
                assert sticky[i]==row[['logical','floatLogical','pairLogical'][i]]
                expected_words += [value_words(actual),str(int(sticky[i]))]
                counts['realRepeatVectorSamples']+=1
            assert row['v'] is None
            fixture.append('W '+row['t']+' '+' '.join(expected_words))
            counts['realRepeatRows']+=1
    # Real hosted-view transaction modifier path, independent of child solver.

    for q in d['transactions']+d['glassTransactions']:
        anim='root' if q['explicit'] else 'nil';disabled=q['disabled'];policy=q['policy'];mask=q['mask']
        expected=[('root',anim,disabled)]
        if not disabled and mask&1:anim='nil' if q.get('nilOuter',False) else 'outer'
        expected.append(('overrideIn',anim,disabled))
        if policy==1:anim='forced'
        if policy==2:anim='nil'
        if policy==3:disabled=True
        if policy==4:disabled=False
        expected += [('overrideOut',anim,disabled),('between',anim,disabled)]
        if not disabled and mask&2:anim='nil' if q.get('nilInner',False) else 'inner'
        expected.append(('leaf',anim,disabled))
        actual=[(v['stage'],v['animation'],v['disabled']) for v in q['records']]
        assert expected==actual[:5]
        if len(actual)>5:counts['extraTransactionTraversals']+=1;counts['extraTransactionCheckpoints']+=len(actual)-5
        fixture.append('T '+' '.join([str(int(q['explicit'])),str(int(q['disabled'])),str(mask),str(policy),str(int(q.get('nilOuter',False))),str(int(q.get('nilInner',False)))]+[a+':'+str(int(b)) for _,a,b in expected]))
        counts['transactionContexts']+=1;counts['transactionCheckpoints']+=len(expected)
    assert counts['heldClockClock']==8192 and counts['heldRepeat']==3541 and counts['repeat']==230 and counts['direct']==1108 and counts['transactionCheckpoints']==2000 and counts['transactionContexts']==400 and counts['realRepeatVectorSamples']==16243 and counts['realRepeatRows']==5577 and counts['realRepeatContexts']==96 and counts['extraTransactionTraversals']==7 and counts['extraTransactionCheckpoints']==35,counts
    out='\n'.join(fixture)+'\n'
    if '--generate' in sys.argv:(P/'replay.tsv').write_text(out)
    else:assert (P/'replay.tsv').read_text()==out
    print(json.dumps(dict(counts),sort_keys=True))
if __name__=='__main__':main()

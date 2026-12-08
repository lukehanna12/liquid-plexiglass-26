"""Independent bounded owned window state -> material graph replay, target 25F80.

No pixel capture, active fractional capture analysis, or automatic private
resource producer. Commit checkpoints are defined by observed public delivery
and the predeclared host/stage route, not fitted to scalar output.
"""
import argparse,collections,gzip,hashlib,importlib.util,json,struct
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
E=ROOT/'evidence/qualification/native-window-state-v1'
OLD=ROOT/'evidence/qualification/window-activation'
spec=importlib.util.spec_from_file_location('material',ROOT/'native/material-v1/verify.py')
material=importlib.util.module_from_spec(spec);spec.loader.exec_module(material)
def load(p):return json.loads(p.read_text())
def read(n):return [json.loads(s) for s in gzip.decompress((E/(n+'.jsonl.gz')).read_bytes()).splitlines()]
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def double(v):return struct.pack('<d',v).hex()
def graph(q):
    f,=[f['inputs'] for l in q['graph'] for f in l['filters'] if f['type']=='glassBackground']
    v=[l for l in q['graph'] if l['class']=='CASDFLayer' and any(f['type']=='vibrantColorMatrix' for f in l['filters'])][-1]
    return f,v
def words(q,style,scheme,active,d):
    f,v=graph(q)
    want=material.scalar(style,scheme,'active' if active else 'inactive',d,d,2)
    got=[f['input'+k] for k in material.FIELDS]
    assert [double(x) for x in want]==[double(x) for x in got],(q.get('stage'),q.get('phase'),[(k,x,y) for k,x,y in zip(material.FIELDS,want,got) if double(x)!=double(y)])
    assert all(type(f['input'+k]) is bool for k in material.BOOL_FIELDS)
    if not active:assert f['inputClamp']==1
    assert v['opacity']==v['presentationOpacity']==int(active)
    assert not any(l['animations'] for l in q['graph'])
    return [double(x) for x in got],v['filters'][0]['inputs']['inputColorMatrix']
def retained():
    rows=[];matrices={};clamp=collections.Counter();faces=set()
    counts=collections.Counter()
    for run in load(OLD/'receipt.json')['runs']:
        assert len(run['observations'])==13
        for i,q in enumerate(run['observations']):
            assert q['appActive'] and q['key']==q['main']==(q['stage']!='inactive')
            active=q['stage']=='active' or q['stage']=='inactive' and q['t']==0 or q['stage']=='reactivated' and q['t']!=0
            d=min(q['size']);style,scheme=q['style'],q['scheme']
            got,m=words(q,style,scheme,active,d)
            assert matrices.setdefault(scheme,m)==m
            rows.append([run['id'],i,style,scheme,int(active),d,*got,m])
            f,_=graph(q);counts['rows']+=1
            counts['immediateLag']+=active!=q['key']
            if active:
                clamp[double(f['inputClamp'])]+=1
                faces.add(json.dumps({k:v for k,v in f.items() if k.startswith('inputFaceColorMatrix')},sort_keys=True))
    assert len(rows)==286 and counts['immediateLag']==44
    bindings=load(OLD/'bindings.json')['runs'];joins=0
    assert len(bindings)==8
    for r in bindings:
        assert len(bytes.fromhex(r['central']['hex']))==264
        assert hashlib.sha256(bytes.fromhex(r['central']['hex'])).hexdigest()==r['central']['sha256']
        assert r['trace']['pending']==0 and not r['trace']['errors']
        for q in r['trace']['rows']:
            assert hashlib.sha256(bytes.fromhex(q['hex'])).hexdigest()==q['sha256'];joins+=1
    assert joins==152
    parity=load(OLD/'rust-js-parity.json');gpu=load(OLD/'apple-m2.json')
    assert parity['frames']==72 and parity['channels']==3120 and parity['profiles']==20
    assert gpu['native'] and gpu['adapter']['vendor']=='apple' and not gpu['adapter']['isFallbackAdapter']
    counts.update(numericWords=len(rows)*37,booleanFields=len(rows)*2,bindings=len(bindings),bindingJoins=joins,parityFrames=parity['frames'],parityChannels=parity['channels'],retainedPhysicalFrames=gpu['frames'],activeClampWords=len(clamp),activeFaceTuples=len(faces))
    return rows,matrices,dict(counts)
def valid(s):
    return s['scale']==2 and s['active']==s['frontmost'] and (not s['key'] or s['main']) and (not s['main'] or s['active'] and s['visible']) and (not s['visible'] or s['occlusionVisible'])
def observe(matrices):
    rows=[];counts=collections.Counter();states=collections.Counter();clamps=set();faces=set();lag_times=[];commit_delays=[]
    rejected=['appkit-dark-b','appkit-dark-c']
    for name in rejected:
        r=read(name);assert not next(q for q in r if q['kind']=='setup')['state']['occlusionVisible']
        counts['rejectedOcclusionRuns']+=1
    for name in ['app-dark-a','app-dark-b','app-held-a','app-held-b']:
        r=read(name);assert r[-1]['kind']=='done'
        assert any(q['kind']=='sample' and q['state']['active']!=q['state']['frontmost'] for q in r)
        assert not any(q['kind']=='notification' and q['name']=='NSApplicationDidResignActiveNotification' for q in r)
        counts['nestedLoopNegativeRuns']+=1
    names=['appkit-dark-a','appkit-held-a','appkit-held-b','swiftui-dark-a','swiftui-dark-b','swiftui-held-a','swiftui-held-b','loop-dark-a','loop-dark-b','loop-held-a','loop-held-b','visible-dark-a','visible-dark-b','visible-held-a','visible-held-b']
    for name in names:
        r=read(name);assert r[-1]['kind']=='done',name
        setup=next(q for q in r if q['kind']=='setup')
        assert setup['device']=='Apple M2' and '25F80' in setup['build'] and valid(setup['state'])
        assert all(setup['state'][k] for k in ('active','frontmost','key','main','visible','occlusionVisible'))
        style=setup['style'];d=min(setup['size']);state_run=not name.startswith(('loop-','visible-'))
        notes=[q for q in r if q['kind']=='notification']
        assert [q['seq'] for q in notes]==list(range(1,len(notes)+1))
        assert all(a['time']<=b['time'] for a,b in zip(notes,notes[1:]))
        counts['notifications']+=len(notes)
        counts['runs']+=1
        if state_run:
            assert any(q['owner']=='panel' and q['name']=='NSWindowDidBecomeKeyNotification' and q['state']['main'] for q in notes)
            assert any(q['owner']=='target' and q['name']=='NSWindowDidResignMainNotification' for q in notes)
        else:
            assert any(q['name']=='NSApplicationDidResignActiveNotification' and not q['state']['active'] for q in notes)
            if name.startswith('visible-'):
                assert any(q['name']=='NSApplicationDidBecomeActiveNotification' and q['state']['active'] for q in notes)
                counts['visibleAppResignReturnRuns']+=1
            else:
                assert any(q['name']=='NSApplicationDidHideNotification' for q in notes)
                assert any(q['name']=='NSApplicationDidUnhideNotification' for q in notes)
                counts['hideUnhideRuns']+=1
        req=committed=None;revision=0;prev_sample=None
        samples=[q for q in r if q['kind']=='sample']
        assert len(samples)==(65 if state_run else 19 if name.startswith('loop-') else 12)
        for i,q in enumerate(samples):
            s=q['state'];counts['rawSamples']+=1
            if not valid(s):
                counts['rejectedSamples']+=1;continue
            assert s['focus'] in ('host','field')
            desired=(bool(s['active'] and s['main'] and s['visible']),s['scheme'])
            previous=committed
            if req is None:req=committed=desired
            elif desired!=req:revision+=1;req=desired
            # Owned state stage immediate retains old graph for observed asynchronous
            # key/main and scheme updates. AppKit orderReturn is synchronous.
            commit=q['phase']!='immediate' or state_run and setup['host']=='appkit' and q['stage']=='orderReturn'
            if commit:committed=req
            active,scheme=committed
            if previous is not None and committed!=previous:
                assert prev_sample is not None and prev_sample['time']<=q['time']
                counts['committedTransitions']+=1
                if active!=previous[0]:
                    n='NSWindowDidBecomeMainNotification' if active else 'NSWindowDidResignMainNotification'
                    hits=[a for a in notes if a['stage']==q['stage'] and a['owner']=='target' and a['name']==n and a['state']['main']==active and a['time']<=q['time']]
                    assert hits,(name,q['stage'],q['phase'],active)
                    commit_delays.append(q['time']-hits[-1]['time'])
                    counts['profileCommitNotificationJoins']+=1
                if scheme!=previous[1]:
                    reqs=[a for a in r if a['kind']=='request' and a['stage']==q['stage'] and a['time']<=q['time']]
                    assert len(reqs)==1 and reqs[0]['state']['scheme']==previous[1] and s['scheme']==scheme
                    counts['schemeCommitRequestJoins']+=1
            prev_sample=q
            got,m=words(q,style,scheme,active,d)
            assert matrices[scheme]==m,(name,q['stage'],q['phase'],scheme)
            if q['phase'] in ('settled','baseline'):assert committed==req
            f,_=graph(q)
            if active:
                clamps.add(double(f['inputClamp']))
                faces.add(json.dumps({k:v for k,v in f.items() if k.startswith('inputFaceColorMatrix')},sort_keys=True))
            counts['profileLag']+=active!=desired[0]
            counts['schemeLag']+=scheme!=desired[1]
            if committed!=req:lag_times.append(q['elapsed'])
            counts['admittedSamples']+=1
            counts['keylessMainActive']+=active and not s['key'] and s['main']
            counts['visibleInactiveApp']+=not s['active'] and s['visible']
            counts['fieldFocusSamples']+=s['focus']=='field'
            counts['hiddenSamples']+=not s['visible']
            states[','.join(str(int(s[k])) for k in ('active','key','main','visible'))]+=1
            rows.append([name,i,style,d,*[int(s[k]) for k in ('active','frontmost','key','main','visible')],s['scheme'],int(commit),revision,int(active),scheme,*got,m])
    counts.update(numericWords=len(rows)*37,booleanFields=len(rows)*2,baseMatrixWords=len(rows)*20,activeClampWords=len(clamps),activeFaceTuples=len(faces))
    counts["notificationToFirstObservedCommitSeconds"]=[min(commit_delays),max(commit_delays)]
    return rows,dict(counts),dict(states),[min(lag_times),max(lag_times)]
def tsv(rows):return '\n'.join('\t'.join(map(str,x)) for x in rows)+'\n'
def main():
    p=argparse.ArgumentParser();p.add_argument('--write',action='store_true');args=p.parse_args()
    old,matrices,oc=retained();new,nc,states,lag=observe(matrices)
    files={'retained.tsv':tsv(old),'state.tsv':tsv(new)}
    inputs=[*sorted(x for x in E.iterdir() if x.suffix in ('.swift','.plist','.gz')),*[OLD/n for n in ('receipt.json','bindings.json','manifest.json','rust-js-parity.json','apple-m2.json')],ROOT/'evidence/qualification/native-material-v1/receipt.json',ROOT/'evidence/oracle/model/STATUS.json',ROOT/'evidence/oracle/model/OPEN_PROOFS.json',ROOT/'native/material-v1/verify.py']
    receipt=dict(schema=1,target='25F80 / Apple M2 / G14G',sourceCommit='aad849e276284d8397cf92fc82b5100b17e1834b',retained=oc,owned=nc,stateCombinations=states,lagSampleElapsedRange=lag,sourceSHA256={str(x.relative_to(ROOT)):sha(x) for x in inputs},fixtureSHA256={k:hashlib.sha256(v.encode()).hexdigest() for k,v in files.items()},scope='Owned actual public window state and ordinary model graph at verified 2x. Explicit observed request/commit boundary; not timing law, native display or fractional active capture. Adaptive active face/clamp and automatic resource selection remain hard full native release-certification blockers.')
    if args.write:
        for k,v in files.items():(E/k).write_text(v)
        (E/'receipt.json').write_text(json.dumps(receipt,indent=2)+'\n')
    else:
        assert all((E/k).read_text()==v for k,v in files.items())
        assert load(E/'receipt.json')==receipt
    print(json.dumps({k:receipt[k] for k in ('retained','owned','stateCombinations','lagSampleElapsedRange')}))
if __name__=='__main__':main()

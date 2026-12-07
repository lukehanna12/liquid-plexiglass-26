"""Independent native wrapper, transaction and observed clock replay.
No physical graph clock inferred from callback wall latency or display stamps.
Owned public markers are not framework memory addresses.
"""
import collections,gzip,hashlib,importlib.util,json,math,struct,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];E=ROOT/'evidence/qualification/native-time-scheduling-v1'
def load(n):
 spec=importlib.util.spec_from_file_location(n,ROOT/'native'/('verify-native-'+n+'.py'));m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m
s=load('spring-batch');c=load('cubic-timing');a=load('circular-analytic')
D,W,F=s.D,s.W,s.F
def sha(b):return hashlib.sha256(b).hexdigest()
def records(n):
 with gzip.open(E/(n+'.jsonl.gz'),'rt') as f:
  for l in f:yield json.loads(l)
def bit(b):return str(int(b))
def fmt(ws):
 return ','.join(('r:'+('-' if w['forever'] else str(w['count']))+':'+bit(w['reverse'])) if w['kind']==3 else str(w['kind'])+':'+w['value'] for w in ws)
def value(v):
 return '-' if v is None else ','.join(v) if isinstance(v,list) else v
def plan(ws,st,t):
 times=[0.]*len(ws)
 for i in range(len(ws)-1,-1,-1):
  w=ws[i];times[i]=t;k=w['kind']
  if k==0:t=max(0.,t-D(w['value']))
  if k==1:t*=D(w['value'])
  if k==3:t-=st[0]
 return t,times
def unwind(ws,st,t,times,p,logical,target,f):
 start,cycle,sticky,_=st;newstart,newcycle=start,cycle;reset=False
 for w,wt in zip(ws,times):
  k=w['kind']
  if k==2:logical=sticky or wt>=D(w['value'])
  elif k==3:
   rev=w['reverse'] and cycle%2!=0
   if p is None:
    newcycle=cycle+1;newstart=wt;reset=True
    if w['forever'] or newcycle<max(1,w['count']):p=[0.]*len(target) if rev else target
   elif rev:p=[f(x-y) for x,y in zip(target,p)]
 return p,(newstart,newcycle,logical,p is None),reset and p is not None
class Separate:
 """Discriminating countermodel: independent start/cycle at each repeat."""
 def __init__(self,ws,keep):
  self.ws=ws;self.keep=keep;self.child=Separate(ws[:-1],keep) if ws else None;self.start=0.;self.cycle=0;self.counter=0
 def reset(self):
  self.counter=0
  if self.child:self.child.reset()
 def step(self,t,logical,duration,calls):
  if not self.ws:
   calls.append(dict(op='animate',time=W(t),logical=logical,counter=self.counter,target=W(2.5)));self.counter+=1
   return (None if t>duration else 2.5*t),logical or t>=.125
  w=self.ws[-1];k=w['kind']
  if k==0:return self.child.step(max(0.,t-D(w['value'])),logical,duration,calls)
  if k==1:return self.child.step(t*D(w['value']),logical,duration,calls)
  if k==2:
   p,l=self.child.step(t,logical,duration,calls);return p,logical or t>=D(w['value'])
  p,l=self.child.step(t-self.start,logical,duration,calls);rev=w['reverse'] and self.cycle%2!=0
  if p is None:
   self.cycle+=1;self.start=t
   if self.keep:self.child.reset()
   else:self.child=Separate(self.ws[:-1],self.keep)
   return (None if not w['forever'] and self.cycle>=max(1,w['count']) else 0. if rev else 2.5),l
  return (2.5-p if rev else p),l
def nested(n,fixture):
 stats=collections.Counter();bad=[[],[]];last=None
 for q in records(n):
  key=(q['split'],q['id'])
  if key!=last:
   assert q['step']==0;last=key;st=(0.,0,False,False);counter=0;ws=q['wrappers'];duration=D(q['duration'])
   stats['contexts']+=1;stats['nestedRepeatContexts']+=sum(w['kind']==3 for w in ws)>1
   fixture.append(['N',n+':'+str(key[0])+':'+str(key[1]),q['duration'],fmt(ws)])
   alts=[Separate(ws,False),Separate(ws,True)];sticky=[False,False]
  assert ws==q['wrappers'] and duration==D(q['duration']) and not st[-1]
  t=D(q['t']);ct,times=plan(ws,st,t);incoming=st[2]
  assert q['calls']==[dict(op='animate',time=W(ct),logical=incoming,counter=counter,target=W(2.5))],q
  child=None if ct>duration else [2.5*ct];cl=incoming or ct>=.125
  p,st,reset=unwind(ws,st,t,times,child,cl,[2.5],float)
  assert q['p']==(None if p is None else W(p[0])) and q['logical']==st[2] and q['v'] is None and not q['merged'],q
  fixture.append(['S',q['t'],W(ct),bit(incoming),str(counter),value(q['p']),bit(st[2]),bit(reset),W(st[0]),str(st[1])])
  counter=0 if reset else counter+1
  stats['samples']+=1;stats['negativeChildClock']+=ct<0;stats['reset']+=reset
  stats['zeroChildClock']+=ct==0;stats['terminal']+=p is None
  for j,m in enumerate(alts):
   calls=[];v,sticky[j]=m.step(t,sticky[j],duration,calls)
   if calls!=q['calls'] or (None if v is None else W(v))!=q['p'] or sticky[j]!=q['logical']:
    bad[j].append([*key,q['step']])
 return dict(stats,independentResetResidualRows=len(bad[0]),independentRetainResidualRows=len(bad[1]),independentResetResidualContexts=len({tuple(r[:2]) for r in bad[0]}),independentRetainResidualContexts=len({tuple(r[:2]) for r in bad[1]}))
def real(fixture):
 stats=collections.Counter()
 for run in records('real-nested-a'):
  base=run['base'];ws=run['wrappers'];stats['contexts']+=1
  for i,kind in enumerate(['double','float','pair']):
   st=(0.,0,False,False);key=['p','f','pair'][i];lk=['logical','floatLogical','pairLogical'][i]
   target=[1.25,-2.5,.125,9.] if i==2 else [2.5];f=F if i==1 else float;ss=s.zero(len(target))
   fixture.append(['R',str(base),str(i),str(run['id']),fmt(ws)])
   for row in run['rows']:
    if st[-1]:assert key not in row;continue
    assert key in row;t=D(row['t']);ct,times=plan(ws,st,t);logical=st[2]
    if base==2:
     assert ct>=0;ss,done=s.advance((*ss[:-1],logical),target,.5,.8,.1,ct,kind);p=None if done else ss[0];logical=ss[-1]
    elif base==3:
     assert ct>=0;w,z,aa,end=a.parameters(1.,150.,15.,.2);done=ct>=end
     logical=logical or (not done and ct>=2*math.pi/math.sqrt(150.));p=None if done else [f(x*f(a.factor(w,z,aa,.2,ct))) for x in target]
    else:
     factor=c.curve([0,0,1,1],max(0,min(1,ct/.5)))[0] if base==0 else a.circle(3,max(0,min(1,ct/.5)))[0]
     p=None if ct>.5 else [f(x*f(factor)) for x in target]
    p,st,reset=unwind(ws,st,t,times,p,logical,target,f)
    if reset:ss=s.zero(len(target))
    want=row[key];got=None if p is None else s.words(p,kind)
    if base==3 and i!=1 and p is not None:
     assert want is not None and all(abs(x-D(y))<=2e-12*max(1,abs(D(y))) for x,y in zip(p,want if i==2 else [want])),(run['id'],i,row)
     stats['boundedAnalyticVectorSamples']+=1
    else:assert got==want,(base,run['id'],i,row,got);stats['exactVectorSamples']+=1
    assert st[2]==row[lk]
    stats['vectorSamples']+=1;stats['family'+str(base)]+=1;stats['reset']+=reset
    fixture.append(['A',row['t'],value(want),bit(row[lk])])
 return dict(stats)
STAGES=['root','overrideIn','overrideOut','between','leaf']
def expected_visit(root,prev,conf):
 anim=root['animation'];disabled=root['disabled'];out=[(anim,disabled)]
 if not disabled and prev is not None and root['outer']!=prev[0]:anim=0 if conf['nilOuter'] else 11
 out.append((anim,disabled))
 p=conf['policy']
 if p==1:anim=13
 if p==2:anim=0
 if p==3:disabled=True
 if p==4:disabled=False
 out.extend([(anim,disabled)]*2)
 if not disabled and prev is not None and root['inner']!=prev[1]:anim=0 if conf['nilInner'] else 12
 out.append((anim,disabled));return out
def desc(v):return ','.join(str(v[k]) for k in ['event','payload','outer','inner','animation'])+','+bit(v['disabled'])
def schedule_write(pending,x):
 if pending is not None and pending['event']==x['event']:
  assert (pending['animation'],pending['disabled'])==(x['animation'],x['disabled'])
  return x,[]
 return x,[] if pending is None else [pending]
def schedule_drain(pending):
 return None,[] if pending is None else [pending,dict(pending,event=0,animation=0,disabled=False)]
def tx(n,fixture):
 stats=collections.Counter();conf=None;events={};mutations={};group=[];prev=None;pending=None;roots=[];scheduled=[];actions=[];scopes=[];completions=collections.Counter();lastseq=-1;lastwall=-math.inf
 def add_action(kind,q,x=None):
  nonlocal pending
  if kind=='write':
   if pending is not None:stats['coalescedWrites' if pending['event']==x['event'] else 'distinctFlushes']+=1
   pending,emit=schedule_write(pending,x)
  else:
   if pending is None:stats['emptyDrains']+=1
   else:stats['nonemptyDrains']+=1
   pending,emit=schedule_drain(pending)
  actions.append((kind,q['seq'],x,emit));scheduled.extend(emit)
 for q in records(n):
  assert q['seq']==lastseq+1 and D(q['wall'])>=lastwall
  lastseq=q['seq'];lastwall=D(q['wall']);k=q['kind']
  if k=='configuration':
   assert not q['active'] and not q['key'];conf=q;prev=None;group=[];pending=None;roots=[];scheduled=[];actions=[];scopes=[];mutations={};marked=q.get('marked',True)
   stats['scenes']+=1;stats['markedScenes']+=marked
   fixture.append(['T',n+':'+str(q['scene']),str(q['policy']),bit(q['nilOuter']),bit(q['nilInner'])])
  elif k=='eventBegin':
   assert q['event'] not in events;events[q['event']]=q;scopes.append(q['event']);stats['events']+=1
   if n.startswith('mounted'):
    x=q;mutations[q['payload']]=q;stats['mutations']+=1;add_action('write',q,x)
  elif k=='eventEnd':
   assert scopes.pop()==q['event']
  elif k=='mutation':
   assert scopes[-1]==q['event'] and q['payload'] not in mutations
   mutations[q['payload']]=q;stats['mutations']+=1
   if marked:
    e=events[q['event']];add_action('write',q,dict(q,animation=e['animation'],disabled=e['disabled']))
  elif k=='drainBegin':
   if marked:add_action('drain',q)
  elif k=='drain' and not n.startswith('held'):
   if marked:add_action('drain',q)
  elif k=='traversal':
   assert q['stage']==STAGES[len(group)];group.append(q)
   if q['stage']!='leaf':continue
   root=group[0];roots.append(root)
   assert all(all(v[k]==root[k] for k in ('event','payload','outer','inner')) for v in group)
   if root['event']:
    e=events[root['event']];m=mutations[root['payload']]
    assert m['seq']<root['seq'] and m['event']==root['event'] and all(root[k]==e[k] for k in ('animation','disabled'))
    stats['markedVisits']+=1
   elif marked:
    assert root['animation']==0 and not root['disabled']
    stats['defaultVisits']+=1;stats['additionalDefaultVisits']+=root['payload']!=0
   else:
    assert root['event']==0
    stats['unmarkedVisits']+=1
   if root['payload']:
    m=mutations[root['payload']];assert m['seq']<root['seq'] and all(root[k]==m[k] for k in ('outer','inner'))
   want=expected_visit(root,prev,conf);assert want==[(v['animation'],v['disabled']) for v in group],(n,root,group,want)
   fixture.append(['V',desc(root),','.join(str(x)+':'+bit(y) for x,y in want)])
   prev=root['outer'],root['inner'];group=[];stats['visits']+=1;stats['checkpoints']+=5
  elif k=='completion':
   assert q['event'] in events and events[q['event']]['seq']<q['seq']
   completions[q['event'],q['criteria']]+=1;stats['completionCallbacks']+=1
  elif k=='sceneEnd':
   assert not q['active'] and not q['key'] and not group and not scopes
   if marked:
    assert pending is None and roots and roots[0]['event']==0 and roots[0]['payload']==0
    assert [desc(x) for x in scheduled]==[desc(x) for x in roots[1:]],(n,conf['scene'])
    # Causal order of distinct-marker flush and prospective explicit drains.
    riter=iter(roots[1:]);fixture.append(['Q',n+':'+str(conf['scene'])])
    for idx,(action,seq,x,emit) in enumerate(actions):
     got=[next(riter) for _ in emit]
     if action=='write' and got:
      assert got[0]['seq']>seq
      if idx+1<len(actions):assert got[0]['seq']<actions[idx+1][1]
      stats['causalWriteJoins']+=1
     if action=='drain' and got:
      if n.startswith('held'):
       assert all(r['seq']>seq for r in got)
       if idx+1<len(actions):assert all(r['seq']<actions[idx+1][1] for r in got)
       stats['causalDrainJoins']+=len(got)
      else:assert all(r['seq']<seq for r in got)
     fixture.append(['W',desc(x),';'.join(map(desc,got)) or '-'] if action=='write' else ['D',';'.join(map(desc,got)) or '-'])
   else:
    # Same animation and flags without markers: callback registration
    # distinguishes scopes in these controls. Do not infer private identity.
    seen={r['payload'] for r in roots}
    assert (4 in seen)==(5 in seen)==conf['completion']
    stats['unmarkedDistinctSeparatedControls' if conf['completion'] else 'unmarkedDistinctCoalescedControls']+=1
 assert all(v==1 for v in completions.values())
 return dict(stats)
def historical(fixture):
 d=json.loads((ROOT/'evidence/qualification/native-wrapper-transaction/receipt.json').read_text());stats=collections.Counter()
 for q in d['transactions']+d['glassTransactions']:
  if len(q['records'])==5:continue
  assert len(q['records'])==10
  # The earlier receipt does not carry markers or actual value tokens.
  # This is only a default-root-compatible arithmetic replay on known masks.
  fixture.append(['T','old:'+str(stats['cases']),str(q['policy']),bit(q.get('nilOuter',False)),bit(q.get('nilInner',False))])
  prev=(0,0);initial=dict(event=0,payload=0,outer=0,inner=0,animation=0,disabled=False)
  roots=[initial,dict(event=1,payload=1,outer=int(bool(q['mask']&1)),inner=int(bool(q['mask']&2)),animation=1 if q['explicit'] else 0,disabled=q['disabled'])]
  roots.append(dict(roots[-1],event=0,animation=0,disabled=False))
  names={'nil':0,'root':1,'outer':11,'inner':12,'forced':13}
  for i,root in enumerate(roots):
   want=expected_visit(root,None if i==0 else prev,dict(q,nilOuter=q.get('nilOuter',False),nilInner=q.get('nilInner',False)))
   if i:assert want==[(names[r['animation']],r['disabled']) for r in q['records'][(i-1)*5:i*5]]
   fixture.append(['V',desc(root),','.join(str(x)+':'+bit(y) for x,y in want)]);prev=root['outer'],root['inner']
  stats['cases']+=1;stats['additionalCheckpoints']+=5
 return dict(stats)
def clock(n):
 stats=collections.Counter();ctx={};events={};accepted=set();conf=None;display=None;pending=None;groups={};brackets={};frames=[];mergeModes=collections.Counter();latency=0.;machDelta=0.;lastseq=-1;lastwall=-math.inf;completion=collections.Counter();stateCopies=[]
 for q in records(n):
  wall=D(q['wall']);assert q['seq']==lastseq+1 and wall>=lastwall
  lastseq=q['seq'];lastwall=wall;k=q['kind'];stats[k]+=1
  if k=='configuration':
   assert not q['active'] and not q['key'];conf=q;display=None
  elif k=='eventBegin':
   assert q['event'] not in events;events[q['event']]=q
  elif k=='display':
   ts=D(q['timestamp']);tt=D(q['targetTimestamp']);dur=D(q['duration']);assert ts<=tt and dur>0
   if display is not None:
    assert ts>=D(display['timestamp'])
    stats['displayGapsOverTwoPeriods']+=ts-D(display['timestamp'])>2*dur
   display=q
  elif k=='renderBegin':
   assert pending is None;pending=dict(q,callbacks=0)
  elif k=='renderEnd':
   assert pending is not None and q['frame']==pending['frame'];assert len(q['sha256'])==64
   stats['callbacksInsideRenderer']+=pending['callbacks'];stats['sentinelFrames']+=q['sentinel']
   frames.append([q['scene'],q['frame'],pending['requestedElapsed'],pending['callbacks'],q['sentinel'],q['sha256']]);pending=None
  elif k=='merge':
   assert q['event'] in events;mergeModes[str(conf['mode'])]+=1
   if q['accept']:accepted.add((q['context'],q['event']));stats['acceptedMerge']+=1
   else:stats['rejectedMerge']+=1
  elif k=='completion':
   assert q['event'] in events and events[q['event']]['seq']<q['seq'];completion[q['event'],q['criteria']]+=1
  elif k=='animate':
   event=events[q['event']];assert event['seq']<q['seq'] and event['scene']==q['scene']
   t=D(q['t']);assert math.isfinite(t);assert q['logicalOut']==(q['logicalIn'] or t>=.09375) and (q['result'] is None)==(t>.1875)
   stats['logicalAndTerminalExact']+=1;stats['negativeElapsed']+=t<0
   # The custom witness identity may be copied by the native engine.
   # Count transitions are not assumed to be a unique mutable allocation.
   key=q['context'];p=ctx.get(key)
   if p:
    gap=q['count']-p['count']
    stats['nonUnitCountTransitions']+=gap!=1;stats['backwardCountTransitions']+=gap<0;stats['repeatedCountTransitions']+=gap==0
    stats['sameElapsedTransitions']+=q['t']==p['t']
    if q['event']!=p['event']:
     assert (key,q['event']) in accepted or (key,p['event']) in accepted
     stats['acceptedContextEventTransfers']+=1
    if gap!=1 and len(stateCopies)<8:stateCopies.append([p['seq'],q['seq'],key,p['count'],q['count']])
   else:assert q['count']==0;stats['witnessIdentities']+=1
   ctx[key]=q
   if pending is not None:pending['callbacks']+=1
   if 'entered' in q:
    entered=D(q['entered']);assert entered<=wall
    mach=int(q['mach'])*conf['machNumer']/conf['machDenom']/1e9
    machDelta=max(machDelta,abs(mach-entered));latency=max(latency,wall-entered)
   direct=conf['mode']==0 or (n.startswith('renderer') and conf['mode']==1)
   if direct:
    stats['directSamples']+=1;assert (t/math.ulp(wall)).is_integer();stats['hostBinary64Lattice']+=1
    if key not in brackets:brackets[key]=[D(event['wall']),wall]
    brackets[key][1]=min(brackets[key][1],wall-t)
    if display is not None:groups.setdefault((q['scene'],key,display['seq']),set()).add(q['t'])
  elif k=='sceneEnd':assert not q['active'] and not q['key'] and pending is None
 assert all(v==1 for v in completion.values())
 stats['multipleElapsedPerDisplayContextIntervals']=sum(len(v)>1 for v in groups.values())
 stats['maxDistinctElapsedPerDisplayContextInterval']=max(map(len,groups.values()),default=0)
 stats['incompatibleEventAnchorBrackets']=sum(lo>hi for lo,hi in brackets.values())
 return dict(stats,mergeModes=dict(mergeModes),candidateAnchorWidthMin=W(min((hi-lo for lo,hi in brackets.values()),default=0.)),candidateAnchorWidthMax=W(max((hi-lo for lo,hi in brackets.values()),default=0.)),maxCallbackEntryToLog=W(latency),maxMachToCAEntryDifference=W(machDelta),stateCopyCounterexamples=stateCopies,renderFrames=frames)
def main():
 fixture=[];stats={}
 for n in ('nested-a','nested-held-a'):stats[n]=nested(n,fixture)
 stats['realNested']=real(fixture)
 for n in ('mounted-a','mounted-b','transactions-a','transactions-b','held-transactions-a','held-transactions-b'):stats[n]=tx(n,fixture)
 stats['historical']=historical(fixture)
 for n in ('clock-a','clock-b','renderer-a','renderer-b'):stats[n]=clock(n)
 text=''.join('\t'.join(r)+'\n' for r in fixture).encode()
 p=E/'receipt.json';record='--record' in sys.argv
 raw={}
 for path in sorted(E.glob('*.jsonl.gz')):
  with gzip.open(path,'rb') as f:
   h=hashlib.sha256();lines=0
   for line in f:h.update(line);lines+=1
  raw[path.name]=dict(archiveSHA256=sha(path.read_bytes()),rawSHA256=h.hexdigest(),lines=lines)
 repeats={}
 for n in ('nested','nested-held','real-nested'):
  name=n+'-a.jsonl.gz';digest=raw[name]['rawSHA256']
  if record:
   assert sha((ROOT.parent/(n+'-a.jsonl')).read_bytes())==sha((ROOT.parent/(n+'-b.jsonl')).read_bytes())==digest
  repeats[n]=[digest,digest]
 receipt=dict(target='25F80 / Apple M2 / G14G',sourceSHA256={p.name:sha(p.read_bytes()) for p in sorted(Path(__file__).parent.glob('*.swift'))},archives=raw,identicalIndependentRepeats=repeats,fixtureSHA256=sha(text),stats=stats,scope='Explicit shared repeat state and resolved child time; actual marked owned-view transaction visit and write/drain scheduling protocol; observed native elapsed, context witness identity, logical/terminal, public display-link and offscreen renderer timing only. No automatic private physical clock, allocation identity, arbitrary scheduler or final display claim.')
 if record:
  p.write_text(json.dumps(receipt,separators=(',',':'))+'\n');(E/'replay.tsv').write_bytes(text)
 else:assert json.loads(p.read_text())==receipt;assert (E/'replay.tsv').read_bytes()==text
 for k,v in stats.items():print(k,{a:b for a,b in v.items() if a not in ('renderFrames','stateCopyCounterexamples')})
 print('fixture lines',len(fixture))
if __name__=='__main__':main()

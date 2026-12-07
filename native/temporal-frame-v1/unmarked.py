"""Independent public scoped mutation replay; registration/flag/depth
controls, not proof of private transaction equality or callback scheduling."""
import json,gzip,collections,hashlib,sys,importlib.util
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];E=ROOT/'evidence/qualification/native-temporal-frame-v1'
spec=importlib.util.spec_from_file_location('prior',ROOT/'native/time-scheduling-v1/replay.py');prior=importlib.util.module_from_spec(spec);spec.loader.exec_module(prior)
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def desc(q):return tuple(q[k] for k in ('event','payload','outer','inner','animation','disabled'))
def replay(n,fixture):
 stats=collections.Counter();events={};completions=collections.Counter();scopes=[];last=-1;wall=-1.;allroots=[]
 for q in map(json.loads,gzip.open(E/f'unmarked-{n}.jsonl.gz','rt')):
  assert q['seq']==last+1 and prior.D(q['wall'])>=wall;last=q['seq'];wall=prior.D(q['wall']);k=q['kind']
  if k=='configuration':
   assert not q['active'] and not q['key'];conf=q;prev=None;pending=None;expected=[];roots=[];group=[];mutations={};stats['scenes']+=1;stats['markedScenes']+=conf['marked']
   fixture.append(['Q',str(q['policy']),str(int(q['nilOuter'])),str(int(q['nilInner']))])
   expected.append(dict(event=0,payload=0,outer=0,inner=0,animation=0,disabled=False))
  elif k=='eventBegin':
   assert q['event'] not in events;events[q['event']]=q;scopes.append(q['event']);stats['scopes']+=1
   stats['registeredLogical']+=bool(q['registration']&1);stats['registeredRemoved']+=bool(q['registration']&2)
  elif k=='eventEnd':assert scopes.pop()==q['event']
  elif k=='mutation':
   assert scopes[-1]==q['event'];e=events[q['event']];mutations[q['payload']]=q;stats['mutations']+=1
   x=dict(q,event=q['event'] if conf['marked'] else 0,animation=e['animation'],disabled=e['disabled'])
   # Within this controlled protocol, registration distinguishes equal
   # animation/flags, and entering/leaving a nested explicit scope splits
   # otherwise equivalent inputs. Same-scope writes still coalesce.
   key=('id',q['event']) if conf['marked'] or e['registration'] else ('unmarked',len(scopes),e['animation'],e['disabled'])
   if pending:
    if pending[0]==key:stats['coalesced']+=1
    else:expected.append(pending[1]);stats['separated']+=1
   pending=(key,x)
  elif k=='drainBegin':
   if pending:
    expected.extend([pending[1],dict(pending[1],event=0,animation=0,disabled=False)]);pending=None;stats['defaultReplays']+=1
   else:stats['emptyDrains']+=1
  elif k=='traversal':
   assert q['stage']==prior.STAGES[len(group)];group.append(q)
   if q['stage']!='leaf':continue
   root=group[0];roots.append(root)
   assert all(all(v[k]==root[k] for k in ('event','payload','outer','inner')) for v in group)
   if root['payload']:assert mutations[root['payload']]['seq']<root['seq']
   want=prior.expected_visit(root,prev,conf);assert want==[(r['animation'],r['disabled']) for r in group],(n,conf['scene'],root)
   fixture.append(['V',','.join(map(str,[root['event'],root['outer'],root['inner'],root['animation'],int(root['disabled'])])),','.join(str(a)+':'+str(int(b)) for a,b in want)])
   prev=(root['outer'],root['inner']);group=[];stats['visits']+=1;stats['checkpoints']+=5
  elif k=='completion':
   e=events[q['event']];assert e['seq']<q['seq'];assert e['registration']&(1 if q['criteria']=='logical' else 2)
   completions[q['event'],q['criteria']]+=1;stats['callbacks']+=1
  elif k=='sceneEnd':
   assert not q['active'] and not q['key'] and not scopes and not group and pending is None
   assert [desc(r) for r in roots]==[desc(r) for r in expected],(n,conf['scene'],[desc(r) for r in roots],[desc(r) for r in expected])
   allroots.append([desc(r) for r in roots]);stats['unmarkedVisits']+=len(roots) if not conf['marked'] else 0
 assert all(x==1 for x in completions.values())
 stats['unobservedRegistrations']=stats['registeredLogical']+stats['registeredRemoved']-stats['callbacks']
 return dict(stats),allroots
def main():
 fixture=[];a,ar=replay('a',fixture);b,br=replay('b',fixture);assert ar==br
 text=''.join('\t'.join(r)+'\n' for r in fixture).encode()
 r=dict(runs={'a':a,'b':b},identicalRootOrder=True,sourceSHA256=digest(Path(__file__).with_name('Unmarked.swift')),archives={n:digest(E/f'unmarked-{n}.jsonl.gz') for n in 'ab'},fixtureSHA256=hashlib.sha256(text).hexdigest(),scope='Controlled public same-owned-view marked and unmarked mutation scopes, registration/flag/depth-sensitive coalescing, exact actual traversal checkpoints; callback delivery observed only. No inferred private equality, arbitrary scheduler or physical time.')
 if '--record' in sys.argv:
  (E/'unmarked.tsv').write_bytes(text);(E/'unmarked-receipt.json').write_text(json.dumps(r,indent=2)+'\n')
 else:assert (E/'unmarked.tsv').read_bytes()==text and json.loads((E/'unmarked-receipt.json').read_text())==r
 print(json.dumps(r))
if __name__=='__main__':main()

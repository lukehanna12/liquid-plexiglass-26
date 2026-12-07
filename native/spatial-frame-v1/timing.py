"""Discriminate first-frame repeatability, explicit render timestamps,
runloop delays and source-generation interventions on owned public scenes."""
import collections,gzip,hashlib,json,struct,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];E=ROOT/'evidence/qualification/native-spatial-timing-v1'
P=ROOT/'evidence/qualification/native-compositor-lineage-v1'
def sha(b):return hashlib.sha256(b).hexdigest()
def load(p):return json.loads(p.read_text())
def cases():
 out=[]
 # Fixed identical logical scenes across clock mode and wait; two independent
 # single-glass controls, one overlapping/nested control and one identity.
 for j,(style,group,geometry) in enumerate([(0,3,0),(1,3,1),(0,2,0),(2,3,0)]):
  for clock in ('fixed','step','wall'):
   for wait in (.0,.04):
    out.append(dict(name=f'scene{j}-{clock}-wait{int(wait*1000)}',seed=5,style=style,order=0,grouping=group,alpha=.375,occlusion=0,geometry=geometry,density=1,clock=clock,wait=wait,warmup=.22,mutate=False))
 # Distinct source-only intervention, same glass state. Use independent warm
 # host control, and record actual execution identity without guessing reuse.
 for j,(style,group,geometry) in enumerate([(0,3,0),(1,3,1),(0,2,0),(2,3,0)]):
  out.append(dict(name=f'mutation{j}',seed=13,style=style,order=0,grouping=group,alpha=.375,occlusion=0,geometry=geometry,density=1,clock='step',wait=.04,warmup=.4,mutate=True))
 return out
def old():
 out=[]
 for p in sorted(P.glob('*-descriptors.json.gz')):
  d=json.loads(gzip.decompress(p.read_bytes()));n=p.name.removesuffix('-descriptors.json.gz')
  idx=load(P/(n+'-texture-index.json'));raw=gzip.decompress((P/(n+'-texture-words.bin.gz')).read_bytes())
  def get(h):o,l=idx[h];return memoryview(raw)[o:o+l].cast('H')
  def diff(a,b):return sum(x!=y for x,y in zip(get(a),get(b),strict=True))
  out.append(dict(case=n,modeDiffs={m:[diff(d['base']['frames'][i],d[m]['frames'][i]) for i in range(3)] for m in ('trace','snap','repeat')},snapRepeat=[diff(d['snap']['frames'][i],d['repeat']['frames'][i]) for i in range(3)]))
 return out
def lineages(events):
 counts=collections.Counter();frames={};writers={};enc={};frame=-1;cmd={}
 for e in events:
  k=e['event'];eid=e.get('enc')
  if k=='frame':frame=e['index'];frames.setdefault(frame,collections.Counter())
  elif k=='command':cmd[e['cb']]=[False,False]
  elif k=='commit':cmd[e['cb']][0]=True
  elif k=='status':assert e['status']==4;cmd[e['cb']][1]=True
  elif k in ('render','compute','blit'):
   enc[eid]={'frame':frame,'pipe':'','bind':{},'dest':None,'writes':set()}
   if k=='render':
    for a in e['attachments']:
     if a['slot']==0 and a['texture']['storage']!=3:enc[eid]['dest']=a['texture']['id']
  elif k=='pipeline':enc[eid]['pipe']=e['label']
  elif k=='texture':enc[eid]['bind'][e['stage'],e['index']]=e['texture']['id']
  elif k in ('draw','indexed','dispatch'):
   s=enc[eid];assert s['frame']==frame
   if 'Tghz' in s['pipe']:
    t=s['bind'].get(('fragment',3))
    prev=writers.get(t)
    rel='same' if prev and prev[0]==frame else 'prior' if prev else 'unknown'
    counts['glass-'+rel]+=1;frames[frame]['glass-'+rel]+=1
   if k=='dispatch' and 'variable_blur' in s['pipe']:
    t=s['bind'].get(('compute',1))
    if t is not None:s['writes'].add(t)
   if k in ('draw','indexed') and s['dest']:s['writes'].add(s['dest'])
  elif k=='copy':
   enc[eid]['writes'].add(e['destination']['id'])
  elif k=='end':
   for t in enc[eid]['writes']:writers[t]=(frame,eid,e['seq'])
 assert all(c==[True,True] for c in cmd.values())
 return dict(counts),{str(k):dict(v) for k,v in frames.items()}
def run():
 cs=cases()
 if '--build' in sys.argv:
  (E/'cases.json').write_text(json.dumps(cs,indent=2)+'\n');return
 assert cs==load(E/'cases.json')
 modes=('base-a','base-b','trace-a','trace-b')
 if '--record' in sys.argv:
  root=ROOT.parent
  for c in cs:
   a={}
   for m in modes:
    p=root/('timing-'+m)/c['name'];states=[load(p/f'state-{i}.json') for i in range(5)]
    data=[(p/f'frame-{i}.bin').read_bytes() for i in range(5)]
    assert all(len(b)==160*112*8 for b in data)
    assert (p/'final.bin').read_bytes()==data[-1]
    a[m]={'states':states,'window':load(p/'window.json'),'times':load(p/'times.json'),'frames':[b.hex() for b in data],'events':load(p/'events.json') if m.startswith('trace') else []}
   (E/(c['name']+'.json.gz')).write_bytes(gzip.compress(json.dumps(a,separators=(',',':')).encode(),mtime=0))
 rows=[];counts=collections.Counter()
 for c in cs:
  p=E/(c['name']+'.json.gz');a=json.loads(gzip.decompress(p.read_bytes()));words={}
  row=dict(case=c['name'],archiveSHA256=sha(p.read_bytes()),runs={})
  for m in modes:
   v=a[m]
   for s in [v['window'],*v['states']]:assert not s['appActive'] and not s['key'] and not s['main'] and s['visible']
   times=v['times'];assert len(times)==5
   if c['clock']=='fixed':assert times==[0]*5
   elif c['clock']=='step':assert all(abs(t-i/60)<1e-7 for i,t in enumerate(times))
   w=[memoryview(bytes.fromhex(b)).cast('H') for b in v['frames']];words[m]=w
   diffs=[sum(x!=y for x,y in zip(w[i],w[i-1],strict=True)) for i in range(1,5)]
   joins,byframe=lineages(v['events']) if v['events'] else ({},{})
   counts.update(joins)
   row['runs'][m]={'frameSHA256':[sha(vv) for vv in w],'adjacentDiffWords':diffs,'lineage':joins,'lineageByFrame':byframe,'times':times}
  row['modeDiffs']={m:[sum(x!=y for x,y in zip(words['base-a'][i],words[m][i],strict=True)) for i in range(5)] for m in modes[1:]}
  row['traceRepeatDiffs']=[sum(x!=y for x,y in zip(words['trace-a'][i],words['trace-b'][i],strict=True)) for i in range(5)]
  rows.append(row)
 prior=old()
 receipt=dict(cases=len(cs),runs=4*len(cs),frames=20*len(cs),priorModeComparison=prior,newScenes=rows,observedLogicalGenerationJoins=dict(counts),scope='Public owned offscreen timing and source-mutation controls; logical texture object identity from serial descriptor trace, not native allocation/generation identity. No external window pixels or uniform contents.')
 p=E/'receipt.json'
 if '--record' in sys.argv:p.write_text(json.dumps(receipt,separators=(',',':'))+'\n')
 else:assert load(p)==receipt
 print('cases',len(cs),'counts',counts)
 for r in rows:print(r['case'],r['modeDiffs'],r['runs']['base-a']['adjacentDiffWords'],r['runs']['trace-a']['lineageByFrame'])
if __name__=='__main__':run()

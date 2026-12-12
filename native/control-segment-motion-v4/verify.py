"""Owned public-layer programmatic selection observations; no private clock or framebuffer claim."""
import collections, gzip, hashlib, json, pathlib, sys
ROOT=pathlib.Path(__file__).resolve().parents[2]
Q=ROOT/'evidence/qualification/control-segment-motion-v4'
runs=json.loads(gzip.decompress((Q/'runs.json.gz').read_bytes()))
assert len(runs)==10
metrics=collections.Counter();first_commits=[];fixtures=[]
STAGES=[('baseline',0,1),('plain-3',3,37),('linear-1',1,37),('spring-0',0,43),('interrupt-2',2,4),('interrupt-3',3,43),('plain-0',0,37)]
DIM={16:(4,3,10),20:(5,4,12),24:(6,5,14),28:(14,5,18)}
def rect(m):return [*m['position'],*m['bounds'][2:]]
def graph(r):return {l['path']:l for l in r['graph']}
def divider_layers(g):
 return [l for l in g.values() if l['class']=='CALayer' and l['path'].count('/')==2 and l['model']['bounds'][2]==1]
for name,rows in runs.items():
 h,*samples,done=rows
 assert h['kind']=='header' and h['device']=='Apple M2' and h['os']=='Version 26.5.1 (Build 25F80)' and h['scale']==2
 assert done=={'kind':'done','samples':202} and len(samples)==202
 w,height=h['frame'][2:];radius,dy,dh=DIM[height]
 forced='resolvedDirection' in h
 rtl=bool(h.get('resolvedDirection',0))
 if forced:
  assert h['initialDirection']==0 and rtl==h['rtl']
  metrics['directionHoldouts']+=1
 else:metrics['motionRuns']+=1
 # Resolved widths are obtained only from each selection's final endpoint.
 # Reuse those four explicit widths as inputs, not inferred text advances.
 final={}
 for label,i,_ in STAGES:
  last=[r for r in samples if r['stage']==label][-1]
  assert last['nativeSelection']==i
  rr=rect(graph(last)['0/0/2']['model'])
  if i in final:assert final[i]==rr
  final[i]=rr
 widths=[final[i][2] for i in range(4)]
 assert all(v*2==int(v*2) for v in widths)
 offset=0;projected=[]
 for v in widths:
  projected.append([w-offset-v if rtl else offset,0,v,height]);offset+=v+1
 items=[final[i] for i in range(4)]
 exact=sum(widths)+3==w
 if exact:
  assert items==projected
  metrics['exactWidthRuns']+=1
 else:
  # Independently snapped selection bounds need not partition the mounted
  # frame with 1pt gaps. Both regular 340pt runs witness a 0.5pt residual.
  assert not forced and height==24 and w==340 and sum(widths)+3==340.5
  assert items[:3]==projected[:3] and items[3][0]==projected[3][0]-0.5
  metrics['halfPointResidualRuns']+=1
 # Keep raw stage, native committed index, graph fields and timing distinct.
 before=0;cursor=0;ids=None
 for label,target,n in STAGES:
  stage=samples[cursor:cursor+n];cursor+=n
  assert len(stage)==n and all(r['stage']==label and r['selection']==target for r in stage)
  states=[r['nativeSelection'] for r in stage]
  if label=='baseline':assert states==[0]
  else:
   assert states[0]==before and states[-1]==target
   first=states.index(target)
   assert first>0 and states==[before]*first+[target]*(n-first)
   first_commits.append(stage[first]['elapsed'])
   metrics['programmaticChanges']+=1
  for r in stage:
   assert r['active'] and r['key'] and r['kind']=='sample'
   if forced:assert r['resolvedDirection']==h['resolvedDirection']
   g=graph(r);assert len(g)==len(r['graph'])
   paths=['0/0/2','0/0/2/0','0/0/2/0/0']+[f'0/0/2/0/0/{j}' for j in range(4)]
   cur=[g[p]['id'] for p in paths]
   if ids is None:ids=cur
   assert cur==ids
   assert all(l['model']==l['presentation'] and not l['animations'] for l in g.values())
   i=r['nativeSelection'];rr=items[i]
   assert rect(g[paths[0]]['model'])==rr
   for p in paths[1:]:
    m=g[p]['model'];assert rect(m)==[0,0,rr[2],height]
   z=0.25 if h['disabled'] else 1
   for p in paths[3:]:
    m=g[p]['model'];assert m['opacity']==z and m['radius']==radius
    metrics['selectionConstituentChecks']+=1
   for p in ['0/0/0','0/0/1']:
    m=g[p]['model'];assert rect(m)==[0,0,w,height] and m['radius']==radius and m['opacity']==1
    metrics['baseConstituentChecks']+=1
   expected=[]
   for j in range(1,4):
    left,right=(4-j,3-j) if rtl else (j-1,j)
    if i not in (left,right):expected.append([items[right][0]-1,dy,1,dh])
   ds=divider_layers(g)
   got=sorted(rect(l['model']) for l in ds)
   assert got==sorted(expected),(name,label,i,got,expected)
   assert all(l['model']['radius']==0.5 and l['model']['opacity']==1 for l in ds)
   metrics['dividerChecks']+=len(ds)
   metrics['modelPresentationLayerPairs']+=len(g)
   metrics['sampledCommitMismatches']+=r['selection']!=i
   metrics['samples']+=1
  before=target
 assert cursor==len(samples)
 for i,rr in enumerate(items):
  expected=[]
  for j in range(1,4):
   left,right=(4-j,3-j) if rtl else (j-1,j)
   if i not in (left,right):expected.append([items[right][0]-1,dy,1,dh])
  fixtures.append(dict(run=name,kind=h['control'],rtl=rtl,dark=h['dark'],enabled=not h['disabled'],rect=[0,0,w,height],widths=widths,qualifiedWidths=exact,items=items,selected=i,selection=rr,radius=radius,dividers=sorted(expected)))
assert metrics['samples']==2020 and metrics['programmaticChanges']==60
assert metrics['sampledCommitMismatches']==60 and len(fixtures)==40
assert metrics['selectionConstituentChecks']==8080 and metrics['exactWidthRuns']==8 and metrics['halfPointResidualRuns']==2
data=json.dumps(fixtures,separators=(',',':'),sort_keys=True)+'\n'
tsv=''.join('\t'.join(map(str,[x['kind'],int(x['rtl']),int(x['dark']),int(x['enabled']),int(x['qualifiedWidths']),x['selected'],*x['rect'],*x['widths'],*x['selection'],x['radius'],len(x['dividers']),*(v for r in x['dividers'] for v in r)]))+'\n' for x in fixtures)
if '--write-fixtures' in sys.argv:
 (Q/'layout.json').write_text(data);(Q/'layout.tsv').write_text(tsv)
else:
 assert (Q/'layout.json').read_text()==data and (Q/'layout.tsv').read_text()==tsv
 manifest=json.loads((Q/'manifest.json').read_text())
 for p,h in manifest['files'].items():
  archived="benchmarks/baselines/turnkey-fidelity-successor/native-control-segment-motion-v4-verify.py.prior" if p=="native/control-segment-motion-v4/verify.py" else p
  assert hashlib.sha256((ROOT/archived).read_bytes()).hexdigest()==h,p
 gpu=json.loads((Q/'physical-gpu.json').read_text())
 assert gpu['native'] and gpu['adapter']=={'vendor':'apple','architecture':'metal-3','isFallbackAdapter':False}
 assert gpu['frames']==32 and gpu['channels']==1536 and gpu['maxAbsoluteError']<2e-7
 for p,h in gpu['sourceSHA256'].items():
  archived='benchmarks/baselines/control-segment-motion-successor/web-native-controls.mjs.reviewed' if p=='web/native-controls.mjs' else p
  if p=="web/control-gpu.mjs": archived="benchmarks/baselines/turnkey-fidelity-successor/web-control-gpu.mjs.prior"
  if p=="web/air-optics.mjs": archived="benchmarks/baselines/control-lift-portal-v1-successor/web-air-optics.mjs.prior"
  assert hashlib.sha256((ROOT/archived).read_bytes()).hexdigest()==h,p
print(json.dumps({**metrics,'fixtures':len(fixtures),'firstObservedCommitMinSeconds':min(first_commits),'firstObservedCommitMaxSeconds':max(first_commits),'scope':'Native sampled model/presentation programmatic endpoints, explicit mounted widths and resolved physical direction; no continuous timing or framebuffer claim'},sort_keys=True))

import collections,gzip,hashlib,json,struct,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
E=ROOT/'evidence/qualification/native-compositor-lineage-v1'
CASES=json.loads((E/'cases.json').read_text())
def sha(b):return hashlib.sha256(b).hexdigest()
def load(p):return json.loads(p.read_text())
def checked_state(a):
 assert not a['appActive'] and not a['key'] and not a['main'] and a['visible']
def encode(c,mode):
 p=ROOT.parent/('descriptor-'+mode)/c['name']
 a=dict(window=load(p/'window.json'),graph=load(p/'graph.json'),states=[load(p/f'state-{i}.json') for i in range(3)],frames=[sha((p/f'frame-{i}.bin').read_bytes()) for i in range(3)],final=sha((p/'final.bin').read_bytes()))
 if mode!='base':
  a['events']=load(p/'events.json')
  assert all(e['event']!='operands' for e in a['events'])
  a['snapshots']={e['file']:sha((p/e['file']).read_bytes()) for e in a['events'] if e['event']=='snapshot'}
 return a
def analyze(c,a):
 checked_state(a['window'])
 for s in a['states']:checked_state(s)
 assert a['frames'][-1]==a['final']
 if 'events' not in a:return {},[]
 es=a['events'];assert [e['seq'] for e in es]==list(range(len(es)))
 assert len(set(e['thread'] for e in es))==1
 assert es[0]['event']=='target' and es[0]['texture']['id']==1
 assert es[0]['texture']['format']==115
 cnt=collections.Counter();cmd={};enc={};last={};final={};joins=[];frame=-1
 for e in es:
  k=e['event'];eid=e.get('enc')
  if k=='frame':frame=e['index']
  elif k=='command':cmd[e['cb']]=[False,False]
  elif k=='commit':cmd[e['cb']][0]=True
  elif k=='status':assert e['status']==4;cmd[e['cb']][1]=True
  elif k in ('render','compute','blit'):
   assert e['cb'] in cmd
   enc[eid]=dict(frame=frame,pipe='',program=None,bind={},sampler={})
   cnt[k]+=1
   for at in e.get('attachments',[]):
    cnt['format-'+str(at['texture']['format'])]+=1
    if at['texture']['storage']==3:cnt['memoryless']+=1
    if at['slot']==0:enc[eid]['target']=at['texture']['id']
  elif k=='pipeline':
   enc[eid]['pipe']=e['label'];enc[eid]['program']=e['program']
  elif k=='texture':enc[eid]['bind'][e['stage'],e['index']]=e['texture']['id']
  elif k=='sampler':
   enc[eid]['sampler'][e['stage'],e['index']]=e.get('descriptor')
   cnt['sampler-bindings']+=1;cnt['sampler-descriptors']+=e.get('descriptor') is not None
  elif k in ('viewport','scissor'):
   enc[eid][k]=e['rect'];cnt[k]+=1
  elif k in ('draw','indexed','dispatch'):
   s=enc[eid];assert s['frame']==frame
   lab=s['pipe'];cnt[k]+=1;kind=slot=None
   if 'variable_blur_copy_base_mip_compute' in lab:kind,slot='capture-to-mip',('compute',0)
   elif 'Tghz' in lab:kind,slot='mip-to-glass',('fragment',3)
   elif 'Tcim' in lab and 'ABsov' in lab:kind,slot='offscreen-to-target',('fragment',3)
   elif 'Tcim' in lab and 'ABdin' in lab:kind,slot='mask-to-offscreen',('fragment',3)
   elif s.get('target') not in (None,1) and s['bind'].get(('fragment',3))==1:kind,slot='target-to-offscreen',('fragment',3)
   if kind:
    t=s['bind'].get(slot,0);cnt[kind]+=1
    if t in last:
     p=last[t];assert p['seq']<e['seq'];rel='same-frame' if p['frame']==frame else 'prior-frame'
     cnt[kind+'-'+rel]+=1
     joins.append([kind,rel,frame,t,p['enc'],eid,p['seq'],e['seq']])
    else:cnt[kind+'-unresolved']+=1
   if s['program'] and ('Tghz' in lab or 'Tcim' in lab or 'ABdin' in lab):
    p=s['program']['color'][0]
    if 'ABsov' in lab:
     assert (p['srcRGB'],p['dstRGB'],p['srcAlpha'],p['dstAlpha'],p['rgbOperation'],p['alphaOperation'])==(1,5,1,5,0,0);cnt['over-descriptor']+=1
    if 'ABdin' in lab:
     assert (p['srcRGB'],p['dstRGB'],p['srcAlpha'],p['dstAlpha'],p['rgbOperation'],p['alphaOperation'])==(0,4,0,4,0,0);cnt['in-descriptor']+=1
   if kind=='mip-to-glass':
    cnt['glass-sampler-described']+=s['sampler'].get(('fragment',0)) is not None
  elif k=='end':enc[eid]['end']=e['seq']
  elif k=='snapshot':
   assert enc[eid]['end']<e['seq']
   assert e['texture']['format']==115
   assert len(a['snapshots'][e['file']])==64
   cnt['snapshot-words']+=e['width']*e['height']*4
   if e['level']==0:
    t=e['texture']['id'];last[t]=dict(frame=frame,enc=eid,seq=e['seq'])
    if t==1:final[frame]=e['file']
 assert all(v==[True,True] for v in cmd.values())
 if a['snapshots']:
  assert max(final)==2
  for f,n in final.items():
   assert a['snapshots'][n]==a['frames'][f]
   cnt['presentation-joins']+=1;cnt['presentation-words']+=160*112*c['density']**2*4
  if c['style']==2:assert cnt['mip-to-glass']==cnt['capture-to-mip']==0
  else:assert cnt['capture-to-mip-same-frame']>0 and cnt['mip-to-glass-same-frame']>0 and cnt['offscreen-to-target-same-frame']>0
 return dict(cnt),joins
def run():
 total=collections.Counter();rows=[]
 for c in CASES:
  p=E/(c['name']+'-descriptors.json.gz')
  if '--record' in sys.argv:
   data={m:encode(c,m) for m in ('base','trace','snap','repeat')}
   p.write_bytes(gzip.compress(json.dumps(data,sort_keys=True,separators=(',',':')).encode(),mtime=0))
  data=json.loads(gzip.decompress(p.read_bytes()))
  row={'case':c['name'],'sha256':sha(p.read_bytes()),'sameFinalAcrossModes':len({a['final'] for a in data.values()})==1,'runs':{}}
  for m,a in data.items():
   stats,joins=analyze(c,a)
   row['runs'][m]={'counts':stats,'joins':joins,'final':a['final']}
   if m in ('snap','repeat'):total.update(stats)
  rows.append(row)
 receipt={'target':'25F80 / Apple M2 / G14G','cases':len(CASES),'runs':4*len(CASES),'snapshotRuns':2*len(CASES),'counts':dict(total),'sameFinalAcrossModes':sum(r['sameFinalAcrossModes'] for r in rows),'scenes':rows,'scope':'Owned CARenderer, public descriptor events and SHA256 of owned stored attachment readbacks; frame-local logical resource identity, no uniform bytes, no active-display or per-draw tile readback. Independent scene outputs need not be identical.'}
 p=E/'descriptor-receipt.json'
 if '--record' in sys.argv:p.write_text(json.dumps(receipt,separators=(',',':'))+'\n')
 else:assert load(p)==receipt
 print({k:v for k,v in receipt.items() if k!='scenes'})
if __name__=='__main__':run()

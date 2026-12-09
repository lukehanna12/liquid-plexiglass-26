import collections,hashlib,json,struct,sys
from pathlib import Path
root=Path(__file__).resolve().parents[1]
import importlib.util
spec=importlib.util.spec_from_file_location('boundary_verify',root/'repo/native/output-boundary-v1/verify.py')
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
encode,FORMATS=m.encode,m.FORMATS
def sha(b):return hashlib.sha256(b).hexdigest()
def rows(p):return list(struct.iter_unpack('<4e',p.read_bytes()))
def get(p):return json.loads(p.read_text())
def near(a,b):return sum(x!=y for x,y in zip(a,b))
cases=get(root/'mounted/cases.json')
out=[]
for c in cases:
 name=c['name']; pair=[]
 for run in ['run1','run2']:
  p=root/'mounted'/run/name
  raw=(p/'final.bin').read_bytes()
  samples=rows(p/'final.bin')
  state=get(p/'window.json');assert state['visible'] and not state['key'] and not state['main'] and not state['appActive']
  e=get(p/'events.json')
  assert [x['seq'] for x in e]==list(range(len(e))) and len({x['thread'] for x in e})==1
  assert e[0]['event']=='target' and e[0]['texture']['id']==1
  assert all(x['status']==4 for x in e if x['event']=='status')
  frame=-1;enc={};last={};counts=collections.Counter();formats=collections.Counter();final={};joins=[]
  for x in e:
   kind=x['event'];eid=x.get('enc')
   if kind=='frame':frame=x['index']
   elif kind in ('render','compute','blit'):
    enc[eid]={'frame':frame,'label':'','bind':{},'target':0}
    for at in x.get('attachments',[]):
     formats[str(at['texture']['format'])]+=1
     if at['slot']==0:enc[eid]['target']=at['texture']['id']
   elif kind=='pipeline':enc[eid]['label']=x['label']
   elif kind=='texture':
    enc[eid]['bind'][(x['stage'],x['index'])]=x['texture']['id'];formats['bound-'+str(x['texture']['format'])]+=1
   elif kind in ('draw','indexed','dispatch'):
    s=enc[eid];l=s['label'];slot=None;typ=None
    if 'variable_blur_copy_base_mip_compute' in l:typ='capture-to-mip';slot=('compute',0)
    elif 'Tghz' in l:typ='mip-to-glass';slot=('fragment',3)
    elif 'Tcim' in l and 'ABsov' in l:typ='offscreen-to-target';slot=('fragment',3)
    if typ:
     t=s['bind'].get(slot,0);counts[typ]+=1
     if t in last:
      f,q=last[t];rel='same' if f==frame else 'prior'
      counts[typ+'-'+rel]+=1;joins.append([typ,rel,t,q,x['seq']])
   elif kind=='snapshot':
    if x['level']==0:
     t=x['texture']['id'];last[t]=(frame,x['seq'])
     if t==1:final[frame]=x['file']
  assert final.get(2) and (p/final[2]).read_bytes()==raw
  errors={}
  for fmt in FORMATS:
   predicted=b''.join(encode(v,fmt) for v in samples)
   actual=(p/'encoded'/(fmt+'.bin')).read_bytes()
   errors[fmt]=near(predicted,actual)
  assert not any(errors.values()),(name,errors)
  # 4 stripe centers at y=8, outside both glass shapes
  stripe=[samples[8*160+x] for x in [20,60,100,140]]
  pair.append(dict(sha=sha(raw),counts=dict(counts),formats=dict(formats),stripe=stripe,joins=joins,states=state,resolved=get(p/'public-resolved.json'),outputWords=len(samples)*4*len(FORMATS),outputErrors=errors,frameWords=len(samples)*4))
 a,b=pair
 out.append(dict(name=name,case=c,repeat=a['sha']==b['sha'],pixelResiduals=near(rows(root/'mounted/run1'/name/'final.bin'),rows(root/'mounted/run2'/name/'final.bin')),runs=pair))
print(json.dumps([dict(name=x['name'],repeat=x['repeat'],pixelResiduals=x['pixelResiduals'],stripe=x['runs'][0]['stripe'],counts=x['runs'][0]['counts'],formats=x['runs'][0]['formats']) for x in out],indent=0))
(root/'mounted/summary.json').write_text(json.dumps(out,sort_keys=True,indent=2))

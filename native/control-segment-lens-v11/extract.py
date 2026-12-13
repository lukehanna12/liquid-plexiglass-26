import json,base64,struct,pathlib,sys
out=pathlib.Path('.');cases=[]
for scope,root,encs in [('original',pathlib.Path('../optical-v7/trace/held'),[45,55,79,94]),('holdout',pathlib.Path('../optical-v10/holdout-trace/held'),[46,56,80,96])]:
 a=json.loads((root/'events.json').read_text())
 for enc in encs:
  r=next(x for x in a if x['event']=='render' and x.get('enc')==enc);t=r['attachments'][0]['texture'];w,h=t['width'],t['height']
  z=next(x for x in a if x['event']=='geometry-binding' and x.get('enc')==enc and x['fragment']=='displacement_map_lph');b=z['ranges']['bounded-shared-ranges']
  c=dict(scope=scope,enc=enc,name=f'{scope}-{enc}',width=w,height=h,viewport=next(x['rect'] for x in a if x.get('enc')==enc and x['event']=='viewport'),scissor=next(x['rect'] for x in reversed(a) if x['seq']<z['seq'] and x.get('enc')==enc and x['event']=='scissor'),blend=r['attachments'][0]['load']==1)
  for i,key in [(3,'source'),(4,'field')]:
   s=next(x['texture'] for x in a if x['event']=='texture' and x.get('enc')==enc and x['index']==i)
   ss=next(x for x in reversed(a) if x['event']=='snapshot' and x['seq']<r['seq'] and x['texture']['id']==s['id'])
   c[key]=dict(file=str(root/ss['file']),width=s['width'],height=s['height'])
  c['expected']=str(root/next(x['file'] for x in a if x['event']=='snapshot' and x.get('enc')==enc and x['texture']['id']==t['id']))
  if c['blend']:c['destination']=str(root/next(x['file'] for x in reversed(a) if x['event']=='snapshot' and x['seq']<r['seq'] and x['texture']['id']==t['id']))
  for key,n in [('vertex/1',z['vertexCount']*48),('vertex/2',64),('vertex/3',32),('fragment/1',32),('fragment/6',2)]:c[key]=base64.b64encode(base64.b64decode(b[key]['base64'])[:n]).decode()
  c['indices']=z['ranges']['indices']['base64']
  cases.append(c)
(out/'cases.json').write_text(json.dumps(cases,indent=2))

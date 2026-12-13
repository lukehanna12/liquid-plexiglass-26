import json,pathlib,sys,struct,base64,math,hashlib
d=pathlib.Path(sys.argv[1]);out=d/'optical-v17';a16=json.load(open('evidence/qualification/control-segment-lens-v16/receipt.json'))
cases=[]
for p in [d/'optical-v14'/x/'held' for x in ['trace','rtl-trace','wide-trace']]+sorted((d/'optical-v16').glob('middle-*/held')):
 scope=p.parent.name;rect=next(c['rect'] for c in a16 if c['scope']==scope)
 a=json.loads((p/'events.json').read_text());rows=[]
 for r in [x for x in a if x['event']=='render']:
  enc=r.get('enc');ds=[x for x in a if x['event']=='geometry-binding' and x.get('enc')==enc]
  if not ds or ds[0]['fragment']!='TimgA2Xhfcu_Isrc':continue
  t=r['attachments'][0]['texture'];tw,th=t['width'],t['height'];sc=next(x['rect'] for x in a if x.get('enc')==enc and x['event']=='scissor')
  assert r['attachments'][0]['clear']==[0,0,0,0]
  row=dict(scope=scope,encoder=enc,rect=rect,size=[tw,th],definedRect=sc,compression=t['compression'],draws=[])
  for z in ds:
   tex=next(x for x in reversed(a) if x['seq']<z['seq'] and x.get('enc')==enc and x['event']=='texture' and x['index']==3)['texture']
   ss=next(x for x in reversed(a) if x['seq']<z['seq'] and x['event']=='snapshot' and x['texture']['id']==tex['id'])
   w=z['ranges']['bounded-shared-ranges'];v=base64.b64decode(w['vertex/1']['base64']);m=struct.unpack_from('<16f',base64.b64decode(w['vertex/2']['base64']))
   pts=[struct.unpack_from('<6f',v,i*48) for i in range(4)]
   target=[tuple(round(q) for q in ((m[0]*x+m[12]+1)*tw/2,(1-m[5]*y-m[13])*th/2)) for x,y,_,_,u,v in pts]
   x0,y0=target[0];x1,y1=target[2];u,v=pts[0][4:];assert u==int(u) and v==int(v)
   assert target[1][0]==x1 and target[3][1]==y1
   pipe=next(e for e in reversed(a) if e['event']=='pipeline' and e.get('enc')==enc and e['seq']<z['seq'])
   color=pipe['program']['color'][0]
   operation='copy'
   if z['fragment']=='A2Xghfc':
    assert base64.b64decode(w['fragment/0']['base64']).hex()=='0000000000000000000000000101ff000000000000000000000000000000ff000001030001000100000000010000000000000000'
    operation='over'
   elif color['blend']:
    assert color['srcRGB']==color['srcAlpha']==1 and color['dstRGB']==color['dstAlpha']==5
    operation='over'
   else: assert z['fragment']=='TimgA2Xhfcu_Isrc'
   draw=dict(sourceSize=[tex['width'],tex['height']],sourceOrigin=[int(u),int(v)],targetRect=[x0,y0,x1-x0,y1-y0],operation=operation,source=str(p/ss['file']),worldRect=[int(pts[0][0]),int(pts[0][1]),x1-x0,y1-y0])
   row['draws'].append(draw)
  final=next(x for x in a if x['event']=='snapshot' and x.get('enc')==enc and x['texture']['id']==t['id'])
  row['expected']=str(p/final['file']);rows.append(row)
 assert len(rows)==6
 for row,stage in zip(rows,['backdrop','background','foreground']*2):
  row['stage']=stage
  row['rootSize']=row['draws'][0]['sourceSize']
  row['label']=None
  if len(row['draws'])==2:
   z=rows[2]['draws'][1]
   row['label']=dict(rect=z['worldRect'],size=z['sourceSize'],operation=row['draws'][1]['operation'])
  cases.append(row)
(out/'raw.json').write_text(json.dumps(cases,indent=2))
print(len(cases))

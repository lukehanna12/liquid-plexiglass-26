"""Owned popup geometry and public content-field evidence. No pixel fitting."""
import collections,gzip,hashlib,json,pathlib,sys
ROOT=pathlib.Path(__file__).resolve().parents[2]
Q=ROOT/'evidence/qualification/control-menu-v5'
runs=json.loads(gzip.decompress((Q/'runs.json.gz').read_bytes()))
assert len(runs)==12
C=collections.Counter();fixtures=[]
for name,a in runs.items():
 h=a[0];assert h['kind']=='header' and h['device']=='Apple M2' and h['os']=='Version 26.5.1 (Build 25F80)' and h['scale']==2
 assert a[-1]=={'kind':'done'}
 holdout=name.startswith('holdout-')
 assert len(a)==22
 for c in range(4):
  b=next(r for r in a if r['kind']=='case' and r['case']==c)
  samples=[r for r in a if r['kind']=='sample' and r['case']==c]
  assert len(samples)==3 and [r['checkpoint'] for r in samples]==[0,1,2]
  done=next(r for r in a if r['kind']=='caseDone' and r['case']==c)
  assert done['active'] and done['captured']==3
  hidden=[x for x in b['items'] if x['hidden']]
  assert len(hidden)==(1 if h['mode']=='command' else 0)
  if hidden:assert hidden[0]['index']==0
  items=[x for x in b['items'] if not x['hidden']];seps=[i for i,x in enumerate(items) if x['separator']]
  disabled=[i for i,x in enumerate(items) if not x['enabled']]
  has_state=any(x['state']!=0 and not x['separator'] for x in items)
  groups=[];group=[]
  for i,x in enumerate(items):
   if x['separator']:groups.append(group);group=[]
   else:group.append(i)
  groups.append(group)
  group_of={i:g for g in groups for i in g}
  assert all(i in disabled for i in seps)
  w,mh=b['menuSize'];assert w==int(w) and mh==10+24*len(items)-13*len(seps)
  rows=[];lines=[];top=5
  for i in range(len(items)):
   rh=11 if i in seps else 24
   rows.append([5,top,w-10,rh])
   if i in seps:lines.append([i,[16,top+5,w-32,1]])
   top+=rh
  off=None if b['target']<0 else rows[b['target']][1]
  x,y,tw,th=b['screenTrigger'];placement=[x-(w if h['rtl'] else 0),y+th/2+(off or 0)-mh,w,mh]
  if holdout:
   sx,sy,sw,sh=h['screen'];px,py,ww,hh=placement
   assert px>=sx+6 and py>=sy+6 and px+ww<=sx+sw-6 and py+hh<=sy+sh-6
  for r in samples:
   assert r['active'] and r['key'] and r['menuVisible'] and r['windowAlpha']==1
   assert r['root']==[0,0,w,mh] and r['windowFrame']==placement
   g=r['graph'];v=r['viewGraph'];native=[x for x in v if x['class']=='NSTableRowView']
   assert len(native)==len(items)
   for i,(row,rr) in enumerate(zip(native,rows)):
    assert row['frame']==[0,rr[1],w,rr[3]] and row['flipped']
    if i in seps:
     ls=[l for l in g if l['class'].endswith('ContentLayer') and l['path'].startswith(row['path']+'/') and l['frame'][3]==1]
     assert len(ls)==1 and ls[0]['frame']==[16,5,w-32,1]
     C['separatorGeometry']+=1
    else:
     texts=[l for l in v if l['class']=='_NSMenuItemTextField' and l['path'].startswith(row['path']+'/')]
     assert texts and all(t['frame'][1]==4 and t['frame'][3]==16 for t in texts)
     section_image=any(items[j]['image'] for j in group_of[i])
     assert texts[0]['frame'][0]==14+8*has_state+20*section_image
     C['titleLeading']+=1
     if len(texts)==3:
      assert texts[1]['frame']==[w-24,4,16,16] and texts[2]['frame']==[w-41,4,21,16]
      C['shortcutPairs']+=1
     for im in [x for x in v if x['class']=='_NSMenuItemImageView' and x['path'].startswith(row['path']+'/')]:
      if items[i]['state']!=0 and im['frame']==[9,6,13,11]:C['stateGlyphBounds']+=1
      elif items[i]['image'] and im['frame']==[24,5,14,14]:C['imageBounds']+=1
      else:raise AssertionError((name,c,i,im['frame']))
     if holdout:
      for t in texts:
       assert t['font']['size']==13 and t['font']['name'] in ('.AppleSystemUIFont','.Keyboard')
       C['fontFields']+=1
     C['itemGeometry']+=1
    C['rowGeometry']+=1
   [body]=[l for l in g if any(f['type']=='glassBackground' for f in l['filters'])]
   assert body['frame']==[0,0,w,mh]
   [shape]=[l for l in g if l['class']=='CASDFElementLayer']
   assert shape['model']['radius']==12
   [material]=[l for l in g if l['name']=='kCUIVariantContextMenuSelectionMaterial']
   if r['highlight']>=0:
    i=r['highlight'];assert i not in disabled
    parent=next(l for l in v if l['class']=='NSRootMenuWindowBackgroundView')
    assert parent['frame']==rows[i]
    for tag in ('backdrop','tint','fill'):
     l=next(l for l in g if l['name']==tag and l['path'].startswith(material['path']+'/'))
     assert l['frame']==[0,0,w-10,24] and l['model']['radius']==7 and l['model']['opacity']==(.75 if tag=='fill' else 1)
    C['highlightGeometry']+=1
   else:assert material['frame']==[0,0,0,0];C['noHighlight']+=1
   C['placement']+=1;C['samples']+=1;C['holdoutSamples' if holdout else 'initialSamples']+=1
  assert all(r['highlight']==samples[0]['highlight'] for r in samples)
  fixtures.append(dict(run=name,case=c,mode=h['mode'],rtl=h['rtl'],dark=h['dark'],button=b['screenTrigger'],screen=h.get('screen'),width=w,height=mh,placement=placement,rowTop=off,rows=rows,separators=seps,lines=lines,disabled=disabled,highlight=samples[0]['highlight']))
  C['cases']+=1
 C['runs']+=1
assert (C['runs'],C['cases'],C['samples'],C['rowGeometry'],C['separatorGeometry'],C['highlightGeometry'],C['fontFields'])==(12,48,144,768,84,60,276)
assert (C['titleLeading'],C['shortcutPairs'],C['stateGlyphBounds'],C['imageBounds'])==(684,72,96,36)
data=json.dumps(fixtures,separators=(',',':'),sort_keys=True)+'\n'
# Widths, states, disabled/separator indices and actual relative row endpoints.
tsv=''.join('\t'.join(map(str,[x['mode'],int(x['rtl']),int(x['dark']),x['width'],x['height'],x['highlight'],len(x['rows']),','.join(map(str,x['disabled'])) or '-',','.join(map(str,x['separators'])) or '-',*x['button'],*x['placement'],x['rowTop'] if x['rowTop'] is not None else '-',','.join(map(str,x['screen'])) if x['screen'] else '-',*(v for r in x['rows'] for v in r)]))+'\n' for x in fixtures)
if '--write-fixtures' in sys.argv:
 (Q/'layout.json').write_text(data);(Q/'layout.tsv').write_text(tsv)
else:
 assert (Q/'layout.json').read_text()==data and (Q/'layout.tsv').read_text()==tsv
 manifest=json.loads((Q/'manifest.json').read_text())
 for p,h in manifest['files'].items():
  archived="benchmarks/baselines/turnkey-fidelity-successor/native-control-menu-v5-verify.py.prior" if p=="native/control-menu-v5/verify.py" else p
  assert hashlib.sha256((ROOT/archived).read_bytes()).hexdigest()==h,p
 gpu=json.loads((Q/'physical-gpu.json').read_text())
 assert gpu['native'] and gpu['adapter']=={'vendor':'apple','architecture':'metal-3','isFallbackAdapter':False}
 assert gpu['frames']==48 and gpu['channels']==2304 and gpu['maxAbsoluteError']<2e-7
 for p,h in gpu['sourceSHA256'].items():
  archived='benchmarks/baselines/control-menu-successor/web-native-controls.mjs.reviewed' if p=='web/native-controls.mjs' else p
  if p=="web/control-gpu.mjs": archived="benchmarks/baselines/turnkey-fidelity-successor/web-control-gpu.mjs.prior"
  if p=="web/air-optics.mjs": archived="benchmarks/baselines/control-lift-portal-v1-successor/web-air-optics.mjs.prior"
  assert hashlib.sha256((ROOT/archived).read_bytes()).hexdigest()==h,p
print(json.dumps({**C,'scope':'Owned committed popup geometry, separator line bounds and public text-field metadata; not native raster, dynamic feedback, scrolling or text masks'},sort_keys=True))

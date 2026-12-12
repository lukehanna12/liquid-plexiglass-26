import json,glob,pathlib,struct,collections,math,gzip,base64,hashlib
root=pathlib.Path('../repo/evidence/qualification/control-solid-menu-v6');root.mkdir(exist_ok=True)
def load(p):return json.load(open(p))
def put(name,rows):
 with gzip.open(root/(name+'.json.gz'),'wt',compresslevel=9) as f:json.dump(rows,f,separators=(',',':'),sort_keys=True)
def half(v):return struct.unpack('<e',struct.pack('<e',v))[0]
def f32(v):return struct.unpack('<f',struct.pack('<f',v))[0]
def decode(v):return v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4
def words(rgba,o):
 return [half(half(decode(x)*rgba[3])*half(math.floor(f32(o*255)+.5)/255)) for x in rgba[:3]]+[half(half(rgba[3])*half(math.floor(f32(o*255)+.5)/255))]
def case(p,keep_snapshots=True):
 p=pathlib.Path(p);res=load(p/'result.json');b=pathlib.Path(str(p).replace('-trace/','-baseline/'));baseline=load(b/'result.json')
 ev=load(p/'events.json');before=load(p/'before.json');original=load(p/'original.json') if (p/'original.json').exists() else before
 snaps=[];frame=None;scissors={}
 for e in ev:
  if e['event']=='frame':frame=e['index']
  if e['event']=='scissor':scissors[e['enc']]=e['rect']
  if e['event']=='snapshot' and e['texture']['label'].endswith('ImageOffscreen'):
   sc=scissors[e['enc']];x,y,w,h=sc;raw=(p/e['file']).read_bytes();stride=e['width'];crop=b''.join(raw[(j*stride+x)*8:(j*stride+x+w)*8] for j in range(y,y+h))
   mode,n=collections.Counter(crop[i:i+8] for i in range(0,len(crop),8)).most_common(1)[0]
   snaps.append(dict(frame=frame,seq=e['seq'],id=e['texture']['id'],enc=e['enc'],scissor=sc,words=list(struct.unpack('<4H',mode)),count=n,raw=base64.b64encode(crop).decode(),sha256=hashlib.sha256(crop).hexdigest()))
 return dict(case=p.parent.name,result=res,baseline=baseline,before=before,original=original,events=ev,snapshots=snaps)
for name in ['ordinary','slider-resources','opacity']:
 rows=[case(p) for p in sorted(glob.glob(name+'/*-trace/*'))]
 put(name,rows)
 print(name,len(rows),sum(len(r['result']['hashes']) for r in rows),sum(r['result']['hashes']==r['baseline']['hashes'] for r in rows),sum(len(r['snapshots']) for r in rows))
 # Match offscreen writer by reverse ordered visible fill/track constituent, not color.
 if name!='ordinary':
  stats=collections.Counter()
  for r in rows:
   layers=[v for v in r['before'] if v['path'].startswith('0/1/0/0/') and v['path'].count('/')==4 and v['background'] and v['bounds'][0]>0 and math.floor(f32(v['opacity']*255)+.5)>0]
   for fr in sorted(set(x['frame'] for x in r['snapshots'])):
    ss=[v for v in r['snapshots'] if v['frame']==fr]
    if len(ss)!=len(layers):print('layer count',r['case'],fr,len(ss),len(layers));continue
    for s,l in zip(ss,reversed(layers)):
     rgba=l['background']['components'];o=l['opacity']
     exp=words(rgba,o);v=[struct.unpack('<e',struct.pack('<H',x))[0] for x in s['words']]
     stats['total']+=1;stats['match']+=exp==v
     if exp!=v:print('residual',r['case'],fr,l['path'],rgba,o,exp,v)
  print(stats)
popup=[];fixtures=[];stats=collections.Counter()
for f in sorted(glob.glob('popup*/*.jsonl')):
 d=[json.loads(l) for l in open(f)];popup.append(dict(file=f,rows=d));header=d[0];cases={x['case']:x for x in d if x['kind']=='case'};stats['cases']+=len(cases)
 for r in d:
  if r['kind']!='sample':continue
  v={a['path']:a for a in r['viewGraph']};w,h=r['windowFrame'][2:];c=cases[r['case']];cl=v['0/1/0/0']['bounds'];doc=v['0/1/0/0/0'];H=doc['frame'][3];off=cl[1];ch=cl[3];u=bool(v.get('0/1/1') and not v['0/1/1']['hidden']);b=bool(v.get('0/1/2') and not v['0/1/2']['hidden'])
  assert cl==[0,off,w,h-24*(u+b)] and H==c['menuSize'][1] and H==10+24*c['n']
  assert u==(off>0) and b==(off+ch<H)
  assert v['0/1/0']['frame']==[0,24*int(b),w,ch]
  for path,flag in [('0/1/1',u),('0/1/2',b)]:
   if flag:
    a=v[path];assert a['frame']==[0,h-24 if path.endswith('1') else 0,w,24]
    glyph=v.get(path+'/0')
    if glyph:
     stats['glyph']+=1
     if glyph['frame']!=[math.floor((w-13)/2),8,13,8]:print('glyph residual',f,r['case'],glyph['frame'],w)
  fixtures.append(dict(file=f,case=r['case'],checkpoint=r['checkpoint'],scheme='dark' if header['dark'] else 'light',rtl=header['rtl'],count=c['n'],command=c['command'],width=w,height=h,fullHeight=H,offset=off,up=u,down=b,clipHeight=ch,highlight=r['highlight'],button=c['trigger'],frame=r['windowFrame'],anchor=c['anchor'],visible=header['visible']))
  stats['samples']+=1;stats['clipped']+=u or b
put('popup',popup)
(root/'popup-layout.json').write_text(json.dumps(fixtures,separators=(',',':')))
print(stats)

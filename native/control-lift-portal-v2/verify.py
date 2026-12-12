"""Derive the active copy and masked-crop operands from retained resource joins.
Only the first foreground encoder per case is counted. Reject unknown writers,
nonidentity pixel scale, nonintegral copy origins, and unjoined textures.
"""
import base64, hashlib, json, math, pathlib, struct, sys
def decode(v):return base64.b64decode(v['base64'])
def floats(v):return struct.unpack('<'+'f'*(len(decode(v))//4),decode(v))
def verts(e):return list(struct.iter_unpack('<12f',decode(e['ranges'].get('vertex/1') or e['ranges']['bounded-shared-ranges']['vertex/1'])))
def snap(p,e):return (p/e['file']).read_bytes()
def pixel(b,w,x,y):return b[(y*w+x)*8:(y*w+x+1)*8]
def hashfile(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def extract(path):
 a=json.loads(path.read_text());p=path.parent
 fg=next(e for e in a if e['event']=='geometry-binding' and e.get('fragment')=='glass_foreground_sdf_lph')
 def binding_before(e,enc,stage='fragment',index=3):
  return next(z['texture'] for z in reversed(a[:e['seq']]) if z['event']=='texture' and z['enc']==enc and z['stage']==stage and z['index']==index)
 def last_snapshot(e,t):
  return next(z for z in reversed(a[:e['seq']]) if z['event']=='snapshot' and z['texture']['id']==t['id'])
 def geo(e):return next(z for z in reversed(a[:e['seq']]) if z['event']=='geometry-binding' and z['enc']==e['enc'])
 def origin(e,z):
  m=floats(z['ranges'].get('vertex/2') or z['ranges']['bounded-shared-ranges']['vertex/2'])
  w,h=e['width'],e['height']
  assert abs(m[0]*w/2-1)<1e-6 and abs(-m[5]*h/2-1)<1e-6
  o=((1+m[12])*w/2,(1-m[13])*h/2)
  assert all(abs(v-round(v))<1e-4 for v in o)
  return tuple(-round(v) for v in o)
 ft=binding_before(fg,fg['enc']);inter=last_snapshot(fg,ft)
 direct=inter['texture']['label'].endswith('ImageCaptureBackdrop')
 if direct:
  cap=inter;ig=None
 else:
  ig=geo(inter)
  assert ig['fragment'] in ('A2Xghfc','TmuaA2Xhfcu_IsrcCcl_Isqr'), 'unqualified mask writer '+ig['fragment']
  cap=last_snapshot(ig,binding_before(ig,ig['enc']))
 cg=geo(cap);assert cg['fragment']=='TimgA2Xhfcu_Isrc'
 source=last_snapshot(cg,binding_before(cg,cg['enc']))
 ox,oy=origin(cap,cg)
 if ig:assert origin(inter,ig)==(ox,oy)
 v=verts(fg); x0,y0,x1,y1=min(z[0] for z in v),min(z[1] for z in v),max(z[0] for z in v),max(z[1] for z in v)
 r=[x0-ox,y0-oy,x1-x0,y1-y0]; assert all(2*z==round(2*z) for z in r)
 assert 0<=r[0]<1 and 0<=r[1]<1
 assert direct==all(z==round(z) for z in r)
 w,h=math.ceil(r[0]+r[2]),math.ceil(r[1]+r[3])
 cw,ch=cap['width'],cap['height'];fw,fh=inter['width'],inter['height'];sw,sh=source['width'],source['height']
 assert w<=min(cw,fw) and h<=min(ch,fh) and ox>=0 and oy>=0 and ox+w<=sw and oy+h<=sh
 uv=[min(z[6]*fw for z in v),min(z[7]*fh for z in v),max(z[6]*fw for z in v),max(z[7]*fh for z in v)]
 assert all(abs(u-z)<1e-4 for u,z in zip(uv,[r[0],r[1],r[0]+r[2],r[1]+r[3]]))
 clamp=None
 if ig:
  q=floats(ig['ranges']['bounded-shared-ranges']['fragment/1'])[48:52]
  clamp=[u*k for u,k in zip(q,[cw,ch,cw,ch])]
  assert clamp==[.5,.5,math.floor(r[2])-.5,math.floor(r[3])-.5]
 src,copy,expected=snap(p,source),snap(p,cap),snap(p,inter)
 raw=bytearray();out=bytearray()
 for y in range(h):
  for x in range(w):
   s=pixel(src,sw,ox+x,oy+y); c=pixel(copy,cw,x,y)
   assert s==c,'copy mismatch'
   raw+=c;out+=pixel(expected,fw,x,y)
 if direct:assert raw==out
 else:
  for y in range(h):
   for x in range(w):
    a0=max(0,min(x+1,r[0]+r[2])-max(x,r[0]))*max(0,min(y+1,r[1]+r[3])-max(y,r[1]))
    q=pixel(raw,w,min(x,math.floor(r[2])-1),min(y,math.floor(r[3])-1))
    pred=struct.pack('<4e',*(v*a0 for v in struct.unpack('<4e',q)))
    assert pred==pixel(out,w,x,y),'mask mismatch'
 # The masked intermediate reuses an earlier allocation. Join its first
 # render and graph geometry rather than infer the atlas from the output.
 renders=[z for z in a[:fg['seq']] if z['event']=='render' and z['attachments'][0]['texture']['id']==ft['id']]
 first=renders[0];scissor=next(z['rect'] for z in a[first['seq']+1:] if z.get('enc')==first['enc'] and z['event']=='scissor')
 first_width=None
 if direct:assert (fw,fh)==(64,64)
 elif p.name.startswith('slider-'):
  graph=json.loads((p/'before.json').read_text())
  candidates=[z['bounds'][0] for z in graph if z['class']=='CALayer' and z['opacity']>0 and z['bounds'][0]>0 and z['bounds'][1] in (4,6) and z['background'].get('components')]
  first_width=min(candidates)
  assert math.ceil(first_width)==scissor[2] and scissor[:2]==[0,0]
  assert (fw,fh)==(64*math.ceil(first_width/64),64)
 else:
  assert p.name.startswith('glass-toggle-') and (fw,fh)==(128,64)
 # Matrix words are observed independently of the crop geometry.
 u=struct.unpack('<20f',decode(fg['ranges']['bounded-shared-ranges']['fragment/1'])[48:128])
 f32=lambda x:struct.unpack('<f',struct.pack('<f',x))[0]
 assert u[:4]==(f32(1/fw),0,0,f32(-1/fh))
 # Validate every extra texel in the compact guard that the admitted
 # foreground can sample. No assertion about the rest of the allocation.
 guard=8;pad_matches=0;pad_total=0
 for y in range(h+guard):
  for x in range(w+guard):
   if x<w and y<h:continue
   assert x<fw and y<fh
   dest=pixel(expected,fw,x,y)
   if direct:
    assert ox+x<sw and oy+y<sh
    want=pixel(src,sw,ox+x,oy+y)
   else:want=bytes(8)
   pad_total+=4;pad_matches+=sum(i==j for i,j in zip(struct.unpack('<4H',dest),struct.unpack('<4H',want)))
 # The portable foreground has seven taps with |k|<=1 and a maximum
 # displacement h/19, swapped axes. Include a conservative extra texel
 # for continuous interpolation; direct copy has a four-texel outset.
 gx=math.ceil(r[3]/19*fw/fh+1);gy=math.ceil(r[3]/19*fh/fw+1)
 assert (not direct) or max(gx,gy)<=4
 accessed=0
 for y in range(h+gy):
  for x in range(w+gx):
   if x<w and y<h:continue
   got=pixel(expected,fw,x,y)
   want=pixel(src,sw,ox+x,oy+y) if direct else bytes(8)
   assert got==want,'nonzero or noncopied potentially reachable guard'
   accessed+=4
 # Wider padding discrepancies are retained, outside this bound.

 return dict(name=p.parent.name,rect=r,width=w,height=h,direct=direct,worldOrigin=[ox,oy],clamp=clamp,copyChannels=w*h*4,maskChannels=0 if direct else w*h*4,eventsSHA256=hashfile(path),targetSHA256=hashfile(p/source['file']),captureSHA256=hashfile(p/cap['file']),foregroundSHA256=hashfile(p/inter['file']),atlas=[fw,fh],firstReuseRenderSeq=first['seq'],firstReuseScissor=scissor,firstProducerWidth=first_width,guardMatches=pad_matches,guardChannels=pad_total,reachableGuardChannels=accessed,foregroundMatrix=list(u[:4]),copyWriter=cg['fragment'],maskWriter=ig['fragment'] if ig else None,sourceSeq=source['seq'],captureSeq=cap['seq'],intermediateSeq=inter['seq'],foregroundSeq=fg['seq'],inputHex=raw.hex(),outputHex=out.hex())
def main():
 root=pathlib.Path(sys.argv[1]);cases=[];adverse=[]
 for p in sorted(root.glob('slider-*trace/*/events.json')):
  if p.parent.parent.name=='slider-mini-mid-trace':
   adverse.append({'name':p.parent.parent.name,'reason':'mini was not admitted by the probe parser; duplicate regular case'});continue
  try:
   c=extract(p);cases.append(c)
   print(c['name'],'direct' if c['direct'] else 'masked',c['copyChannels'],c['maskChannels'])
  except (StopIteration,AssertionError,KeyError,ValueError) as e:
   adverse.append({'name':p.parent.parent.name,'reason':str(e) or type(e).__name__})
 print('TOTAL',sum(c['copyChannels'] for c in cases),sum(c['maskChannels'] for c in cases),'ADVERSE',adverse)
 assert len(cases)>=19
 out={'scope':'First foreground draw, exact active finite RGBA16Float crop words only; not whole framebuffer equality','cases':cases,'adverse':adverse}
 if len(sys.argv)>2:
  dest=pathlib.Path(sys.argv[2])
  words=dest.with_suffix('.tsv')
  lines=[]
  for c in cases:
   source=c.pop('inputHex');output=c.pop('outputHex')
   c['inputWordsSHA256']=hashlib.sha256(bytes.fromhex(source)).hexdigest()
   c['outputWordsSHA256']=hashlib.sha256(bytes.fromhex(output)).hexdigest()
   lines.append('\t'.join([c['name'],*(str(z) for z in c['rect']),str(c['width']),str(c['height']),source,output]))
  words.write_text('\n'.join(lines)+'\n')
  out['wordsSHA256']=hashfile(words)
  dest.write_text(json.dumps(out,indent=2)+'\n')
if __name__=='__main__':main()

"""Independent source-bound LPH field/selector/transport witness.
Replays retained actual uploads and distinct generated transport controls.
No claim of actual runtime native resource identity from raw bytes alone.
"""
import collections,gzip,hashlib,json,lzma,math,random,struct
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];D=ROOT/'evidence/qualification/native-binding-v1';E=ROOT/'evidence/qualification'
def load(p):return json.loads(p.read_text())
def sha(b):return hashlib.sha256(b).hexdigest()
def H(w):return struct.unpack('<e',struct.pack('<H',w))[0]
def W(x):
 try:return struct.unpack('<H',struct.pack('<e',x))[0]
 except OverflowError:return 0xfc00 if x<0 else 0x7c00
def h(x):return H(W(x))
def envelope(d,a,inv):
 d,a,inv=map(H,[d,a,inv]);t=max(0,min(1,h(-d*inv)));rad=h(h(2-t)*t);root=max(0,min(1,h(math.sqrt(rad))));shift=h(a-h(root*a));return list(map(W,[t,rad,root,shift,h(shift+d)]))
def fields():
 p=ROOT/'evidence/oracle/model/foundation/canonical_evidence/records/uniform_field_layouts.jsonl'
 rows=[json.loads(l) for l in p.read_text().splitlines()]
 def select(name):
  out=[]
  for r in rows:
   if name not in r['entrypoints'] or r['byte_offset'] is None:continue
   typ=r['llvm_type'];width=2 if 'half' in typ else 4;lanes=int(typ[1]) if typ.startswith('<') else 1
   out.append(dict(name=r['name'],offset=r['byte_offset'],width=width,lanes=lanes))
  return out
 bg=select('glass_background_lph');fg=select('glass_foreground_lph')
 assert len(bg)==51 and len(fg)==15
 schemas={}
 for n,size,analytic,fore in [('base224',224,False,False),('sdf264',264,True,False),('sdf272',272,True,False),('base80',80,False,True),('sdf128',128,True,True)]:
  fs=[dict(name=k,offset=i*16,width=4,lanes=4) for i,k in enumerate(['sdf_arg','sdf_tr','sdf_arg2'])] if analytic else []
  fs += [dict(x,offset=x['offset']+48*analytic) for x in (fg if fore else bg)]
  end=fs[-1]['offset']+fs[-1]['width']*fs[-1]['lanes'];assert end== (72 if fore else 210)+48*analytic
  schemas[n]=dict(size=size,analytic=analytic,foreground=fore,fields=fs,paddingOffset=end,paddingLength=size-end)
 return schemas
def consume_air():
 # Every declared field is referenced by at least one actual retained
 # LPH consumer; no-bleed variant skips exactly the bleed-specific fields.
 import re
 dir=ROOT/'evidence/oracle/model/foundation/canonical_evidence/records'
 result={}
 for p in sorted(dir.glob('*.ssa.json.gz')):
  data=json.load(gzip.open(p,'rt'));name=data['entrypoint']
  hits=collections.Counter();resource=collections.Counter()
  for f in data['functions']:
   for b in f['blocks']:
    for i in b['instructions']:
     if i['opcode']=='getelementptr':
      m=re.search(r'%struct\.(GlassBackgroundUniforms|GlassForegroundUniforms)(?:\.\d+)*,.*?i64 0, i32 (\d+)',i['ir'])
      if m:hits[int(m[2])]+=1
     if '@air.sample_texture' in i['ir']:resource['textureSampleCallSites']+=1
  target=15 if 'foreground' in name else 51
  missing=sorted(set(range(target))-set(hits))
  assert missing==([8,9,10,19,20,21,35,36,37,39] if 'no_bleed' in name else []),(name,missing)
  result[name]=dict(sha256=sha(p.read_bytes()),fieldIndices=sorted(hits),unreferencedFields=missing,**resource)
 return result
def draw_joins():
 # Independent affine constructor reused from the immutable V4 replay.
 F=lambda x:struct.unpack('<f',struct.pack('<f',x))[0]
 ns={'struct':struct,'F':F,'h':h}
 src=(ROOT/'native/tint-v4/verify.py').read_text()
 exec(src[src.index('flt=lambda'):src.index('def temporal():')],ns)
 rows=[];counts=collections.Counter();retained={}
 def inv(x):return math.inf if x==0 else 1/x
 for group in ['drawstate-corrected','drawstate-heldout']:
  a=list(gzip.open(D/(group+'.log.gz'),'rt'))
  d=next(json.loads(l.split(' ',1)[1]) for l in a if l.startswith('LP17_TRACE '))
  models={r['index']:r for r in [json.loads(l.split(' ',1)[1]) for l in a if l.startswith('LP17_MODEL ')]}
  results={r['index']:r for r in [json.loads(l.split(' ',1)[1]) for l in a if l.startswith('LP17_RESULT ')]}
  assert d['state']==10 and len(d['rows'])==len(models)==len(results)==6
  for r in d['rows']:
   e=next(e for e in r['events'] if 'argumentSnapshot' in e)
   snapshot=e['argumentSnapshot'];edr=e['edrSnapshot'];b=bytes.fromhex(snapshot['hex']);m=models[r['case']];result=results[r['case']]
   assert all(not x[k] for x in [m,result] for k in ['active','key','visible']) and result['nonzero']>0
   assert len(b)==224 and sha(b)==snapshot['sha256'] and edr['hex']=='003c' and e['binding2Prefix']['hex']=='0000'
   assert set(e['resourceInfo'])=={'t3','t4'}
   # The sampled SDF branch has actual bound source/field objects. Their
   # private upstream resource lineage and texels were not acquired.
   f=next(f['inputs'] for l in m['layerGraph'] for f in l['filters'] if f['type']=='glassBackground')
   pred={}
   def w(off,x,fmt='f'):pred[off]=struct.pack('<'+fmt,x)
   for off,key in [(16,'InnerRefractionAmount'),(24,'OuterRefractionAmount'),(32,'RefractionDistance0'),(36,'RefractionDistance1'),(48,'BleedAmount'),(56,'ShadowAmount'),(152,'ShadowVibrancyContribution')]:w(off,f['input'+key])
   for off,key in [(20,'InnerRefractionHeight'),(28,'OuterRefractionHeight'),(52,'BleedHeight'),(60,'ShadowHeight'),(76,'ShadowRadius')]:w(off,inv(f['input'+key]))
   for off,part in [(80,'Face'),(104,'Bleed'),(128,'Shadow')]:
    p='input'+part+'ColorMatrix';v=ns['matrix'](f[p+'White'],f[p+'Black'],f[p+'Saturation'],f.get(p+'FillColor',[0,0,0,0]))
    for j,k in enumerate([0,1,2,4,5,6,7,9,10,11,12,14]):w(off+j*2,v[k],'e')
   alpha=[F(f['inputBlurOpacity'+str(i)]) for i in range(4)]
   for i in range(4):
    w(160+2*i,alpha[0] if i==0 else F(alpha[i-1]-alpha[i]),'e');w(168+2*i,f['inputBlurDistance'+str(i)],'e')
   for off,key in [(176,'BleedDistance0'),(178,'BleedDistance1'),(180,'BleedOpacity'),(182,'FaceOpacity'),(188,'ShadowDistanceOffset'),(190,'ShadowOpacity'),(192,'RefractionOpacity'),(196,'SDRGradientDistance0'),(198,'SDRGradientDistance1'),(202,'ClampPreserveHue'),(204,'SDRHoldingToneWhite')]:w(off,f['input'+key],'e')
   w(184,1 if f['inputBleedDarkenBlend'] else -1,'e');w(186,0 if f['inputBleedDarkenBlend'] else 1,'e');w(206,0,'e')
   w(208,int(f['inputInnerRefractionAmount']!=0 or f['inputOuterRefractionAmount']!=0 or len(set(alpha))>1),'e')
   affine=next((l['affine'] for l in m['layerGraph'] if l['affine']!=[1,0,0,1,0,0]),[1,0,0,1,0,0])
   width,height=[e['resourceInfo']['t3'][k] for k in ['width','height']]
   A,B,C,E=affine[:4]
   for off,val in zip(range(0,16,4),[A/(4*width),C/(4*width),-B/(4*height),-E/(4*height)]):w(off,0. if val==0 else val)
   if affine==[1,0,0,1,0,0]:w(40,F(F(f['inputBlurRadius'])*F(.4)))
   if f['inputBleedOpacity']==0:w(44,0)
   if f['inputShadowOpacity']==0:w(72,0)
   # Zero sign from the producer's exact observed identity matrix branch.
   for off in (4,8):
    if struct.unpack('<f',pred[off])[0]==0:pred[off]=b'\0'*4
   for off,raw in pred.items():assert raw==b[off:off+len(raw)],(group,r['case'],off,raw.hex(),b[off:off+len(raw)].hex())
   key=f'{group}:{r["case"]}:{e["seq"]}'
   retained['owned-draw',key]=b.hex()
   counts['draws']+=1;counts['derivedWords']+=len(pred);counts['derivedBytes']+=sum(map(len,pred.values()))
   counts['edrWords']+=1
   # These offsets are not a recovered producer. Report them explicitly.
   missing=[off for off in [40,64,68,156,194,200] if off not in pred]
   # Explicit resolved scalar bridge cases retain the unowned fields in
   # the input as observed. The shadow offset and selected surface scale
   # are supplied, not inferred from public layout.
   inputs=None;scalars=None
   if affine==[1,0,0,1,0,0]:
    def mat(part):
     p='input'+part+'ColorMatrix';fill=f.get(p+'FillColor',[0,0,0,0])
     return dict(white=f[p+'White'],black=f[p+'Black'],saturation=f[p+'Saturation'],premultipliedFill=[F(x*fill[3]) for x in fill[:3]]+[fill[3]])
    inputs=dict(layout='base224',edr=1,sourceDimensions=[width,height],transformScale=1,selectedSurfaceScale=.25,blurRadius=f['inputBlurRadius'],bleedOpacity=f['inputBleedOpacity'],bleedBlurRadius=f['inputBleedBlurRadius'],shadowOpacity=f['inputShadowOpacity'],shadowBlurRadius=f['inputShadowBlurRadius'],shadowOffset=[-x for x in struct.unpack_from('<2f',b,64)],face=mat('Face'),bleed=mat('Bleed'),shadow=mat('Shadow'),bleedDarken=bool(f['inputBleedDarkenBlend']),holdingToneEnabled=bool(f['inputSDRHoldingToneEnabled']),clamp=f['inputClamp'],gamma=1,debugClampOverride=0)
    scalars=dict(innerAmount=f['inputInnerRefractionAmount'],innerHeight=f['inputInnerRefractionHeight'],outerAmount=f['inputOuterRefractionAmount'],outerHeight=f['inputOuterRefractionHeight'],thresholds=[f['inputRefractionDistance0'],f['inputRefractionDistance1']],bleedAmount=f['inputBleedAmount'],bleedHeight=f['inputBleedHeight'],shadowAmount=f['inputShadowAmount'],shadowHeight=f['inputShadowHeight'],shadowRadius=f['inputShadowRadius'],shadowContribution=f['inputShadowVibrancyContribution'],blurAlphas=alpha,blurDistances=[f['inputBlurDistance'+str(i)] for i in range(4)],bleedDistances=[f['inputBleedDistance0'],f['inputBleedDistance1']],faceOpacity=f['inputFaceOpacity'],shadowDistanceOffset=f['inputShadowDistanceOffset'],refractionOpacity=f['inputRefractionOpacity'],holdingDistances=[f['inputSDRGradientDistance0'],f['inputSDRGradientDistance1']],holdingWhite=f['inputSDRHoldingToneWhite'],preserveHue=bool(f['inputClampPreserveHue']))
   rows.append(dict(case=key,inputs=inputs,scalars=scalars,affine=affine[:4],sourceDimensions=[width,height],expectedDisplacementHex=b[:16].hex(),derivedWords={str(k):v.hex() for k,v in sorted(pred.items())},unresolvedProducerOffsets=missing,paddingHex=b[210:].hex(),rawSHA256=sha(b),edrWord=0x3c00))
 return rows,dict(counts),retained
def main(write=False):
 s=fields();oracle=load(D/'oracle-sources.json')
 for r in oracle['records']:assert sha((D/r['path']).read_bytes())==r['sha256']
 t=lzma.decompress((D/'texture_function_info_first1024.bin.xz').read_bytes());v=lzma.decompress((D/'fragment_shader_type_info_first1024.bin.xz').read_bytes())
 closure=load(D/'selector_universal_lph_closure.json')
 assert closure['decoded_primary_domain']['constructed_name_lpf_count']==0
 programs=[]
 for i,n in enumerate(closure['decoded_primary_domain']['glass_constructed_names']):
  idx=0x44+i;info=t[8*idx:8*idx+8];record=info[0]&63
  assert record==25+i;flags=struct.unpack_from('<Q',v,record*16+8)[0];assert flags==(7 if i%2 else 6)
  programs.append(dict(programId=idx,shader=n,typeInfoIndex=record,recordFlags=flags,textureInfoHex=info.hex()))
 corpus=load(D/'replay.json');counts=collections.Counter();padding=collections.defaultdict(collections.Counter);tsv=[]
 retained={}
 for group in ['public','diagnostic']:
  for line in (E/'native-prefix-v1'/f'{group}.jsonl').read_text().splitlines():
   r=json.loads(line)
   for j,t in enumerate(r['trace']['rows']):
    for i,u in enumerate(t['uploads']):retained['retained-prefix',f'{group}:{r["id"]}:{r["repeat"]}:{j}:{i}']=u['hex']
 for group in ['discovery','heldout']:
  log=gzip.decompress((E/'native-material-v1'/f'chain-{group}.log.gz').read_bytes()).decode()
  d=next(json.loads(l.split(' ',1)[1]) for l in log.splitlines() if l.startswith('E2E_P_POSTSTORE_SUMMARY '))
  copies={e['seq']:e for e in d['events'] if e['stage']=='mapped_copy'}
  for e in d['events']:
   if e['stage']=='encoder_bind':
    c=copies[e['matching_copy_seq']];assert c['bytes264']==e['bytes264'] and sha(bytes.fromhex(e['bytes264']))==e['sha256_264']
    retained['retained-scalar-copy-bind',f'{group}:{e["case"]}:{e["seq"]}']=e['bytes264']
 joinedRows,joinedCounts,drawRetained=draw_joins();retained.update(drawRetained)
 for r in corpus:
  b=bytes.fromhex(r['hex']);schema=s[r['layout']];assert len(b)==schema['size']
  group=r['group'];key=(group,r['case'])
  if key in retained:assert retained.pop(key)==r['hex']
  out=bytearray();words=[]
  for f in schema['fields']:
   assert len(out)==f['offset']
   fmt='<'+('I' if f['width']==4 else 'H')*f['lanes'];w=struct.unpack_from(fmt,b,f['offset']);words.append(','.join(f'{x:x}' for x in w));out.extend(struct.pack(fmt,*w))
  tail=b[schema['paddingOffset']:];out.extend(tail);assert bytes(out)==b
  padding[r['layout']][tail.hex()]+=1
  counts[group]+=1;counts['bytes']+=len(b)
  tsv.append(' '.join([r['layout'],r['hex'],tail.hex(),';'.join(words)]))
 assert not retained
 # Preserve actual native draw/state evidence but distinguish unjoined
 # pipeline observations from exact bytes in prior retained copies.
 trace=next(json.loads(l.split(' ',1)[1]) for l in gzip.open(D/'trace2.log.gz','rt') if l.startswith('LP17_TRACE '))
 assert trace['state']==10 and len(trace['rows'])==6
 draw=collections.Counter()
 for r in trace['rows']:
  for e in r['events']:
   if e['stage'] in ('draw','indexed') and '_Tghn' in (e.get('pipeline') or ''):
    assert set(e['textures'])=={'t3','t4'};draw['sampledGlassDraws']+=1
 # The legacy driver witness establishes exact copies and driver use on
 # a distinct analytic no-bleed route, not the six new sampled controls.
 bridge=load(D/'swiftui_thin_clear_driver_binding_8_case.json');joined=0
 for c in bridge['cases']:
  assert 'glass_background_sdf_no_bleed_lph' in c['selected_shader_names']
  for d in c['native_draw_sequence']:
   if d['glass_argument_join']:
    assert d['cpu_source_sha256_264']==d['metal_encoder_sha256_264']==d['live_driver_draw_sha256_264']
    assert d['ordered_copy_bind_draw'] and d['verified_same_process_object_pointer'];joined+=1
 # Noncontracted half reference: exact binary16 word controls, including
 # near saturation/cancellation, signs, subnormals and finite overflow.
 rng=random.Random(1725);queries=[]
 for i in range(24000):
  if i<15361:
   d=(i|0x8000);a=[0x4a00,0xd180,0x0001,0x3800,0x8000,0x7bff][i%6];inv=[0x3000,0x2c00,0x3c00,0x0400,0x0001,0x0000][(i//6)%6]
  else:
   d=rng.randrange(0x7c00)|(rng.randrange(2)<<15);a=rng.randrange(0x7c00)|(rng.randrange(2)<<15);inv=rng.randrange(0x7c00)
  q=[d,a,inv];queries.append([q,envelope(*q)])
 receipt=dict(target='25F80 / Apple M2 / G14G',layouts=s,programs=programs,airConsumption=consume_air(),counts=dict(counts),paddingPatterns={k:dict(v) for k,v in padding.items()},retainedDriverJoins=joined,newPipelineDraws=dict(draw),ownedDrawJoins=joinedCounts,envelopeReferenceCases=len(queries),scope='Complete explicit declared field transport and target LPH semantic-family table. New owned sampled route draw observations do not establish producer bytes or actual resource identity. Half envelope is noncontracted IEEE reference, not native G14G lowering.')
 def flat_matrix(m):return [m['white'],m['black'],m['saturation'],*m['premultipliedFill']]
 raw_by_case={r['case']:r['hex'] for r in corpus if r['group']=='owned-draw'}
 producer=[]
 for r in joinedRows:
  q=r['inputs'];sc=r['scalars']
  if not q:continue
  vals=[*q['sourceDimensions'],q['transformScale'],q['selectedSurfaceScale'],q['blurRadius'],q['bleedOpacity'],q['bleedBlurRadius'],q['shadowOpacity'],q['shadowBlurRadius'],*q['shadowOffset'],*flat_matrix(q['face']),*flat_matrix(q['bleed']),*flat_matrix(q['shadow']),int(q['bleedDarken']),int(q['holdingToneEnabled']),q['clamp'],q['gamma'],q['debugClampOverride'],sc['innerAmount'],sc['innerHeight'],sc['outerAmount'],sc['outerHeight'],*sc['thresholds'],sc['bleedAmount'],sc['bleedHeight'],sc['shadowAmount'],sc['shadowHeight'],sc['shadowRadius'],sc['shadowContribution'],*sc['blurAlphas'],*sc['blurDistances'],*sc['bleedDistances'],sc['faceOpacity'],sc['shadowDistanceOffset'],sc['refractionOpacity'],*sc['holdingDistances'],sc['holdingWhite'],int(sc['preserveHue'])]
  # Independent poison controls overwrite every derived field span.
  b=bytearray.fromhex(raw_by_case[r['case']])
  for f in s['base224']['fields']:
   if str(f['offset']) in r['derivedWords']:
    b[f['offset']:f['offset']+f['lanes']*f['width']]=(b'\x34\x12'*(f['lanes']*f['width']//2))
  producer.append(' '.join([r['case'],b.hex(),raw_by_case[r['case']],*map(str,vals)]))
 affine=[' '.join([r['case'],r['expectedDisplacementHex'],*map(str,r['affine']+r['sourceDimensions'])]) for r in joinedRows]
 outputs={'producer.tsv':'\n'.join(producer)+'\n','displacement.tsv':'\n'.join(affine)+'\n','draw-joins.json':json.dumps(joinedRows,indent=2)+'\n','schemas.json':json.dumps(s,indent=2)+'\n','transport.tsv':'\n'.join(tsv)+'\n','envelope.json':json.dumps(queries,separators=(',',':'))+'\n','envelope.tsv':'\n'.join(' '.join(map(str,q+w)) for q,w in queries)+'\n','receipt.json':json.dumps(receipt,indent=2)+'\n'}
 for name,b in outputs.items():
  if write:(D/name).write_text(b)
  else:assert (D/name).read_text()==b,name
 print(json.dumps({'counts':dict(counts),'retainedDriverJoins':joined,'newPipelineDraws':dict(draw),'ownedDrawJoins':joinedCounts,'envelopeReferenceCases':len(queries)}))
if __name__=='__main__':
 import sys
 main('--write' in sys.argv)

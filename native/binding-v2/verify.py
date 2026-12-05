"""Independent AppKit analytic producer/draw replay and retained Oracle direct-execution scope."""
import collections,gzip,hashlib,json,lzma,math,struct,runpy
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];D=ROOT/'evidence/qualification/native-binding-v2'
def sha(x):return hashlib.sha256(x).hexdigest()
def load(p):return json.loads(p.read_text())
def F(x):return struct.unpack('<f',struct.pack('<f',x))[0]
def hf(x):return struct.unpack('<e',struct.pack('<e',x))[0]
def w(x):return struct.pack('<f',x)
def fhex(x):return struct.unpack('<f',bytes.fromhex(x))[0]
def wh_valid(r):return all(isinstance(r[k],int) and r[k]>0 for k in ("width","height"))
def inv(x):return 1/x if x else math.inf
def matrix_builder():
 ns={'struct':struct,'F':F,'h':hf}
 src=(ROOT/'native/tint-v4/verify.py').read_text()
 exec(src[src.index('flt=lambda'):src.index('def temporal():')],ns)
 return ns['matrix']
def main(write=False):
 matrix=matrix_builder()
 cases=[];counts=collections.Counter()
 for group in ['discovery','heldout','repeat']:
  entries=load(D/(('discovery' if group=='repeat' else group)+'.json'))
  lines=gzip.decompress((D/(group+'.log.gz')).read_bytes()).decode().splitlines()
  models={m['case']:m for l in lines if l.startswith('LP17B_MODEL ') for m in [json.loads(l[12:])]}
  results={m['case']:m for l in lines if l.startswith('LP17B_RESULT ') for m in [json.loads(l[13:])]}
  trace=json.loads(next(l[12:] for l in lines if l.startswith('LP17B_TRACE ')))
  assert trace['uuid']=='C57B87A6-283C-3588-87EF-145BBEE8E257' and trace['state']==10
  assert len(models)==len(results)==len(entries)==len(trace['rows'])==8
  if group=='repeat':
   # The additional upstream breakpoints did not hit within this measured draw interval.
   assert not any(trace['counts'].get(x,0) for x in ['capture_after_override','caller_entry','helper_entry','helper_level','creator_global_gate','mipmap_before','mipmap_after'])
  for c in trace['rows']:
   k=c['case'];entry=entries[k];m=models[k];f=m['filter'];o=results[k];ev=c['events']
   assert all(not z[a] for z in [m,o] for a in ['active','key','visible']) and o['nonzero']>0
   assert m['affine'][:4]==entry['affine'] and m['viewBounds'][2:]==entry['rect'][2:]
   cache,= [e for e in ev if e['stage']=='cache'];cpu,= [e for e in ev if e['stage']=='cpu']
   sc=fhex(cache['selected']);assert sc in [.125,.25]
   a,b,c0,d=m['affine'][:4];t=math.sqrt(max(a*a+b*b,c0*c0+d*d))
   factor=F(F(t*sc)*F(1.6));assert w(factor).hex()==cpu['factor']
   width,height=m['viewBounds'][2:];lo=min(width,height);regular=entry['style']=='regular';dark=entry['dark']
   radius=min(4,max(2,2+(lo-48)/112*2)) if regular else min(10,max(5,5+(lo-48)/72*5))
   assert w(radius)==w(f['inputBlurRadius'])==bytes.fromhex(cpu['radius'])
   # Verify observed public scalar/matrix producer against the recovered
   # profile before reconstructing every consumed lane from producer inputs.
   expected={'InnerRefractionAmount':max(-60,(-.8 if regular else -1)*lo),'InnerRefractionHeight':min(20,(.25 if regular else .36)*lo),'OuterRefractionAmount':0,'OuterRefractionHeight':0,'RefractionDistance0':-1,'RefractionDistance1':-.5,'BleedAmount':.35*lo if regular else 0,'BleedHeight':.35*lo if regular else 0,'ShadowAmount':min(75,.625*lo),'ShadowHeight':.4*lo,'ShadowRadius':0,'ShadowVibrancyContribution':0,'BleedOpacity':0,'ShadowOpacity':0,'BleedBlurRadius':0,'ShadowBlurRadius':0,'FaceOpacity':1,'ShadowDistanceOffset':0,'RefractionOpacity':0,'SDRGradientDistance0':0,'SDRGradientDistance1':0,'SDRHoldingToneWhite':1,'SDRHoldingToneEnabled':0,'ClampPreserveHue':0,'Clamp':1,'BleedDistance0':1,'BleedDistance1':0,'BleedDarkenBlend':not regular or not dark}
   for i in range(5):expected['BlurOpacity'+str(i)]=1;expected['BlurDistance'+str(i)]=0
   for name,v in expected.items():assert w(v)==w(f['input'+name]),(group,k,name)
   assert f['inputShadowOffset']==[0,8]
   if regular:face=(.6,.2,1,[0,0,0,.35]) if dark else (.95,.5,1,[1,1,1,.35])
   else:face=(.8,.05,1,[1,1,1,.05]) if dark else (.95,.2,1,[1,1,1,.1])
   bleed=(.5,0,1,[0,0,0,0]) if regular and dark else (1,.9 if regular else .75,1.2,[0,0,0,0])
   alpha=f.get('inputShadowColorMatrixFillColor',[0,0,0,0])[3]
   shadow=(.5,0,1,[0,0,0,0]) if regular and dark else (1,0,1.8 if regular else 1.2,[0,0,0,.12 if regular else .3 if dark else .05 if alpha<.075 else .1])
   for part,params in [('Face',face),('Bleed',bleed),('Shadow',shadow)]:
    key='input'+part+'ColorMatrix'
    assert [F(f[key+x]) for x in ['White','Black','Saturation']]==[F(x) for x in params[:3]]
    assert [F(x) for x in f.get(key+'FillColor',[0,0,0,0])]==[F(x) for x in params[3]]
   draws=[x for x in ev if x.get('size')==264 and 'argumentSnapshot' in x];assert len(draws)==3
   byseq={e['seq']:e for e in ev}
   dims=None;hexes=[]
   for mode,x in zip([4,-4,0],draws):
    snap=x['argumentSnapshot'];raw=bytes.fromhex(snap['hex']);copy=byseq[x['copySeq']]
    assert len(raw)==264 and sha(raw)==snap['sha256']==x['sha256'] and copy['hex']==raw.hex()
    binds=[e for e in ev if e['stage']=='bind' and e.get('copySeq')==copy['seq'] and e['seq']<x['seq']]
    assert len(binds)==1 and binds[0]['sha256']==sha(raw) and cache['seq']<cpu['seq']<copy['seq']<binds[0]['seq']<x['seq']
    assert snap['buffer']==copy['buffer']==binds[0]['buffer']==x['buffer'] and snap['offset']==copy['offset']==binds[0]['offset']==x['offset']
    assert '_Tghz' in x['pipeline'] and x['edrSnapshot']['hex']=='003c' and x['binding2Prefix']['hex']=='0000'
    assert set(x['resourceInfo'])=={'t3'} and set(x['textures'])=={'t3'}
    res=x['resourceInfo']['t3'];assert res['pointer']==x['textures']['t3'] and res['pixelFormat']==80 and res['storageMode']==2
    prev=[e for e in ev if e['stage']=='texture' and e['seq']<x['seq'] and e.get('encoder')==x['encoder'] and e.get('index')==3]
    assert prev and prev[-1]["texture"]==res["pointer"]
    def bound(index):
     b=None
     for e in ev:
      if e['seq']>=x['seq']:break
      if e.get('encoder')!=x['encoder'] or e.get('index')!=index:continue
      if e['stage']=='buffer':b=(e['buffer'],e['offset'])
      if e['stage']=='offset':
       assert b is not None;b=(b[0],e['offset'])
     return b
    assert bound(1)==(snap['buffer'],snap['offset'])
    for index,field in [(2,'binding2Prefix'),(6,'edrSnapshot')]:
     q=x[field];assert bound(index)==(q['buffer'],q['offset']) and sha(bytes.fromhex(q['hex']))==q['sha256']
    assert res['mipmapLevelCount'] in (2,3) and wh_valid(res)
    pipeline=[e for e in ev if e['stage']=='pipeline' and e['seq']<x['seq'] and e.get('encoder')==x['encoder']]
    assert pipeline and pipeline[-1]['label']==x['pipeline']
    wh=[res['width'],res['height']];assert dims is None or dims==wh;dims=wh
    pred=bytearray(264)
    r=F(max(.01,entry['corner']))
    ext=[F(width/2),F(height/2)]
    lanes=[1,1] if entry['corner']==0 else [F(min(1,max(0,F(v+v)*(-1.4457785175867517)/(r*1.528665)+2.8915570351735034))) for v in ext]
    pred[:48]=struct.pack('<12f',*ext,mode,0,1,0,0,1,*lanes,r,0)
    def setf(off,val):pred[48+off:52+off]=w(val)
    def seth(off,val):pred[48+off:50+off]=struct.pack('<e',F(val))
    for i,v in enumerate([a*sc/wh[0],-c0*sc/wh[0],b*sc/wh[1],-d*sc/wh[1]]):setf(i*4,v if v else 0)
    for off,name in [(16,'InnerRefractionAmount'),(24,'OuterRefractionAmount'),(32,'RefractionDistance0'),(36,'RefractionDistance1'),(48,'BleedAmount'),(56,'ShadowAmount'),(152,'ShadowVibrancyContribution')]:setf(off,expected[name])
    for off,name in [(20,'InnerRefractionHeight'),(28,'OuterRefractionHeight'),(52,'BleedHeight'),(60,'ShadowHeight'),(76,'ShadowRadius')]:setf(off,inv(expected[name]))
    for off,v in [(40,F(F(radius)*factor)),(44,0),(64,0),(68,-8),(72,0),(156,shadow[3][3])]:setf(off,v)
    for off,params in [(80,face),(104,bleed),(128,shadow)]:
     v=matrix(*params)
     for j,i in enumerate([0,1,2,4,5,6,7,9,10,11,12,14]):seth(off+2*j,v[i])
    for off,v in [(160,1),(176,1),(182,1),(184,1 if expected['BleedDarkenBlend'] else -1),(186,0 if expected['BleedDarkenBlend'] else 1),(200,1),(204,1),(208,1)]:seth(off,v)
    assert bytes(pred)==raw,(group,k,mode,[i for i in range(264) if pred[i]!=raw[i]])
    hexes.append(raw.hex());counts['allDraws']+=1;counts['allBytes']+=264
    if group!='repeat':counts['distinctCaseDraws']+=1;counts['distinctCaseBytes']+=264
   if group!='repeat':
    case=dict(id=entry['id'],style=entry['style'],scheme='dark' if dark else 'light',rect=entry['rect'],cornerRadius=entry['corner'],readbackAffine=entry['affine'],sourceDimensions=dims,selectedSurfaceScale=sc,edrWord=15360,clampWord=15360,appearance='settled-inactive',shadowFillAlpha=shadow[3][3] if not regular and not dark else None,hex=hexes)
    cases.append(case)
   else:assert hexes==cases[k]['hex']
 source=load(D/'oracle-sources.json')
 for row in source['records']:assert sha((D/row['path']).read_bytes())==row['sha256']
 fg=load(D/'foreground_sdf_direct_nonvacuous.json');gen=runpy.run_path(str(D/'foreground_sdf_direct_inputs.py'))['inputs']
 assert fg['target']=={'build':'25F80','device':'Apple M2','gpu':'G14G'} and fg['repeat_run_byte_identical'] and fg['nonvacuous']
 hashes=set()
 for r in fg['runs']:
  tex,u,h=gen(r['mode'],r['seed']);assert [sha(x) for x in [tex,u,h]]==[r[k] for k in ['texture_sha256','uniform_sha256','edr_scale_sha256']]
  path=r.get('retained_output')
  if path:assert sha(lzma.decompress((D/Path(path).name).read_bytes()))==r['output_sha256']
  hashes.add(r['output_sha256'])
 assert len(hashes)==9 and len(fg['runs'])==18
 archive=fg['executed_pipeline_archive'];raw=lzma.decompress((D/Path(archive['path']).name).read_bytes())
 assert sha(raw)==archive['sha256'] and sha(raw[archive['retained_native_text_offset']:archive['retained_native_text_offset']+archive['text_bytes']])==archive['retained_native_text_sha256']
 direct=json.loads(lzma.decompress((D/'direct_execution.json.xz').read_bytes()))
 variants=collections.Counter(r['fragment'] for r in direct['rows'] if r.get('apple_fragment') and r.get('pipeline_created')==1 and r.get('command_status')==4 and r.get('changed_from_preclear'))
 assert variants=={'glass_background_sdf_lph':37,'glass_background_lph':16,'glass_background_no_bleed_lph':16,'glass_background_sdf_no_bleed_lph':4}
 receipt={'target':'25F80 Apple M2 G14G','counts':dict(counts),'distinctDescriptors':len(cases),'foregroundDirectRuns':len(fg['runs']),'foregroundDistinctOutputs':len(hashes),'nonvacuousDirectBackgroundRows':dict(variants),'scope':'Exact finite independent analytic inactive producer and driver bytes; private source contents and upstream cache selection not joined; foreground/direct background execution are explicit diagnostic inputs, not live automatic producers. Repeat extra upstream checkpoints absent.'}
 ts=''.join(' '.join([r['id'],r['style'],r['scheme'],*[str(v) for v in r['rect']],str(r['cornerRadius']),*[str(v) for v in r['readbackAffine']],str(r['selectedSurfaceScale']),*[str(v) for v in r['sourceDimensions']],str(r['shadowFillAlpha'] or -1),*r['hex']])+'\n' for r in cases)
 outputs={'cases.json':json.dumps(cases,indent=2)+'\n','cases.tsv':ts,'receipt.json':json.dumps(receipt,indent=2)+'\n'}
 for path,contents in outputs.items():
  if write:(D/path).write_text(contents)
  else:assert (D/path).read_text()==contents,path
 print(json.dumps(receipt))
if __name__=='__main__':
 import sys
 main('--write' in sys.argv)

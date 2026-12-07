"""Independent prospective Pass 22 descriptor/wrapper -> optical frame controls.
Public native animation observations qualify the solver, not the physical
graph clock. The original-source optical prediction never reads native attachments.
"""
import collections,copy,gzip,hashlib,json,math,random,sys
from pathlib import Path
import importlib.util
_spec=importlib.util.spec_from_file_location("old_temporal",Path(__file__).with_name("replay.py"))
old=importlib.util.module_from_spec(_spec);_spec.loader.exec_module(old)
ROOT=old.ROOT
E=ROOT/'evidence/qualification/native-animation-strengthening-v1'
strength=old.load('strength',ROOT/'native/verify-native-animation-strengthening.py')
directed=old.load('directed',ROOT/'native/verify-native-animation-transcendentals.py')
D,W=strength.D,strength.W
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def descriptor(d):
 k,p,ws=strength.desc_parts(d)
 out=dict(kind=k,wrappers=[dict(kind=a,**({'count':b[0],'autoreverses':b[1]} if a=='repeat' else {'value':b})) for a,b in ws])
 if k=='spring':out['parameters']=dict(zip(['response','dampingFraction','blendDuration'],p))
 if k=='interpolating':out['parameters']=dict(zip(['mass','stiffness','damping','initialVelocity'],p))
 if k=='cubic':out.update(coefficients=list(p[:6]),duration=p[6])
 if k=='circular':out.update(curve=['','in','out','inOut'][p[0]],duration=p[1])
 return out
def contexts():
 # Discovery and independent held-out mounted families; the animation
 # object selected at the actual leaf is used as the descriptor input.
 for file,kind in [('tx-a.jsonl','default'),('tx-held-a.jsonl','spring'),('tx-held-a.jsonl','cubic'),('tx-a.jsonl','circular'),('tx-held-a.jsonl','interpolating')]:
  for r in strength.row_json(E/file):
   if r.get('stage')=='glass-leaf' and r['descriptor']['kind']==kind:
    row=next(x for x in r['rows'] if D(x['target'])>0)
    yield file,r['label'],r['descriptor'],D(row['target']),row['samples'];break
  else:raise AssertionError(kind)
 for file,name in [('wrapper-a.jsonl','base'),('held-a.jsonl','reverse'),('wrapper-a.jsonl','repeatLogical')]:
  r=next(r for r in strength.row_json(E/file) if r['name']==name and D(r['target'])>0)
  d=dict(kind='interpolating',parameters=r['parameters'],wrappers=[dict(kind=k,**({'count':v[0],'autoreverses':v[1]} if k=='repeat' else {'value':W(v)})) for k,v in strength.WRAPPERS[name]])
  yield file,name,d,D(r['target']),r['rows']
def states(d,target,rows):
 k,p,ws=strength.desc_parts(d)
 spring=strength.fluid.zero(1);start=0.;cycle=0;logical=False
 if k=='cubic':controls=strength.invert(p[:6])
 if k=='interpolating':w,z,a,end=directed.parameters(*p)
 for row in rows:
  t=D(row['t']);ct=t;times=[];prev=logical
  for kind,v in reversed(ws):
   times.insert(0,ct)
   if kind=='delay':ct=max(0.,ct-v)
   elif kind=='speed':ct*=v
   elif kind=='repeat':ct-=start
  assert ct>=0
  velocity=None
  if k in ('spring','default'):
   spring,done=strength.fluid.advance((*spring[:-1],logical),[target],*p,ct,'double')
   child=None if done else spring[0][0];logical=spring[-1];velocity=spring[1][0]
  elif k=='interpolating':
   assert not (0<z<1 and abs(ct-end)<=16*2**-52*max(1.,abs(end)))
   done=ct>=end;child=None if done else target*directed.factor(w,z,a,p[3],ct)
   logical=logical or (not done and ct>=2*math.pi/directed.sqrt(p[1]))
  elif k=='cubic':
   child=None if ct>p[-1] else target*strength.cubic.curve(controls,ct/p[-1])[0]
  else:
   if ct>p[1]:child=None
   else:
    f,v=strength.analytic.circle(int(p[0]),max(0.,min(1.,ct/p[1])))
    child=target*f;velocity=(target/p[1])*v
  position=child;ns=start;nc=cycle;reset=False
  for (kind,v),t0 in zip(ws,times):
   if kind=='logical':logical=prev or t0>=v
   if kind=='repeat':
    reverse=v[1] and cycle%2==1
    if position is None:
     ns=t0;nc=cycle+1;reset=True
     if v[0] is None or nc<max(1,v[0]):position=0. if reverse else target
    elif reverse:position=target-position
  start,cycle=ns,nc
  if reset and position is not None:spring=strength.fluid.zero(1)
  if ws:velocity=None
  singular=velocity is not None and not math.isfinite(velocity)
  velocity=None if singular else velocity
  # Native solver readbacks are a check, never the source of prediction.
  assert (position is None)==(row['p'] is None) and logical==row['logical']
  if position is not None:
   if k=='interpolating':strength.close(position,D(row['p']))
   else:assert W(position)==row['p']
  assert (velocity is None)==(strength.native_words(row['v'])=='-')
  if velocity is not None:assert W(velocity)==row['v']
  yield dict(time=t,position=W(target if position is None else 0.+position),logical=logical,finished=position is None,cycle=cycle,repeatStart=W(start),sample=dict(animationID='a',time=W(t),childTime=W(ct),childPosition=None if child is None else W(child),sampledPosition=None if position is None else W(position),velocity=None if velocity is None else W(velocity),singular=singular,analytic=k=='interpolating'))
  if position is None:break
def generate():
 templates,_,_,_=old.generate()
 seqs=[];cases=[];mips={};src={}
 for i,(file,label,d,target,rows) in enumerate(contexts()):
  name=f'pass22-{i}';q=copy.deepcopy(templates[i]);q['name']=name
  q['tracks']=[t for t in q['tracks'] if t['kind']!='sdfX']
  q['descriptorSource']=dict(file=file,label=label,descriptor=d)
  rng=random.Random(22022026+i*109)
  def pixels(w,h):
   out=[]
   for _ in range(w*h):
    a=rng.choice([.25,.5,.75,1.]);out.extend(old.bits(x*a) for x in [rng.randrange(1,25)/32,rng.randrange(1,25)/32,rng.randrange(1,25)/32,1.])
   return out
  q['sources']=[name+'-s0',name+'-s1'];q['initials']=[pixels(64,4),pixels(64,4)];q['frames']=[]
  for n in q['sources']:
   src[n+'.bin']=old.raw(pixels(32,32));mips[n]=dict(name=n,width=32,height=32,mipWidth=16,mipHeight=16,base=[0,0],limits=[0,0,31,31],noBase=False,source=n+'.bin')
  for j,f in enumerate(states(d,target,rows)):
   g=j//3;f.update(name=f'{name}-f{j}',generation=g,visit=None)
   if j==0:
    f['visit']=dict(eventID=1,root=dict(animation='a',disablesAnimations=False),target=target,operations=[dict(kind='checkpoint'),dict(kind='implicit',animation='b',value='0'),dict(kind='checkpoint')],animations=[dict(id=x,descriptor=descriptor(d)) for x in ('a','b')],merge=False)
   stages=copy.deepcopy(q['stages']);p=max(0.,min(1.,D(f['position'])))
   for tr in q['tracks']:
    stages[tr['stage']][tr['kind']]=old.h(tr['from']+(tr['to']-tr['from'])*p)
   cases.append(dict(name=f['name'],initial=q['initials'][g%2],stages=stages,sources=[q['sources'][g%2]],width=64,height=4));q['frames'].append(f)
  seqs.append(q)
 return seqs,cases,mips,src
def main():
 seqs,cases,mips,src=generate()
 if '--prepare' in sys.argv:
  p=Path(sys.argv[-1]);p.mkdir(exist_ok=True)
  for n,b in src.items():(p/n).write_bytes(b)
  (p/'cases.json').write_text(json.dumps(cases,separators=(',',':')))
  print('prepared',len(cases),'frames');return
 capture='--capture' in sys.argv;roots=list(map(Path,sys.argv[-2:])) if capture else None
 archive=None if capture else json.loads(gzip.decompress((E/'frames-native.json.gz').read_bytes()))
 results=[];fixtures=[];stats=collections.Counter()
 for c in cases:
  n=c['name'];exp,cap=old.fb.expected(c,mips,src);original=old.predict(mips[c['sources'][0]],src[c['sources'][0]+'.bin'])
  if capture:
   def read(p):
    a,b=[(r/n/p).read_bytes() for r in roots];assert a==b,(n,p);return a.hex()
   r=dict(name=n,stages=[read(f'stage-{i}.bin') for i in range(len(exp))],original=[read(f'original-0-{i}.bin') for i in range(3)],captures={str(i):[read(f'capture-{i}-{j}.bin') for j in range(3)] for i in cap})
  else:r=archive[len(results)];assert r['name']==n
  results.append(r)
  for kind,expected,observed in [('attachment',exp,r['stages']),('original',original,r['original'])]+[('recapture',v,r['captures'][str(i)]) for i,v in cap.items()]:
   for a,b in zip(expected,observed,strict=True):
    assert old.raw(a).hex()==b,(n,kind);stats[kind+'Words']+=len(a)
  fixtures.append(dict(name=n,stages=[old.raw(a).hex() for a in exp]))
 fixture=dict(sequences=seqs,sourceWords={k[:-4]:old.words(v) for k,v in src.items()},expected=fixtures)
 data=json.dumps(fixture,separators=(',',':')).encode()+b'\n'
 expected={f['name']:f['stages'] for f in fixtures};tsv=[]
 for q in seqs:
  tsv.append(['Q',q['name']])
  for j,n in enumerate(q['sources']):tsv.append(['I',j,old.raw(q['initials'][j]).hex(),src[n+'.bin'].hex()])
  for st in q['stages']:
   v=st['vertices'];tsv.append(['S',st['kind'],st['uniform'],st['edr'],int(st['bleed']),v[4],v[5],v[12],v[21],*st['scissor'],st.get('coverage',1),st['prefix'][4],st['prefix'][6],*(st.get('captureBase',['-','-']))])
  for tr in q['tracks']:tsv.append(['T',tr['stage'],tr['kind'],tr['from'],tr['to']])
  for f in q['frames']:
   r=['F',f['name'],f['time'],f['generation'],f['position'],int(f['logical']),int(f['finished']),f['cycle'],f['repeatStart']]
   if f['visit'] is None:r+=['-']
   else:
    token='observed|'+strength.desc_token(q['descriptorSource']['descriptor'])
    r += [1,f['visit']['target'],'a',0,'0','none',0,token,token]
   tsv.append(r)
   h=f['sample'];tsv.append(['H',h['animationID'],h['time'],h['childTime'],h['childPosition'] or '-',h['sampledPosition'] or '-',h['velocity'] or '-',int(h['singular']),int(h['analytic'])])
   for b in expected[f['name']]:tsv.append(['A',b])
 tsvdata=''.join('\t'.join(map(str,x))+'\n' for x in tsv).encode()
 sources=[Path(__file__),ROOT/'native/temporal-frame-v1/replay.py',ROOT/'native/temporal-frame-v1/Probe.swift',ROOT/'native/spatial-frame-v1/Capture.m',ROOT/'native/spatial-frame-v1/Capture.h',ROOT/'native/verify-native-animation-strengthening.py',ROOT/'native/verify-native-animation-transcendentals.py']+[E/f for f in sorted(set(q['descriptorSource']['file'] for q in seqs))]
 receipt=dict(frames=len(cases),sequences=len(seqs),stats=dict(stats),fixtureSHA256=hashlib.sha256(data).hexdigest(),tsvSHA256=hashlib.sha256(tsvdata).hexdigest(),sourceSHA256={str(p.relative_to(ROOT)):digest(p) for p in sources},scope='Prospective explicit observed public descriptor and admitted child clocks; independently computed scalar/wrapper state and original-source optical attachments; two owned Metal repeats. Authored scalar coverage/EDR projection only, not automatic mounted optical parameter or physical clock selection.')
 if capture:
  (E/'frames-native.json.gz').write_bytes(gzip.compress(json.dumps(results,separators=(',',':')).encode(),mtime=0))
  (E/'frames.json').write_bytes(data);(E/'frames.tsv').write_bytes(tsvdata);(E/'frames-receipt.json').write_text(json.dumps(receipt,indent=2)+'\n')
 else:
  assert (E/'frames.json').read_bytes()==data and (E/'frames.tsv').read_bytes()==tsvdata
  assert json.loads((E/'frames-receipt.json').read_text())==receipt
 print(json.dumps(receipt))
if __name__=='__main__':main()

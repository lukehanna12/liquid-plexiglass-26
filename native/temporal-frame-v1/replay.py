"""Prospective explicit resolved-time -> independently generated operands ->
owned direct native Metal stages. The Python prediction never consumes a
captured intermediate, previous output, or native presentation timestamp."""
import sys,math,json,struct,hashlib,gzip,random,collections,importlib.util,copy
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
E=ROOT/'evidence/qualification/native-temporal-frame-v1'
sys.path.insert(0,str(ROOT/'native/spatial-frame-v1'))
import feedback as fb
from spatial_replay import raw,words,predict,bg,fg
# Independent timing arithmetic from previously qualified CPU verifiers.
def load(name,path):
 spec=importlib.util.spec_from_file_location(name,path);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m
spring=load('spring',ROOT/'native/verify-native-spring-batch.py')
cubic=load('cubic',ROOT/'native/verify-native-cubic-timing.py')
circular=load('circular',ROOT/'native/verify-native-circular-analytic.py')
W=spring.W
def word(x):return struct.pack('<e',x)
def h(x):return struct.unpack('<e',word(x))[0]
def bits(x):return struct.unpack('<H',word(x))[0]
def params(a):p=a['parameters'];return p['response'],p['dampingFraction'],p['blendDuration']
def zero(v=0):return dict(time=0.,position=v,target=v,origin=v,start=0.,logical=False,done=True,animation=None,values=[],event=0,cycle=0,repeatStart=0.,spring=spring.zero(1))
def sample(s,t):
 s=dict(s,time=t)
 if s['done']:return s
 a=s['animation'];ws=a.get('wrappers',[]);elapsed=t-s['start'];ct=elapsed;times=[]
 for w in reversed(ws):
  times.insert(0,ct)
  if w['kind']=='delay':ct=max(0.,ct-w['value'])
  if w['kind']=='speed':ct*=w['value']
  if w['kind']=='repeat':ct-=s['repeatStart']
 absolute=a['kind']=='spring' and not ws;goal=s['target'] if absolute else s['target']-s['origin']
 logical=s['logical']
 if a['kind']=='spring':
  ss=(*s['spring'][:-1],logical);ss,done=spring.advance(ss,[goal],*params(a),ct,'double');s['spring']=ss
  p=None if done else ss[0][0];logical=ss[-1]
 else:
  duration=a['duration']
  p=None if ct>duration else goal*(cubic.curve(a['controls'],ct/duration)[0] if a['kind']=='cubic' else circular.circle({'in':1,'out':2,'inOut':3}[a['curve']],max(0,min(1,ct/duration)))[0])
 cycle=s['cycle'];start=s['repeatStart'];reset=False
 for w,t0 in zip(ws,times):
  if w['kind']=='logical':logical=s['logical'] or t0>=w['value']
  if w['kind']=='repeat':
   reverse=w['autoreverses'] and s['cycle']%2==1
   if p is None:
    cycle=s['cycle']+1;start=t0;reset=True
    if w['count'] is None or cycle<max(1,w['count']):p=0. if reverse else goal
   elif reverse:p=goal-p
 if reset and p is not None:s['spring']=spring.zero(1)
 s.update(position=s['target'] if p is None else p if absolute else s['origin']+p,done=p is None,logical=logical,cycle=cycle,repeatStart=start)
 return s
def step(s,t,v):
 if v is None:return sample(s,t)
 root=v['root'];animation=root['animation'];disabled=root['disablesAnimations'];vs=[];checkpoints=[]
 for o in v['operations']:
  k=o['kind']
  if k=='checkpoint':checkpoints.append(animation)
  elif k=='implicit':
   changed=bool(s['values']) and s['values'][len(vs)]!=o['value'];vs.append(o['value'])
   if changed and not disabled:animation=o['animation']
  elif k=='explicit':animation=o['animation']
  elif k=='disable':disabled=o['value']
 selected=checkpoints[-1]
 target=v['target']
 if target==s['target']:return dict(s if t==s['time'] else sample(s,t),values=vs,event=v['eventID'])
 a=None if selected is None else next(x['animation'] for x in v['animations'] if x['id']==selected)
 if v.get('merge',False):
  ss=spring.merge(s['spring'],[s['target']],params(s['animation']),params(a),t-s['start'],'double')
  return dict(s,time=t,position=ss[0][0],target=target,animation=a,spring=ss,logical=ss[-1],done=False,values=vs,event=v['eventID'])
 old=s if t==s["time"] else sample(s,t)
 if a is None:return dict(zero(target),time=t,start=t,values=vs,event=v['eventID'])
 ss=spring.zero(1)
 if a['kind']=='spring' and not a.get('wrappers'):ss=([old['position']],*ss[1:])
 new=dict(old,time=t,start=t,target=target,origin=old['position'],animation=a,done=False,logical=False,cycle=0,repeatStart=0.,spring=ss,values=vs,event=v['eventID'])
 return sample(new,t)
def specs(i):
 a=dict(kind='cubic',controls=[0,0,1,1],duration=.5,wrappers=[])
 if i%4==0:a['wrappers']=[dict(kind='delay',value=.0625),dict(kind='speed',value=2.),dict(kind='logical',value=.125)]
 if i%4==1:a['wrappers']=[dict(kind='repeat',count=2,autoreverses=True),dict(kind='repeat',count=3,autoreverses=False),dict(kind='logical',value=.125)]
 if i%4==2:a=dict(kind='circular',curve='inOut',duration=.5,wrappers=[dict(kind='delay',value=.03125),dict(kind='logical',value=.25)])
 if i%4==3:a=dict(kind='spring',parameters=dict(response=.5,dampingFraction=.8,blendDuration=.1),wrappers=[])
 b=dict(kind='spring',parameters=dict(response=.35,dampingFraction=1.,blendDuration=.125),wrappers=[]) if i%4==3 else dict(kind='cubic',controls=[0,0,1,1],duration=.25,wrappers=[])
 return a,b
def visit(i,event,target,token,root='a',override=None,disabled=False,merge=False):
 a,b=specs(i)
 ops=[dict(kind='checkpoint'),dict(kind='implicit',animation='b',value=str(token))]
 if override is not None:ops.append(dict(kind='explicit',animation=None if override=='nil' else override))
 ops.append(dict(kind='checkpoint'))
 return dict(eventID=event,root=dict(animation=root,disablesAnimations=disabled),target=target,operations=ops,animations=[dict(id='a',animation=a),dict(id='b',animation=b)],merge=merge)
def generate():
 base,_,_=fb.generate();sequences=[];cases=[];source_bytes={};mips={};expected_states={}
 for i in range(8):
  rng=random.Random(0x6873e1+i*99991);name=f'seq-{i}'
  def pixels(w,ht):
   out=[]
   for y in range(ht):
    for x in range(w):
     a=rng.choice([.25,.5,.75,1.]);out.extend(bits(z*a) for z in [rng.randrange(1,25)/32,rng.randrange(1,25)/32,rng.randrange(1,25)/32,1.])
   return out
  src_names=[name+'-source0',name+'-source1'];initials=[pixels(64,4),pixels(64,4)]
  for src in src_names:
   source_bytes[src+'.bin']=raw(pixels(32,32));mips[src]=dict(name=src,width=32,height=32,mipWidth=16,mipHeight=16,base=[0,0],limits=[0,0,31,31],noBase=False,source=src+'.bin')
  # Independently authored source and initial words, admitted Pass 20B
  # optical templates as raw binding inputs only; never captured outputs.
  first=copy.deepcopy(next(s for s in base[i+1]['stages'] if s['kind']=='background'))
  first.pop('captureBase',None);first['source']=0
  appearance=copy.deepcopy(next(s for s in base[i+1]['stages'] if s['kind'] in ('vibrant','backdrop')))
  second=copy.deepcopy(next(s for s in base[i+1]['stages'] if s['kind']=='foreground'))
  second['captureBase']=[(i%5)-2,0]
  mask=copy.deepcopy(next(s for s in base[(i*2)%len(base)]['stages'] if s['kind']=='mask'))
  stages=[first,appearance,second,mask]
  tracks=[dict(stage=0,kind='edr',from_=1.,to=2.),dict(stage=1,kind='coverage',from_=.25,to=.875),dict(stage=3,kind='coverage',from_=.5,to=1.)]
  if i%4==0:tracks.append(dict(stage=0,kind='sdfX',from_=0.,to=.5))
  for tr in tracks:tr['from']=tr.pop('from_')
  a,b=specs(i);steps=[
   (0.,0,visit(i,1,1.,0)),(.0625,0,None),(.125,0,None),(.125,1,visit(i,0,1.,0,root=None)),(.25,1,None),
   (.75,1,None),(1.375,2,None)]
  # Separate retarget sequences before normal completion, plus disabled
  # implicit override and same-target default replay. For geometry keep
  # all sampled local clocks dyadic and compatible with the strip ABI.
  if i%4==3:steps=[(0.,0,visit(i,1,1.,0)),(.046875,0,None),(.09375,1,visit(i,2,.25,1,root='b',merge=True)),(.125,1,visit(i,0,.25,1,root=None)),(.21875,1,None),(1.5,2,None),(1.5625,2,None)]
  elif i%4==2:steps=[(0.,0,visit(i,1,1.,0)),(.09375,0,None),(.15625,1,visit(i,2,.25,1,root='a',disabled=True,override='b')), (.15625,1,visit(i,0,.25,1,root=None)),(.25,1,None),(.5625,2,None),(.75,2,visit(i,3,.75,2,root=None,override='nil'))]
  # Registration-sensitive unmarked scheduling is tested separately; the
  # explicit visit marker here is never interpreted as physical identity.
  s=zero();rows=[]
  for j,(t,g,v) in enumerate(steps):
   s=step(s,t,v);p=max(0,min(1,s['position']));actual=copy.deepcopy(stages)
   for tr in tracks:
    x=tr['from']+(tr['to']-tr['from'])*p;stage=actual[tr['stage']]
    if tr['kind']=='coverage':stage['coverage']=h(x)
    elif tr['kind']=='edr':stage['edr']=h(x)
    else:
     for k in range(4):stage['vertices'][k*8+4]+=x
   n=f'{name}-f{j}';src=src_names[g%2];initial=initials[g%2]
   cases.append(dict(name=n,initial=initial,stages=actual,sources=[src],width=64,height=4))
   rows.append(dict(name=n,time=t,generation=g,visit=v,position=W(s['position']),logical=s['logical'],finished=s['done'],cycle=s['cycle'],repeatStart=W(s['repeatStart'])))
  sequences.append(dict(name=name,initials=initials,sources=src_names,stages=stages,tracks=tracks,frames=rows))
 return sequences,cases,mips,source_bytes
def main():
 seq,cases,mips,src=generate()
 if '--prepare' in sys.argv:
  p=Path(sys.argv[-1]);p.mkdir(exist_ok=True)
  for n,b in src.items():(p/n).write_bytes(b)
  (p/'cases.json').write_text(json.dumps(cases,separators=(',',':')))
  print('prepared',len(cases),'frames');return
 capture='--capture' in sys.argv
 rows=[];stats=collections.Counter();res=[];fixtures=[]
 roots=list(map(Path,sys.argv[-2:])) if capture else None
 archive=None if capture else json.loads(gzip.decompress((E/'native.json.gz').read_bytes()))
 for c in cases:
  n=c['name'];exp,cap=fb.expected(c,mips,src)
  expected_original=predict(mips[c['sources'][0]],src[c['sources'][0]+'.bin'])
  if capture:
   def read(file):
    a,b=[(p/n/file).read_bytes() for p in roots];assert a==b,(n,file);return a.hex()
   r=dict(name=n,stages=[read(f'stage-{i}.bin') for i in range(len(exp))],original=[read(f'original-0-{i}.bin') for i in range(3)],captures={str(i):[read(f'capture-{i}-{j}.bin') for j in range(3)] for i in cap})
   rows.append(r)
  else:r=archive[len(rows)];assert r['name']==n;rows.append(r)
  for family,generated,native in [('attachment',exp,r['stages']),('original',expected_original,r['original'])]+[('recapture',v,r['captures'][str(i)]) for i,v in cap.items()]:
   for j,(a,b) in enumerate(zip(generated,native,strict=True)):
    got=words(bytes.fromhex(b));assert len(a)==len(got)
    mismatch=[(k,x,y) for k,(x,y) in enumerate(zip(a,got)) if x!=y]
    stats[family+'Words']+=len(a);stats[family+'Exact']+=len(a)-len(mismatch)
    if mismatch:res.append([n,family,j,len(mismatch),mismatch[:8]])
  fixtures.append(dict(name=n,stages=[raw(a).hex() for a in exp]))
 # All runtime expectations derived from independent Python, never native words.
 out=dict(sequences=seq,sourceWords={k[:-4]:words(v) for k,v in src.items()},expected=fixtures)
 text=json.dumps(out,separators=(',',':')).encode()+b'\n'
 def anim(a):
  k=a['kind'];params=':'.join(map(str,a['controls']+[a['duration']])) if k=='cubic' else a['curve']+':'+str(a['duration']) if k=='circular' else ':'.join(map(str,globals()['params'](a)))
  ws=[]
  for w in a.get('wrappers',[]):
   ws.append('r:'+('-' if w['count'] is None else str(w['count']))+':'+str(int(w['autoreverses'])) if w['kind']=='repeat' else w['kind']+':'+str(w['value']))
  return k+':'+params+';'+(','.join(ws) or '-')
 def token(a):return '-' if a is None else a
 tsv=[];expected={f['name']:f['stages'] for f in fixtures}
 for q in seq:
  tsv.append(['Q',q['name']])
  for j,n in enumerate(q['sources']):tsv.append(['I',j,raw(q['initials'][j]).hex(),src[n+'.bin'].hex()])
  for st in q['stages']:
   v=st['vertices'];tsv.append(['S',st['kind'],st['uniform'],st['edr'],int(st['bleed']),v[4],v[5],v[12],v[21],*st['scissor'],st.get('coverage',1),st['prefix'][4],st['prefix'][6],*(st.get('captureBase',['-','-']))])
  for tr in q['tracks']:tsv.append(['T',tr['stage'],tr['kind'],tr['from'],tr['to']])
  for f in q['frames']:
   v=f['visit'];r=['F',f['name'],f['time'],f['generation'],f['position'],int(f['logical']),int(f['finished']),f['cycle'],f['repeatStart']]
   if v is None:r+=['-']
   else:
    op=v['operations'];r += [v['eventID'],v['target'],token(v['root']['animation']),int(v['root']['disablesAnimations']),op[1]['value'],token(op[2]['animation']) if len(op)==4 else 'none',int(v['merge']),*(anim(x['animation']) for x in v['animations'])]
   tsv.append(r)
   for b in expected[f['name']]:tsv.append(['A',b])
 tsvbytes=''.join('\t'.join(map(str,r))+'\n' for r in tsv).encode()
 receipt=dict(tsvSHA256=hashlib.sha256(tsvbytes).hexdigest(),sourceSHA256={str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in [Path(__file__),ROOT/'native/temporal-frame-v1/Probe.swift',ROOT/'native/spatial-frame-v1/Capture.m',ROOT/'native/spatial-frame-v1/Capture.h']},frames=len(cases),sequences=len(seq),stats=dict(stats),residuals=res,fixtureSHA256=hashlib.sha256(text).hexdigest(),scope='Prospective resolved elapsed/explicit transaction/solver composition, authored projection into logical strip, half EDR and coverage; independently generated original mips and current attachment recapture; actual owned native Metal draws repeated twice. Not mounted physical clock, private material selection, or cross-frame allocation proof.')
 if capture:
  (E/'native.json.gz').write_bytes(gzip.compress(json.dumps(rows,separators=(',',':')).encode(),mtime=0))
  (E/'fixture.json').write_bytes(text);(E/'fixture.tsv').write_bytes(tsvbytes);(E/'receipt.json').write_text(json.dumps(receipt,indent=2)+'\n')
 else:
  assert (E/'fixture.json').read_bytes()==text and (E/'fixture.tsv').read_bytes()==tsvbytes
  assert json.loads((E/'receipt.json').read_text())==receipt
 print(json.dumps(receipt));assert not res
if __name__=='__main__':main()

import sys
#!/usr/bin/env python3
from pathlib import Path
import sys,json,gzip,struct,collections,subprocess,os,copy,math,itertools,traceback,inspect
W=Path(sys.argv[1]).resolve();R=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(R/'native/spatial-frame-v1'))
import density as D,feedback as F
h,f,word,val=F.h,F.f,F.word,F.val
def run():
 cs,_,_=D.cases()
 t=next(c for c in cs if c['name']=='discovery-feedback-3-density4')
 s=t['stages'][0];assert s['kind']=='foreground'
 out=W/'coverage';out.mkdir()
 root=out/'input';root.mkdir()
 cases=[]
 # Constant-alpha controls isolate coverage from spatial variation and aberration.
 # Dyadic signed phase steps bracketing exact zero, independent of readback.
 alpha=[(i*31+29)/512 for i in range(16)]
 shifts=[-4,-2,-1,0,1,2,4]
 for j,a in enumerate(alpha):
  n=f'constant-{j}';p=root/n;p.mkdir()
  for k in range(3):(p/f'level-{k}.bin').write_bytes(F.raw([word(a/4),word(a/2),word(a*3/4),word(a)]*((32>>k)**2)))
  for d in shifts:
   st=copy.deepcopy(s);st['captureBase']=None;st['scissor']=[126,0,7,16];st['edr']=1
   u=bytearray.fromhex(st['uniform'])
   for offset in (64,76,112,116):struct.pack_into('<f',u,offset,0)
   st['uniform']=u.hex()
   for k in range(4):st['vertices'][8*k+4]=f(st['vertices'][8*k+4]+d*2**-19)
   cases.append(dict(name=f'coverage-{j}-{d}',initial=[0]*(256*16*4),stages=[st],sources=[n],width=256,height=16,alpha=a,shift=d))
 (out/'cases.json').write_text(json.dumps(cases,separators=(',',':')))
 for rep in 'ab':
  r=subprocess.run([str(W/'probe'),str(out/'cases.json'),str(root),str(out/rep)],capture_output=True,text=True)
  print(rep,r.returncode,r.stdout[-1000:],r.stderr[-1000:],flush=True);assert r.returncode==0
 # Enumerate independent algebraic precision hypotheses, not fitted coefficients.
 ffma=lambda x,y,z:f(math.fma(x,y,z))
 k=f(4*1.5286649465560913);aa=f(1.5286649465560913);bb=f(-.5286650061607361);cc=f(.6541655659675598);dd=f(.3458344340324402)
 def dist(raw,mode):
  n=max(0,f(f(raw+k)/k)) if mode[0]==0 else max(0,f(f(raw+k)*f(1/k)))
  q=max(0,f(f(n*aa)+bb)) if mode[1]==0 else max(0,ffma(n,aa,bb))
  if mode[2]==0:z=h(f(f(f(q*cc)+dd)-1))
  elif mode[2]==1:z=h(f(ffma(q,cc,dd)-1))
  elif mode[2]==2:z=h(ffma(q,cc,f(dd-1)))
  else:z=h(f(f(q-1)*cc))
  return h(h(min(0,f(raw+4)))+h(f(k*z)))
 def raw(s,x,mode):
  a,b=s['vertices'][4],s['vertices'][12];t=f((x+.5)/256)
  if mode==0:return f(a+(b-a)*t-24)
  if mode==1:return f(f(a+f(f(b-a)*t))-24)
  if mode==2:return f(ffma(f(b-a),t,a)-24)
  if mode==3:return f(f(f(a*f(1-t))+f(b*t))-24)
  if mode==4:return ffma(f(b-a),t,f(a-24))
  return f(f(f(a-24)*f(1-t))+f(f(b-24)*t))
 modes=[(p,n,q,z) for p,n,q,z in itertools.product(range(6),range(2),range(2),range(4))]
 counts=collections.defaultdict(collections.Counter);rows=[]
 for c in cases:
  name=c['name'];st=c['stages'][0];a=c['alpha']
  raw0=(out/'a'/name/'fragment-0.bin').read_bytes();assert raw0==(out/'b'/name/'fragment-0.bin').read_bytes()
  assert raw0==(out/'a'/name/'stage-0.bin').read_bytes()==(out/'b'/name/'stage-0.bin').read_bytes()
  ws=F.words(raw0);levels=[word(a/4),word(a/2),word(a*3/4),word(a)]*1024
  for x in range(126,133):
   target=ws[x*4:x*4+4];assert all(ws[(y*256+x)*4:(y*256+x+1)*4]==target for y in range(16))
   p0=[.375+(x+.5)/1024,.4375+.5/128,h(st['prefix'][4]),h(st['prefix'][6]),0.,0.,1.]
   rows.append(dict(case=name,alpha=a,shift=c['shift'],x=x,actual=target))
   for mode in modes:
    p=list(p0);p[4]=dist(raw(st,x,mode[0]),mode[1:]);p[5]=f(abs(dist(raw(st,x^1,mode[0]),mode[1:])-p[4]))
    # Constant source makes sampling independent of UV/refraction; use its exact half words.
    v=list(map(word,F.fg.evaluate(st,levels,p,sampler=lambda src,uv:list(map(val,src[:4])))))
    counts[str(mode)]['words']+=4;counts[str(mode)]['residuals']+=sum(a!=b for a,b in zip(v,target))
    counts[str(mode)]['alphaResiduals']+=v[3]!=target[3]
 rank=sorted([(n,dict(v)) for n,v in counts.items()],key=lambda r:r[1]['residuals'])
 result=dict(cases=len(cases),rows=rows,rank=rank,scope='Constant source; 16 alpha values, seven predeclared phase shifts, same native owned unblended fragment in independent executions. Candidate distance/interpolation order tested against exact four-channel words. All retained output rows are raw observations, not fitted values.')
 (W/'coverage-analysis.json').write_text(json.dumps(result,separators=(',',':')))
 print(json.dumps(dict(cases=len(cases),rows=len(rows),best=rank[:15],baseline=counts[str((0,0,0,0))]),separators=(',',':')))
run()

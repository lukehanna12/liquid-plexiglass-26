from pathlib import Path
import subprocess,itertools
d=Path.cwd();root=d/'slider-resources';root.mkdir(exist_ok=True)
cases=[(s,2,180,.37,'enabled','ltr','default',i) for s in ['light','dark'] for i in range(-1,10)]
# Independent geometry, source color and state holdouts, no intervention.
cases += [(s,z,w,v,en,rtl,t,-1) for s,z,w,v,en,rtl,t in [
 ('light',0,120.5,.2,'enabled','ltr','red'),('dark',0,200.5,.81,'enabled','rtl','green'),
 ('dark',1,180,.03,'enabled','ltr','custom'),('light',1,180,.97,'enabled','rtl','custom'),
 ('dark',2,210,.61,'enabled','rtl','red'),('light',2,150,.5,'enabled','ltr','green'),
 ('light',3,211,.15,'enabled','rtl','custom'),('dark',3,132,.7,'enabled','ltr','custom'),
 ('light',2,180,.37,'disabled','ltr','default'),('dark',3,182,.62,'disabled','rtl','green'),
 ('dark',2,180,0,'enabled','ltr','default'),('light',2,180,1,'enabled','rtl','default')]]
for idx,(s,z,w,v,en,rtl,t,i) in enumerate(cases):
 for mode in ['trace','baseline']:
  p=root/f'{idx:02d}-{s}-{mode}';p.mkdir(exist_ok=True)
  if list(p.glob('*/result.json')):continue
  a=['open','-W','-n',str(d/'SliderActiveResources.app'),'--args',str(p),mode,'.025','.1','.05','linear','slider',s,'3','.5','0','0','111','active',str(z),str(w),str(v),en,rtl,t,str(i)]
  if mode=='trace':a+=['snapshots']
  try:
   r=subprocess.run(a,timeout=18);print(p.name,r.returncode,len(list(p.glob('*/result.json'))),flush=True)
  except Exception as e:print(p.name,repr(e),flush=True)

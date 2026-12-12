from pathlib import Path
import subprocess
d=Path.cwd();root=d/'opacity';root.mkdir(exist_ok=True)
cases=[(.37,o) for o in [0,.001,.5/255,1/255,1.5/255,.01,.05,.1,.13,.25,.333,.5,.501,.75,.9,.99,.999,1]]
cases += [(a,o) for a,o in [(1,.25),(.09803921729326248,.25),(.09803921729326248,.5),(.5,.31),(.8,.1234),(.14,.923),(.25,.25),(.25,.5),(1,.333)]]
for i,(a,o) in enumerate(cases):
 for m in ['trace','baseline']:
  p=root/f'{i:02d}-{m}';p.mkdir(exist_ok=True)
  if list(p.glob('*/result.json')):continue
  args=['open','-W','-n',str(d/'SliderOpacitySweep.app'),'--args',str(p),m,'.025','.1','.05','linear','slider','dark','3','.5','0','0','111','hidden','2','180','.37','enabled','ltr','default','0',str(a),str(o)]
  if m=='trace':args+=['snapshots']
  try:
   r=subprocess.run(args,timeout=16);print(p.name,r.returncode,len(list(p.glob('*/result.json'))),flush=True)
  except Exception as e:print(p.name,repr(e),flush=True)

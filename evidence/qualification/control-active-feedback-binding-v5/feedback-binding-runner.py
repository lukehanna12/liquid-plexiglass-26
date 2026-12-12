from pathlib import Path
import subprocess,itertools
d=Path.cwd();root=d/'async-feedback-binding';root.mkdir(exist_ok=True)
cases=list(itertools.product(['regular','clear','prominent','glass-toggle','glass-segment'],['light','dark'],['active','hidden']))
for k,sch,window in cases:
 for mode in ['trace','baseline']:
  p=root/f'{k}-{sch}-{window}-{mode}';p.mkdir(exist_ok=True)
  if list(p.glob('*/result.json')):continue
  v='0.125' if sch=='light' else '0.875'
  try:
   r=subprocess.run(['open','-W','-n',str(d/'AsyncFeedbackBindingSweep.app'),'--args',str(p),mode,'0.035','0.1','0.05','linear',k,sch,'40',v,'0','0','1'*40,window],timeout=15)
   print(p.name,r.returncode,len(list(p.glob('*/result.json'))),flush=True)
  except Exception as e:print(p.name,repr(e),flush=True)

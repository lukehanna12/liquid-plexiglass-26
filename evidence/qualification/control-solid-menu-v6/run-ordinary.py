from pathlib import Path
import subprocess,itertools
d=Path.cwd()
cases=list(itertools.product(['slider','toggle','segment','dropdown'],['light','dark'],['hidden','active'],['trace','baseline']))
for k,s,w,m in cases:
 p=d/'ordinary'/f'{k}-{s}-{w}-{m}';p.mkdir(parents=True,exist_ok=True)
 if list(p.glob('*/result.json')):continue
 level='.125' if s=='light' else '.875'
 try:
  a=['open','-W','-n',str(d/'OrdinaryBinding.app'),'--args',str(p),m,'.035','.1','.05','linear',k,s,'12',level,'0','0','1'*12,w]
  if m=='trace':a+=['snapshots']
  r=subprocess.run(a,timeout=22)
  print(p.name,r.returncode,len(list(p.glob('*/result.json'))),flush=True)
 except Exception as e:print(p.name,repr(e),flush=True)

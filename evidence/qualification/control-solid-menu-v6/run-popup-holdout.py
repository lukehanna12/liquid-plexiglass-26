from pathlib import Path
import subprocess
d=Path.cwd();root=d/'popup-holdout';root.mkdir(exist_ok=True)
for scheme,rtl,mode in [('light','ltr','threshold'),('dark','rtl','holdout')]:
 p=root/f'{scheme}-{rtl}-{mode}.jsonl'
 if p.exists():raise RuntimeError(f'Already exists {p}')
 p.touch()
 try:
  r=subprocess.run(['open','-W','-n',str(d/'PopupEdgeHoldout.app'),'--args',scheme,rtl,mode,str(p)],timeout=150)
  print(p.name,r.returncode,len(p.read_text().splitlines()),flush=True)
 except Exception as e:print(p.name,repr(e),flush=True)

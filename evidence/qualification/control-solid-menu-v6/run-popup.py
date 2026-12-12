from pathlib import Path
import subprocess,time
d=Path.cwd();root=d/'popup';root.mkdir(exist_ok=True)
for s,rtl in [('light','ltr'),('dark','rtl'),('dark','ltr'),('light','rtl')]:
 p=root/f'{s}-{rtl}.jsonl'
 if p.exists():raise RuntimeError(f'Already exists {p}')
 p.touch()
 try:
  r=subprocess.run(['open','-W','-n',str(d/'PopupEdge.app'),'--args',s,rtl,str(p)],timeout=95)
  print(p.name,r.returncode,len(p.read_text().splitlines()),flush=True)
 except Exception as e:print(p.name,repr(e),flush=True)

import subprocess,pathlib
root=pathlib.Path.cwd();out=root/'toolbar-geometry';out.mkdir(exist_ok=True)
cases=[('light-2',['A','BBB'],[]),('dark-3',['One','Two','Three'],['--dark']),('light-rtl-3',['Wide label','B','CCC'],['--held']),('dark-4',['A','BB','Three','Fourth'],['--dark']),('light-5',['A','B','C','D','E'],[]),('dark-disabled-3',['One','Two','Three'],['--dark','--disabled']),('light-disabled-4',['A','BB','CCC','D'],['--disabled']),('dark-rtl-4',['A','Wide label','CCC','D'],['--dark','--held'])]
for name,labels,opts in cases:
 p=out/(name+'.jsonl');p.touch()
 try:
  q=subprocess.run(['open','-W','-n',str(root/'ToolbarGeometry.app'),'--args','--labels='+'|'.join(labels),*opts,str(p)],timeout=24)
  print(name,q.returncode,len(p.read_text().splitlines()),flush=True)
 except Exception as e:print(name,type(e).__name__,flush=True)

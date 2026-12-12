import subprocess, pathlib, itertools
p=pathlib.Path(__file__).parent
for i,R in enumerate([16,18,20,24]):
 for travel in [32,64,128]:
  w=R+travel
  vs=[(j+.5-R)/(2*travel) for j in range(R,2*w-R) if .02< (j+.5-R)/(2*travel)<.98]
  vs=vs[::max(1,len(vs)//32)]
  for rtl in [False,True]:
   name=f'size{i}-{w}-'+('rtl' if rtl else 'ltr')
   out=p/'slider-ties'/f'{name}.jsonl';out.touch()
   r=subprocess.run([str(p/'slider-blend'),str(out),'hidden','light',str(i),str(w),'rtl' if rtl else 'ltr',','.join(map(str,vs)),'enabled'],capture_output=True,text=True,timeout=30)
   print(name,len(vs),r.returncode,r.stderr[:160],flush=True)

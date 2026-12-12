import subprocess,pathlib,time,os,json
d=pathlib.Path.cwd();root=d/'persistent-feedback';root.mkdir(exist_ok=True)
cases=[('active','light','segmented',0,32),('active','dark','toggle',0,32),('active','light','regular',32,24)]
for mode,scheme,kind,start,count in cases:
 key=f'{mode}-{scheme}-{kind}-{start}'
 out=root/(key+'.jsonl');out.touch()
 gate=pathlib.Path(str(out)+'.go');pidpath=pathlib.Path(str(out)+'.pid')
 if gate.exists() or pidpath.exists():raise RuntimeError('stale gate')
 subprocess.run(['open','-n',str(d/'PersistentFeedbackSweep.app'),'--args',str(out),mode,scheme,'2',kind,'ltr',str(d/'feedback-colors.json'),str(start),str(count)],check=True)
 for _ in range(100):
  if pidpath.exists():break
  time.sleep(.1)
 if not pidpath.exists():print(key,'missing pid',flush=True);continue
 pid=int(pidpath.read_text())
 cmd=subprocess.check_output(['ps','-p',str(pid),'-o','command='],text=True)
 if str(d/'PersistentFeedbackSweep.app') not in cmd:raise RuntimeError('owned PID mismatch '+cmd)
 env=dict(os.environ,LP26_GATE=str(gate))
 with open(root/(key+'.lldb.log'),'w') as f:
  p=subprocess.run(['xcrun','lldb','-b','-p',str(pid),'-o','script exec(open('+repr(str(d/'observe-persistent-feedback.py'))+').read())','-o','quit'],env=env,stdout=f,stderr=subprocess.STDOUT,timeout=100)
 print(key,p.returncode,len(out.read_text().splitlines()),flush=True)

import lldb,json,struct
t=lldb.debugger.GetSelectedTarget();p=t.GetProcess()
def mod(name):
 m=next(x for x in t.module_iter() if x.GetFileSpec().GetFilename()==name);s=m.FindSection('__TEXT');return m,s.GetLoadAddress(t)-s.GetFileAddress()
u,us=mod('SwiftUICore');d,ds=mod('DesignLibrary')
sites={0x22da59e0c+us:'spring',0x23ffbca0c+ds:'descriptor',0x22dd026f0+us:'observer'}
bps=[t.BreakpointCreateByAddress(k) for k in sites]
rows=[];errors=[]
def read(a,n):
 e=lldb.SBError();r=p.ReadMemory(a,n,e)
 if not e.Success():raise RuntimeError(str(e))
 return r
for _ in range(250):
 p.Continue()
 if p.GetState()!=lldb.eStateStopped:break
 th=p.GetSelectedThread();f=th.GetFrameAtIndex(0);site=sites.get(f.GetPC())
 if not site:errors.append('unexpected stop');break
 try:
  row={'site':site}
  if site=='spring':
   e=lldb.SBError();row['time']=f.FindRegister('d0').GetData().GetDouble(e,0)
   row['parameters']=read(f.FindRegister('x20').GetValueAsUnsigned(),24).hex()
  elif site=='descriptor':row['descriptor']=read(f.FindRegister('x20').GetValueAsUnsigned()+0x114,33).hex()
  else:row['word']=hex(f.FindRegister('x0').GetValueAsUnsigned())
  rows.append(row)
 except Exception as e:errors.append(str(e));break
for b in bps:b.SetEnabled(False)
print('SPRING_JOIN',json.dumps({'modules':{'SwiftUICore':u.GetUUIDString(),'DesignLibrary':d.GetUUIDString()},'rows':rows,'errors':errors}),flush=True)

import lldb,json,struct,math
t=lldb.debugger.GetSelectedTarget();p=t.GetProcess()
m=next(x for x in t.module_iter() if x.GetFileSpec().GetFilename()=='SwiftUICore')
sec=m.FindSection('__TEXT');slide=sec.GetLoadAddress(t)-sec.GetFileAddress()
sites={a+slide:k for a,k in [(0x22d6d0914,'get'),(0x22d6d09d0,'getReturn'),(0x22d6d09f4,'set'),(0x22d6d0ab4,'setReturn')]}
bps=[t.BreakpointCreateByAddress(a) for a in sites]
def read(a,n):
 e=lldb.SBError();r=p.ReadMemory(a,n,e);assert e.Success();return r.hex()
rows=[];pending=None;errors=[]
for _ in range(600):
 p.Continue()
 if p.GetState()!=lldb.eStateStopped:break
 f=p.GetSelectedThread().GetFrameAtIndex(0);site=sites.get(f.GetPC())
 if not site:continue
 def reg(k):return f.FindRegister(k).GetValueAsUnsigned()
 try:
  if site=='get':
   ptr=reg('x8');pending={'kind':'get','input':read(reg('x20'),20)}
  elif site=='set':
   ptr=reg('x20');pending={'kind':'set','input':read(reg('x0'),20)}
  elif pending and site==pending['kind']+'Return':
   pending['output']=read(ptr,20);rows.append(pending);pending=None
  if len(rows)>=120:break
 except Exception as e:errors.append(str(e));pending=None
for b in bps:b.SetEnabled(False)
print('PRODUCER',json.dumps({'uuid':m.GetUUIDString(),'rows':rows,'errors':errors}),flush=True)

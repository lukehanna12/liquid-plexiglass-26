import lldb,json,struct
t=lldb.debugger.GetSelectedTarget();p=t.GetProcess()
m=next(x for x in t.module_iter() if x.GetFileSpec().GetFilename()=='DesignLibrary')
s=m.FindSection('__TEXT');slide=s.GetLoadAddress(t)-s.GetFileAddress()
sites={a+slide:k for a,k in [(0x23ffce210,'entry'),(0x23ffce40c,'component'),(0x23ffce444,'add'),(0x23ffce478,'return')]}
bps=[t.BreakpointCreateByAddress(a) for a in sites]
rows=[];pending=None;errors=[]
def read(addr,n):
 e=lldb.SBError();v=p.ReadMemory(addr,n,e)
 if not e.Success():raise RuntimeError(str(e))
 return v.hex()
a=m.ResolveFileAddress(0x23ffce210);end=0x23ffce4a4;raw=read(a.GetLoadAddress(t),end-0x23ffce210)
ins=[str(i) for i in t.ReadInstructions(a,len(raw)//8)]
for _ in range(700):
 p.Continue()
 if p.GetState()!=lldb.eStateStopped:break
 f=p.GetSelectedThread().GetFrameAtIndex(0);site=sites.get(f.GetPC())
 def reg(k):return f.FindRegister(k).GetValueAsUnsigned()
 def dw(k):
  e=lldb.SBError();v=f.FindRegister(k).GetData().GetDouble(e,0)
  if not e.Success():raise RuntimeError(str(e))
  return struct.pack('<d',v).hex()
 try:
  if site=='entry':
   obj=reg('x0')&0xffffffffffff
   exp=int(read(obj+0x20,1),16)
   if exp>10:raise RuntimeError('unsupported extent')
   n=1<<exp
   masks=[int.from_bytes(bytes.fromhex(read(obj+0x40+8*j,8)),'little') for j in range((n+63)//64)]
   pending={'slots':[i for i in range(n) if (masks[i//64]>>(i%64))&1],'components':[]}
  elif site=='component' and pending is not None:
   pending['components'].append({'word':dw('d0')})
  elif site=='add' and pending is not None:
   pending['components'][-1]['partialBefore']=dw('d8');pending['components'][-1]['operand']=dw('d9')
  elif site=='return' and pending is not None:
   pending['total']=dw('d8');rows.append(pending);pending=None
  if len(rows)>=80:break
 except Exception as e:errors.append(str(e));pending=None
for b in bps:b.SetEnabled(False)
print('EXTRA_TRACE',json.dumps({'uuid':m.GetUUIDString(),'rows':rows,'errors':errors,'body':raw,'instructions':ins}),flush=True)

import lldb,json,struct
t=lldb.debugger.GetSelectedTarget();p=t.GetProcess()
mods={m.GetFileSpec().GetFilename():m for m in t.module_iter()}
def slide(name):
 m=mods[name];s=m.FindSection('__TEXT');return s.GetLoadAddress(t)-s.GetFileAddress()
u=slide('SwiftUICore');d=slide('DesignLibrary')
addresses={0x22da59e0c:'entry',0x22da5a590:'early',0x22da5a61c:'norm1',0x22da5a63c:'norm2',0x22da5a660:'normgate',0x22da5a738:'tolerance',0x22da5a73c:'tolreturn',0x22da5a754:'residual',0x22da5a788:'compare',0x22da5a7ec:'zero',0x22da5a790:'continue',0x22da5a818:'finish'}
sites={a+u:k for a,k in addresses.items()}
sites.update({0x2400205c0+d:'typednorm',0x240020600+d:'normsum',0x240020604+d:'normreturn'})
bps=[t.BreakpointCreateByAddress(a) for a in sites]
def read(ptr,n):
 e=lldb.SBError();v=p.ReadMemory(ptr,n,e)
 if not e.Success():raise RuntimeError(str(e))
 return v.hex()
def snap(ptr):
 obj=int.from_bytes(bytes.fromhex(read(ptr,8)),'little')&0xffffffffffff
 exp=int(read(obj+0x20,1),16)
 if exp>10:raise RuntimeError('unsupported sparse extent')
 n=1<<exp
 words=[int.from_bytes(bytes.fromhex(read(obj+0x40+8*j,8)),'little') for j in range((n+63)//64)]
 vals=int.from_bytes(bytes.fromhex(read(obj+0x38,8)),'little')&0xffffffffffff
 return {'scalar':read(ptr+8,4),'pair':read(ptr+0x10,16),'entries':[[i,read(vals+8*i,8)] for i in range(n) if words[i//64]>>(i%64)&1]}
rows=[];current=None;active=False;frames=0;errors=[]
for _ in range(2200):
 p.Continue()
 if p.GetState()!=lldb.eStateStopped:break
 f=p.GetSelectedThread().GetFrameAtIndex(0);site=sites.get(f.GetPC())
 def reg(k):return f.FindRegister(k).GetValueAsUnsigned()
 def dw(k):
  e=lldb.SBError();v=f.FindRegister(k).GetData().GetDouble(e,0)
  return struct.pack('<d',v).hex() if e.Success() else None
 try:
  if site=='entry':
   frames+=1;rows.append({'site':site,'frame':frames,'time':dw('d0'),'params':read(reg('x20'),24)})
  elif site=='early':rows.append({'site':site,'frame':frames,'flag':reg('w0')&1})
  elif site in ['norm1','norm2','tolerance','residual']:
   current=site;active=True
  elif site=='typednorm' and active:
   rows.append({'site':site,'frame':frames,'role':current,'input':snap(reg('x20'))})
  elif site=='normsum' and active:
   rows.append({'site':site,'frame':frames,'role':current,'partial':dw('d8'),'extra':dw('d0')})
  elif site=='normreturn' and active:
   rows.append({'site':site,'frame':frames,'role':current,'output':dw('d0')});active=False
  elif site=='normgate':rows.append({'site':site,'frame':frames,'max':dw('d0'),'threshold':dw('d1')})
  elif site=='tolreturn':rows.append({'site':site,'frame':frames,'threshold':dw('d0')})
  elif site=='compare':rows.append({'site':site,'frame':frames,'threshold':dw('d8'),'residual':dw('d9')})
  elif site in ['zero','continue','finish']:rows.append({'site':site,'frame':frames})
 except Exception as e:errors.append(str(e));break
for b in bps:b.SetEnabled(False)
print('NORM_TRACE',json.dumps({'uuid':mods['SwiftUICore'].GetUUIDString(),'designUUID':mods['DesignLibrary'].GetUUIDString(),'rows':rows,'errors':errors}),flush=True)

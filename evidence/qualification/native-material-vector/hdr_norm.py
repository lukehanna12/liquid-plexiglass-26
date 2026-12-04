import lldb,json,struct
t=lldb.debugger.GetSelectedTarget();p=t.GetProcess()
mods={m.GetFileSpec().GetFilename():m for m in t.module_iter()}
def addr(module,a):return mods[module].ResolveFileAddress(a).GetLoadAddress(t)
def read(a,n):
 e=lldb.SBError();r=p.ReadMemory(a,n,e)
 if not e.Success():raise RuntimeError(str(e))
 return r.hex()
sites={addr('DesignLibrary',0x23ffce210):'entry',addr('SwiftUICore',0x22d6d0c04):'hdr',addr('SwiftUICore',0x22d6d0c30):'hdrReturn',addr('DesignLibrary',0x23ffce40c):'component',addr('DesignLibrary',0x23ffce478):'return'}
bps=[t.BreakpointCreateByAddress(a) for a in sites]
a=mods['SwiftUICore'].ResolveFileAddress(0x22d6d0c04)
body=read(a.GetLoadAddress(t),0x30)
ins=[str(x) for x in t.ReadInstructions(a,12)]
rows=[];pending=None;hdr=None;errors=[]
for _ in range(1000):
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
   n=1<<exp;masks=[int.from_bytes(bytes.fromhex(read(obj+0x40+8*j,8)),'little') for j in range((n+63)//64)]
   pending={'slots':[i for i in range(n) if (masks[i//64]>>(i%64))&1],'components':[]};hdr=None
  elif site=='hdr' and pending is not None:
   hdr={'lanes':read(reg('x20'),16)}
  elif site=='hdrReturn' and hdr is not None:
   hdr['norm']=dw('d0')
  elif site=='component' and pending is not None and hdr is not None:
   hdr['component']=dw('d0');pending['components'].append(hdr);hdr=None
  elif site=='return' and pending is not None:
   pending['total']=dw('d8');rows.append(pending);pending=None
  if len(rows)>=80:break
 except Exception as e:errors.append(str(e));pending=None;hdr=None
for b in bps:b.SetEnabled(False)
print('HDR_TRACE',json.dumps({'uuid':mods['SwiftUICore'].GetUUIDString(),'designUUID':mods['DesignLibrary'].GetUUIDString(),'body':body,'instructions':ins,'rows':rows,'errors':errors}),flush=True)

import lldb,json,struct
t=lldb.debugger.GetSelectedTarget();p=t.GetProcess()
m=next(x for x in t.module_iter() if x.GetFileSpec().GetFilename()=='SwiftUICore')
s=m.FindSection('__TEXT');slide=s.GetLoadAddress(t)-s.GetFileAddress()
sites={0x22da5a2c8+slide:'spring-scale',0x22d269d28+slide:'erased-scale'}
bps=[t.BreakpointCreateByAddress(a) for a in sites]
def resolve(raw):
 a=t.ResolveLoadAddress(raw&0xffffffffffff);sym=a.GetSymbol();mod=a.GetModule()
 return {'symbol':sym.GetName() if sym.IsValid() else None,'file':hex(a.GetFileAddress()),'module':mod.GetFileSpec().GetFilename() if mod.IsValid() else None}
def body(raw,n):
 a=t.ResolveLoadAddress(raw&0xffffffffffff);e=lldb.SBError();v=p.ReadMemory(a.GetLoadAddress(t),n*4,e)
 if not e.Success():raise RuntimeError(str(e))
 return v.hex()
rows=[];bodies={};active=False
for _ in range(300):
 p.Continue()
 if p.GetState()!=lldb.eStateStopped:break
 f=p.GetSelectedThread().GetFrameAtIndex(0);site=sites.get(f.GetPC())
 if site=='spring-scale':
  active=True
  raw=f.FindRegister('x19').GetValueAsUnsigned();r=resolve(raw)
  if r['file']!='0x22d269d00':active=False;continue
  bodies[r['file']]=body(raw,14)
 elif site=='erased-scale' and active:
  active=False
  raw=f.FindRegister('x9').GetValueAsUnsigned();r=resolve(raw)
  rows.append(r)
  if r['file']=='0x22d26a5a4':bodies[r['file']]=body(raw,28)
  if len(rows)>=8:break
for b in bps:b.SetEnabled(False)
print('VECTOR_DISPATCH',json.dumps({'uuid':m.GetUUIDString(),'site':'0x22da5a2c8','dispatchSite':'0x22d269d28','rows':rows,'bodies':bodies}),flush=True)

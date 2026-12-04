import lldb,json,struct
t=lldb.debugger.GetSelectedTarget();p=t.GetProcess()
m=next(x for x in t.module_iter() if x.GetFileSpec().GetFilename()=='SwiftUICore')
s=m.FindSection('__TEXT');slide=s.GetLoadAddress(t)-s.GetFileAddress()
sites={**{a+slide:'spring' for a in [0x22da5a2c8,0x22da5a30c,0x22da5a350,0x22da5a39c,0x22da5a420]},0x22d269d28+slide:'erased',0x22d26a668+slide:'typed',0x22d26a66c+slide:'return'}
bps=[t.BreakpointCreateByAddress(a) for a in sites]
def resolve(raw):
 a=t.ResolveLoadAddress(raw&0xffffffffffff);sym=a.GetSymbol();mod=a.GetModule()
 return {'symbol':sym.GetName() if sym.IsValid() else None,'file':hex(a.GetFileAddress()),'module':mod.GetFileSpec().GetFilename() if mod.IsValid() else None}
def read(addr,n):
 e=lldb.SBError();v=p.ReadMemory(addr,n,e)
 if not e.Success():raise RuntimeError(str(e))
 return v.hex()
def snap(ptr):
 obj=int.from_bytes(bytes.fromhex(read(ptr,8)),'little')&0xffffffffffff
 exp=int(read(obj+0x20,1),16)
 if exp>12:raise RuntimeError('unsupported sparse extent')
 n=1<<exp
 words=[int.from_bytes(bytes.fromhex(read(obj+0x40+8*j,8)),'little') for j in range((n+63)//64)]
 values=int.from_bytes(bytes.fromhex(read(obj+0x38,8)),'little')&0xffffffffffff
 entries=[[i,read(values+8*i,8)] for i in range(n) if (words[i//64]>>(i%64))&1]
 return {'scalar':read(ptr+8,4),'pair':read(ptr+0x10,16),'extent':n,'entries':entries}
rows=[];active=0;row=None
for _ in range(1000):
 p.Continue()
 if p.GetState()!=lldb.eStateStopped:break
 f=p.GetSelectedThread().GetFrameAtIndex(0);site=sites.get(f.GetPC())
 def reg(k):return f.FindRegister(k).GetValueAsUnsigned()
 if site=='spring':
  active=1 if resolve(reg('x19'))['file']=='0x22d269d00' else 0
  if f.GetPC()-slide==0x22da5a420: active=1 if resolve(reg('x8'))['file']=='0x22d269d00' else 0
  spring_site=hex(f.GetPC()-slide)
 elif site=='erased' and active==1:active=2 if resolve(reg('x9'))['file']=='0x22d26a5a4' else 0
 elif site=='typed' and active==2:
  raw=reg('x9');a=t.ResolveLoadAddress(raw&0xffffffffffff)
  if resolve(raw)['file']!='0x24002055c':active=0;continue
  e=lldb.SBError();v=f.FindRegister('d0').GetData().GetDouble(e,0)
  ptr=reg('x20')
  row={'target':resolve(raw),'metadata':resolve(reg('x0')),'scale':struct.pack('<d',v).hex(),'springSite':spring_site,'before':snap(ptr),'body':read(a.GetLoadAddress(t),100)}
  active=3
 elif site=='return' and active==3:
  row['after']=snap(ptr);rows.append(row);active=0
  if len(rows)>=80:break
for b in bps:b.SetEnabled(False)
print('CONCRETE_VECTOR',json.dumps({'uuid':m.GetUUIDString(),'designUUID':next(x.GetUUIDString() for x in t.module_iter() if x.GetFileSpec().GetFilename()=='DesignLibrary'),'rows':rows}),flush=True)

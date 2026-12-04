import lldb,json,struct,collections,hashlib
t=lldb.debugger.GetSelectedTarget();p=t.GetProcess()
mods={m.GetFileSpec().GetFilename():m for m in t.module_iter()}
m=mods['SwiftUICore'];s=m.FindSection('__TEXT');slide=s.GetLoadAddress(t)-s.GetFileAddress()
sites={0x22d26a3c0+slide:'before',0x22d26a3c4+slide:'after'}
bps=[t.BreakpointCreateByAddress(a) for a in sites]
def resolve(raw):
 a=t.ResolveLoadAddress(raw&0xffffffffffff);mod=a.GetModule()
 return (mod.GetFileSpec().GetFilename() if mod.IsValid() else None,hex(a.GetFileAddress()))
def read(addr,n):
 e=lldb.SBError();v=p.ReadMemory(addr,n,e)
 if not e.Success():raise RuntimeError(str(e))
 return v.hex()
identities={}
def token(x):
 if x not in identities:identities[x]=len(identities)
 return identities[x]
def key(h):
 b=bytes.fromhex(h)
 return {'baseTag':b[12],'baseCode':int.from_bytes(b[:8],'little') if b[12]==192 and b[8:12]==bytes(4) and int.from_bytes(b[:8],'little')<=21 else None,'subvariant':b[13],'frost':b[14],'options':b[16:24].hex(),'flags':b[24:32].hex(),'interaction':b[32],'optimization':b[33],'content':b[34],'layers':b[40:48].hex(),'scheme':b[48]}
def snap(ptr):
 obj=int.from_bytes(bytes.fromhex(read(ptr,8)),'little')&0xffffffffffff
 exp=int(read(obj+0x20,1),16)
 if exp>10:raise RuntimeError('unsupported extent')
 n=1<<exp
 words=[int.from_bytes(bytes.fromhex(read(obj+0x40+8*j,8)),'little') for j in range((n+63)//64)]
 vals=int.from_bytes(bytes.fromhex(read(obj+0x38,8)),'little')&0xffffffffffff
 keys=int.from_bytes(bytes.fromhex(read(obj+0x30,8)),'little')&0xffffffffffff
 return {'extraIdentity': token(int.from_bytes(bytes.fromhex(read(ptr+32,8)),'little')&0xffffffffffff), 'scalar':read(ptr+8,4),'pair':read(ptr+0x10,16),'entries':[[i,key(read(keys+56*i,49)),read(vals+8*i,8)] for i in range(n) if words[i//64]>>(i%64)&1]}
rows=[];targets={};pending=None;errors=[]
for _ in range(500):
 p.Continue()
 if p.GetState()!=lldb.eStateStopped:break
 f=p.GetSelectedThread().GetFrameAtIndex(0);site=sites.get(f.GetPC())
 def reg(k):return f.FindRegister(k).GetValueAsUnsigned()
 if site=='before':
  dispatch=resolve(reg('x19'))
  if dispatch[1] not in ['0x19402da2c','0x19402da54']:pending=None;continue
  slot=0x20 if dispatch[1]=='0x19402da2c' else 0x28
  raw=int.from_bytes(bytes.fromhex(read(reg('x3')+slot,8)),'little')
  target=resolve(raw)
  if target[1] not in ['0x240020758','0x24002078c']:pending=None;continue
  try:
   ptr=reg('x0');lhs=snap(ptr);rhs=snap(reg('x1'))
   pending={'target':target,'dispatch':dispatch,'lhs':lhs,'rhs':rhs}
   if target[1] not in targets:
    addr=t.ResolveLoadAddress(raw&0xffffffffffff)
    targets[target[1]]={'bytes':read(addr.GetLoadAddress(t),96),'instructions':[str(i) for i in t.ReadInstructions(addr,24)]}
  except Exception as e:errors.append(str(e));pending=None
 elif site=='after' and pending:
  try:pending['out']=snap(ptr);rows.append(pending)
  except Exception as e:errors.append(str(e))
  pending=None
 if len(rows)>=100:break
for b in bps:b.SetEnabled(False)
print('ADD_TRACE',json.dumps({'uuid':m.GetUUIDString(),'designUUID':mods['DesignLibrary'].GetUUIDString(),'rows':rows,'targets':targets,'errors':errors}),flush=True)

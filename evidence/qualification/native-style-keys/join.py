import lldb,json,struct,hashlib
t=lldb.debugger.GetSelectedTarget();p=t.GetProcess()
m=next(x for x in t.module_iter() if x.GetFileSpec().GetFilename()=='DesignLibrary');sec=m.FindSection('__TEXT');slide=sec.GetLoadAddress(t)-sec.GetFileAddress()
def read(a,n):
 e=lldb.SBError();v=p.ReadMemory(a,n,e);assert e.Success(),str(e);return v
def ptr(a):return int.from_bytes(read(a,8),'little')&0xffffffffffff
def target(a):
 v=t.ResolveLoadAddress(a&0xffffffffffff);return [v.GetModule().GetFileSpec().GetFilename(),hex(v.GetFileAddress()),v.GetSymbol().GetName()]
for a in [0x2400490e0,0x2400490f0]:
 off=0x58 if a==0x2400490e0 else 0x60
 print('THUNK',hex(a),target(ptr(((a&~0xfff)+368966*4096+off)+slide)))
ids={}
def label(k):
 if k not in ids:ids[k]=len(ids)
 return ids[k]
def table(obj,stride,ks,vs):
 exp=read(obj+0x20,1)[0];assert exp<=10
 n=1<<exp;mask=int.from_bytes(read(obj+0x40,((n+63)//64)*8),'little')
 if not mask:return []
 keys=ptr(obj+0x30);vals=ptr(obj+0x38)
 return [[i,label(hashlib.sha256(read(keys+stride*i,ks)).digest()),read(vals+vs*i,vs).hex()] for i in range(n) if mask>>i&1]
def snap(a,resolved):
 s=table(ptr(a),56,49,8)
 return {'sparse':s,'scalar':read(a+8,4).hex(),'pair':read(a+16,16).hex(),'extraObject':label(ptr(a+(0x58 if resolved else 0x20)))}
sites={a+slide:k for a,k in [(0x2400208dc,'get'),(0x240020964,'getEnd'),(0x240020968,'get2'),(0x2400209f4,'get2End'),(0x2400209f8,'set2'),(0x240020a80,'set2End'),(0x240020a84,'set'),(0x240020b1c,'setEnd')]}
bps=[t.BreakpointCreateByAddress(a) for a in sites];rows=[];pending=None;errors=[]
for _ in range(500):
 p.Continue()
 if p.GetState()!=lldb.eStateStopped:break
 f=p.GetSelectedThread().GetFrameAtIndex(0);site=sites.get(f.GetPC())
 def reg(k):return f.FindRegister(k).GetValueAsUnsigned()
 try:
  if site in ('get','get2','set','set2'):
   get=site.startswith('get');src=reg('x20') if site=='get' else reg('x0');dst=reg('x8') if get else reg('x20') if site=='set' else reg('x1')
   pending={'site':site,'input':snap(src,get)}
  elif pending and site==pending['site']+'End':
   pending['output']=snap(dst,pending['site'].startswith('set'));rows.append(pending);pending=None
  if len(rows)>=120:break
 except Exception as e:errors.append(str(e));pending=None
for b in bps:b.SetEnabled(False)
print('JOIN',json.dumps({'uuid':m.GetUUIDString(),'rows':rows,'errors':errors}),flush=True)

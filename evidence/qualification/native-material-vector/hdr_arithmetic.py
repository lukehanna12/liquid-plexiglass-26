import lldb,json,struct
t=lldb.debugger.GetSelectedTarget();p=t.GetProcess()
m=next(x for x in t.module_iter() if x.GetFileSpec().GetFilename()=='SwiftUICore')
sec=m.FindSection('__TEXT');slide=sec.GetLoadAddress(t)-sec.GetFileAddress()
ranges=[(0x22d6d0bf0,0x22d6d0c04,'scale','inplace'),(0x22d6d18f4,0x22d6d1908,'scale','inplace'),(0x22d6d1894,0x22d6d18bc,'add','out'),(0x22d6d193c,0x22d6d1964,'add','out'),(0x22d6d0ae4,0x22d6d0b0c,'add','inplace'),(0x22d6d1964,0x22d6d198c,'add','inplace'),(0x22d6d0bc8,0x22d6d0bf0,'sub','out'),(0x22d6d198c,0x22d6d19b4,'sub','out'),(0x22d6d1e24,0x22d6d1e4c,'sub','inplace')]
sites={};bodies=[]
def read(a,n):
 e=lldb.SBError();r=p.ReadMemory(a,n,e)
 if not e.Success():raise RuntimeError(str(e))
 return r.hex()
for a,b,op,mode in ranges:
 sites[a+slide]=(a,op,mode,'entry');sites[b-4+slide]=(a,op,mode,'return')
 bodies.append({'start':hex(a),'end':hex(b),'bytes':read(a+slide,b-a),'op':op,'mode':mode})
bps=[t.BreakpointCreateByAddress(a) for a in sites]
rows=[];pending=None;errors=[]
for _ in range(1200):
 p.Continue()
 if p.GetState()!=lldb.eStateStopped:break
 f=p.GetSelectedThread().GetFrameAtIndex(0);site=sites.get(f.GetPC())
 if site is None:continue
 a,op,mode,stage=site
 def reg(k):return f.FindRegister(k).GetValueAsUnsigned()
 def dw(k):
  e=lldb.SBError();v=f.FindRegister(k).GetData().GetDouble(e,0)
  if not e.Success():raise RuntimeError(str(e))
  return struct.pack('<d',v).hex()
 try:
  if stage=='entry':
   if op=='scale':ptr=reg('x20');pending={'site':hex(a),'op':op,'lhs':read(ptr,20),'factor':dw('d0')}
   else:
    ptr=reg('x8') if mode=='out' else reg('x0')
    pending={'site':hex(a),'op':op,'lhs':read(reg('x0'),20),'rhs':read(reg('x1'),20)}
  elif pending is not None and pending['site']==hex(a):
   pending['out']=read(ptr,20);rows.append(pending);pending=None
  if len(rows)>=180:break
 except Exception as e:errors.append(str(e));pending=None
for b in bps:b.SetEnabled(False)
print('HDR_ARITH',json.dumps({'uuid':m.GetUUIDString(),'rows':rows,'errors':errors,'ranges':bodies}),flush=True)

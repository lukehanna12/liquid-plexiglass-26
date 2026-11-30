import lldb,json,hashlib,struct
t=lldb.debugger.GetSelectedTarget();p=t.GetProcess()
m=next(x for x in t.module_iter() if x.GetFileSpec().GetFilename()=="QuartzCore")
s=m.FindSection("__TEXT");slide=s.GetLoadAddress(t)-s.GetFileAddress();addr=0x18a76c358+slide
def read(a,n):
 e=lldb.SBError();b=p.ReadMemory(a,n,e)
 if not e.Success() or len(b)!=n:raise RuntimeError(str(e))
 return b
sites={addr:"entry",addr+372:"exit"}
bps=[t.BreakpointCreateByAddress(a) for a in sites]
pending={};rows=[];errors=[]
for i in range(1200):
 p.Continue()
 if p.GetState()!=lldb.eStateStopped:break
 thread=p.GetSelectedThread();f=thread.GetSelectedFrame();tid=thread.GetThreadID();k=sites.get(f.GetPC())
 reg=lambda n:f.FindRegister(n).GetValueAsUnsigned()
 if k=="entry":
  if tid in pending:errors.append("nested");break
  def lane(n):
   data=f.FindRegister(n).GetData();e=lldb.SBError();v=data.GetUnsignedInt32(e,0)
   if not e.Success():raise RuntimeError(str(e))
   return struct.pack("<I",v).hex()
  pending[tid]=(reg("x0"),[lane(n) for n in ("s0","s1","s2")],read(reg("x1"),16).hex())
 elif k=="exit":
  if tid not in pending:errors.append("unmatched");continue
  dst,inputs,fill=pending.pop(tid)
  data=read(dst,80)
  rows.append({"operands":inputs,"premultipliedFill":fill,"matrix":data.hex()})
 else:errors.append("unexpected stop");break
print("MATRIX_TRACE",json.dumps({"rows":rows,"errors":errors,"pending":len(pending)},separators=(",",":")),flush=True)
for b in bps:b.SetEnabled(False)

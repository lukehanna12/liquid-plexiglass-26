import lldb,json,hashlib,struct
t=lldb.debugger.GetSelectedTarget();p=t.GetProcess()
m=next(m for m in t.module_iter() if m.GetFileSpec().GetFilename()=="QuartzCore")
s=m.FindSection("__TEXT");slide=s.GetLoadAddress(t)-s.GetFileAddress()
assert m.GetUUIDString().upper()=="C57B87A6-283C-3588-87EF-145BBEE8E257"
sites={"copy":0x18a639cd0,"bind":0x18a639d34}
bps={name:t.BreakpointCreateByAddress(addr+slide) for name,addr in sites.items()}
loc={addr+slide:name for name,addr in sites.items()}
marker=p.GetSelectedThread().GetSelectedFrame().GetPC()
pending={};rows=[];errors=[]
def mem(a,n):
 if not 0x10000<a<0x7fffffffffff:return b""
 e=lldb.SBError();r=p.ReadMemory(a,n,e)
 return r if e.Success() and r and len(r)==n else b""
for seq in range(600):
 p.Continue()
 if p.GetState()!=lldb.eStateStopped:break
 f=p.GetSelectedThread().GetSelectedFrame();pc=f.GetPC()
 reg=lambda name:f.FindRegister(name).GetValueAsUnsigned()
 kind=loc.get(pc)
 if kind=="copy":
  if reg("x19")!=1 or reg("x21") not in [224,256,264,272]:continue
  n=reg("x21");pool=reg("x20");off=reg("x24");mapped=int.from_bytes(mem(pool+0x20,8),"little")
  source=mem(reg("x22"),n);dest=mem(mapped+off,n)
  if not source or source!=dest:errors.append(["copy",n]);continue
  pending[(pool,off)]=source
 elif kind=="bind":
  pool=reg("x20");off=reg("x23");key=(pool,off)
  if key not in pending:continue
  source=pending.pop(key);mapped=int.from_bytes(mem(pool+0x20,8),"little")
  if reg("x21")!=int.from_bytes(mem(pool+8,8),"little") or source!=mem(mapped+off,len(source)):errors.append(["bind",len(source)]);continue
  rows.append({"size":len(source),"hex":source.hex(),"sha256":hashlib.sha256(source).hexdigest()})
 else:errors.append(["unknown",hex(pc)]);break
print("NATIVE_ROWS",json.dumps({"uuid":m.GetUUIDString(),"rows":rows,"errors":errors,"pending":len(pending)},separators=(",",":")),flush=True)
for b in bps.values():b.SetEnabled(False)

import lldb,json,hashlib,struct
t=lldb.debugger.GetSelectedTarget();p=t.GetProcess()
m=next(m for m in t.module_iter() if m.GetFileSpec().GetFilename()=="QuartzCore")
s=m.FindSection("__TEXT");slide=s.GetLoadAddress(t)-s.GetFileAddress()
sites={"copy":0x18a639cd0,"bind":0x18a639d34}
bps={name:t.BreakpointCreateByAddress(addr+slide) for name,addr in sites.items()}
loc={addr+slide:name for name,addr in sites.items()}
marker=p.GetSelectedThread().GetSelectedFrame().GetPC()
case=0;pending={};rows=[];errors=[]
def mem(a,n):
 if not 0x10000<a<0x7fffffffffff:return b""
 e=lldb.SBError();r=p.ReadMemory(a,n,e)
 return r if e.Success() and r and len(r)==n else b""
for seq in range(1800):
 p.Continue()
 if p.GetState()!=lldb.eStateStopped:break
 f=p.GetSelectedThread().GetSelectedFrame();pc=f.GetPC()
 reg=lambda name:f.FindRegister(name).GetValueAsUnsigned()
 if pc==marker:case+=1;continue
 kind=loc.get(pc)
 if kind=="copy":
  if reg("x19")!=1 or reg("x21")!=264:continue
  pool=reg("x20");off=reg("x24");mapped=int.from_bytes(mem(pool+0x20,8),"little")
  source=mem(reg("x22"),264);dest=mem(mapped+off,264)
  if not source or source!=dest:errors.append(["copy",case]);continue
  pending[(pool,off)]=(case,source)
 elif kind=="bind":
  pool=reg("x20");off=reg("x23");key=(pool,off)
  if key not in pending:continue
  c,source=pending.pop(key);mapped=int.from_bytes(mem(pool+0x20,8),"little")
  if c!=case or reg("x21")!=int.from_bytes(mem(pool+8,8),"little") or source!=mem(mapped+off,264):errors.append(["bind",case]);continue
  rows.append({"case":case,"hex":source.hex(),"sha256":hashlib.sha256(source).hexdigest()})
 else:errors.append(["unknown",case,hex(pc)]);break
print("NATIVE_ROWS",json.dumps({"rows":rows,"errors":errors,"pending":len(pending)},separators=(",",":")),flush=True)
for b in bps.values():b.SetEnabled(False)

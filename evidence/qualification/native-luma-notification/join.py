import lldb,json,struct,hashlib
t=lldb.debugger.GetSelectedTarget();p=t.GetProcess()
def mod(name):
 m=next(x for x in t.module_iter() if x.GetFileSpec().GetFilename()==name);s=m.FindSection("__TEXT");return m,s.GetLoadAddress(t)-s.GetFileAddress()
q,qs=mod("QuartzCore");d,ds=mod("DesignLibrary");u,us=mod("SwiftUICore")
sites={0x18a8fb198+qs:"delegate",0x22dc1286c+us:"observer",0x23ffbca0c+ds:"descriptor"}
bps=[t.BreakpointCreateByAddress(a) for a in sites]
def read(a,n):
 e=lldb.SBError();v=p.ReadMemory(a,n,e)
 if not e.Success() or len(v)!=n:raise RuntimeError(str(e))
 return v
def reg(f,n):return f.FindRegister(n).GetValueAsUnsigned()
code=read(0x18a8f1d84+qs,28)
rows=[];errors=[]
for i in range(150):
 p.Continue()
 if p.GetState()!=lldb.eStateStopped:break
 th=p.GetSelectedThread();f=th.GetSelectedFrame();site=sites.get(f.GetPC())
 if not site:errors.append("unexpected stop "+str(f.GetFunctionName()));break
 try:
  row={"site":site}
  if site=="delegate":
   e=lldb.SBError();v=f.FindRegister("s8").GetData().GetFloat(e,0)
   if not e.Success():raise RuntimeError(str(e))
   row["word"]=struct.pack("<f",v).hex()
  elif site=="observer":
   x=reg(f,"x0");row["word"]=struct.pack("<I",x&0xffffffff).hex();row["optionalTag"]=(x>>32)&255
  else:
   row["descriptor"]=read(reg(f,"x20")+0x114,0x21).hex()
  rows.append(row)
 except Exception as e:errors.append(str(e));break
print("LUMA_JOIN",json.dumps({"modules":{"QuartzCore":q.GetUUIDString(),"DesignLibrary":d.GetUUIDString(),"SwiftUICore":u.GetUUIDString()},"quantizerCode":code.hex(),"rows":rows,"errors":errors}),flush=True)
for b in bps:b.SetEnabled(False)

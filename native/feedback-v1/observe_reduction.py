import lldb,json,struct,hashlib
t=lldb.debugger.GetSelectedTarget();p=t.GetProcess()
def mod(n):
 m=next(x for x in t.module_iter() if x.GetFileSpec().GetFilename()==n);s=m.FindSection("__TEXT");return m,s.GetLoadAddress(t)-s.GetFileAddress()
q,qs=mod("QuartzCore");d,ds=mod("DesignLibrary");u,us=mod("SwiftUICore")
uuids={"QuartzCore":q.GetUUIDString(),"DesignLibrary":d.GetUUIDString(),"SwiftUICore":u.GetUUIDString()}
assert uuids=={"QuartzCore":"C57B87A6-283C-3588-87EF-145BBEE8E257","DesignLibrary":"4A4E8FA7-6AC3-3D6B-B377-FD39089726BA","SwiftUICore":"A8FC6D2D-DFE9-3557-A734-7F2B231F8C97"}
sites={a+qs:n for a,n in {0x18a818ab0:"computeInput",0x18a818b0c:"computeOutput",0x18a818788:"tileInput",0x18a8187e8:"tileOutput",0x18a8f1d58:"quantizerInput",0x18a8f1da0:"quantizerOutput",0x18a8fb198:"delegate"}.items()}
sites.update({0x22dd026f0+us:"observer",0x23ffbca0c+ds:"descriptor"})
bps=[t.BreakpointCreateByAddress(a) for a in sites]
def read(a,n):
 e=lldb.SBError();v=p.ReadMemory(a,n,e)
 if not e.Success() or len(v)!=n:raise RuntimeError(str(e))
 return v
def reg(f,n):return f.FindRegister(n).GetValueAsUnsigned()
def fword(f,n):
 e=lldb.SBError();v=f.FindRegister(n).GetData().GetFloat(e,0)
 if not e.Success():raise RuntimeError(str(e))
 return struct.pack("<f",v).hex()
codeHashes={hex(a):hashlib.sha256(read(a+qs,n)).hexdigest() for a,n in [(0x18a818a8c,0xa8),(0x18a81871c,0xdc),(0x18a8f1d58,0x48)]}
rows=[];errors=[];phase=0;threads={}
for i in range(400):
 p.Continue()
 if p.GetState()!=lldb.eStateStopped:break
 th=p.GetSelectedThread();f=th.GetSelectedFrame();site=sites.get(f.GetPC())
 if not site:
  if "feedback_marker" in str(f.GetFunctionName()):
   phase=struct.unpack("<i",struct.pack("<I",reg(f,"w0")))[0];rows.append({"site":"marker","phase":phase});continue
  errors.append("unexpected stop "+str(f.GetFunctionName()));break
 try:
  tid=th.GetThreadID();thread=threads.setdefault(tid,len(threads))
  row={"site":site,"phase":phase,"thread":thread}
  if site=="computeInput":row.update(sum=read(reg(f,"x0")+reg(f,"x8"),16).hex(),scale=read(reg(f,"x19")+0x34,4).hex())
  elif site=="computeOutput" or site=="quantizerInput":row["word"]=fword(f,"s0")
  elif site=="tileInput":row["bgra"]=read(reg(f,"x29")-0x2c,4).hex()
  elif site in ("tileOutput","quantizerOutput","delegate"):row["word"]=fword(f,"s8")
  elif site=="observer":
   x=reg(f,"x0");row["word"]=struct.pack("<I",x&0xffffffff).hex();row["optionalTag"]=(x>>32)&255
  else:row["descriptor"]=read(reg(f,"x20")+0x114,0x21).hex()
  rows.append(row)
 except Exception as e:errors.append(str(e));break
for b in bps:b.SetEnabled(False)
print("FEEDBACK_REDUCTION",json.dumps({"modules":uuids,"codeHashes":codeHashes,"rows":rows,"errors":errors,"stopState":p.GetState()}),flush=True)

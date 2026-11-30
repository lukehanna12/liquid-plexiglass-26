import lldb,json,struct,hashlib
t=lldb.debugger.GetSelectedTarget();p=t.GetProcess()
m=next(x for x in t.module_iter() if x.GetFileSpec().GetFilename()=="QuartzCore")
s=m.FindSection("__TEXT");slide=s.GetLoadAddress(t)-s.GetFileAddress()
sites={0x18a818ab0:"computeInput",0x18a818b0c:"computeOutput",0x18a818788:"tileInput",0x18a8187e8:"tileOutput",0x18a8f1d58:"quantizerInput",0x18a8f1da0:"quantizerOutput",0x18a8fb198:"delegate"}
bps=[t.BreakpointCreateByAddress(a+slide) for a in sites]
def read(a,n):
 e=lldb.SBError();v=p.ReadMemory(a,n,e)
 if not e.Success() or len(v)!=n:raise RuntimeError(str(e))
 return v
def reg(f,n):return f.FindRegister(n).GetValueAsUnsigned()
def fword(f,n):
 v=f.FindRegister(n);d=v.GetData();e=lldb.SBError();q=d.GetFloat(e,0)
 if not e.Success():raise RuntimeError(str(e))
 return struct.pack("<f",q).hex()
def constant(pc,pages,offset,n):return read(((pc+slide)&~4095)+pages*4096+offset,n).hex()
constants={"computeRB":constant(0x18a818ad4,345,0xbe0,16),"computeG":constant(0x18a818ae0,344,0xd08,8),"tileR":constant(0x18a818798,346,0x1e8,4),"tileG":constant(0x18a8187ac,346,0x200,4),"tileB":constant(0x18a8187c0,346,0x1f8,4)}
codeHashes={hex(a):hashlib.sha256(read(a+slide,n)).hexdigest() for a,n in [(0x18a818a8c,0xa8),(0x18a81871c,0xdc),(0x18a8f1d58,0x48)]}
rows=[];errors=[]
for i in range(200):
 p.Continue()
 if p.GetState()!=lldb.eStateStopped:break
 th=p.GetSelectedThread();f=th.GetSelectedFrame();site=sites.get(f.GetPC()-slide)
 if not site:errors.append("unexpected "+str(f.GetFunctionName()));break
 try:
  row={"site":site,"thread":str(th.GetThreadID())}
  if site=="computeInput":row.update(sum=read(reg(f,"x0")+reg(f,"x8"),16).hex(),scale=read(reg(f,"x19")+0x34,4).hex())
  elif site=="computeOutput" or site=="quantizerInput":row["value"]=fword(f,"s0")
  elif site=="tileInput":row["bgra"]=read(reg(f,"x29")-0x2c,4).hex()
  elif site in ("tileOutput","quantizerOutput","delegate"):row["value"]=fword(f,"s8")
  rows.append(row)
 except Exception as e:errors.append(str(e));break
print("LUMA_TRACE",json.dumps({"moduleUUID":m.GetUUIDString(),"constants":constants,"sites":{hex(k):v for k,v in sites.items()},"rows":rows,"errors":errors,"codeHashes":codeHashes}),flush=True)
for b in bps:b.SetEnabled(False)

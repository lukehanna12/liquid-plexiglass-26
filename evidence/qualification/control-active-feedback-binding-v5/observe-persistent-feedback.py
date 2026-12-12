"""Observe the previously admitted callback/observer/descriptor sites in
the launched owned process only. No resource inspection, no active-window
or system process attachment, no debugger writes to values."""
import lldb,json,struct,os,pathlib
t=lldb.debugger.GetSelectedTarget();p=t.GetProcess()
def mod(n):
 m=next(x for x in t.module_iter() if x.GetFileSpec().GetFilename()==n)
 s=m.FindSection("__TEXT");return m,s.GetLoadAddress(t)-s.GetFileAddress()
q,qs=mod("QuartzCore");d,ds=mod("DesignLibrary");u,us=mod("SwiftUICore")
uuids={"QuartzCore":q.GetUUIDString(),"DesignLibrary":d.GetUUIDString(),"SwiftUICore":u.GetUUIDString()}
assert uuids=={"QuartzCore":"C57B87A6-283C-3588-87EF-145BBEE8E257","DesignLibrary":"4A4E8FA7-6AC3-3D6B-B377-FD39089726BA","SwiftUICore":"A8FC6D2D-DFE9-3557-A734-7F2B231F8C97"}
sites={a+qs:n for a,n in {0x18a818ab0:"computeInput",0x18a818b0c:"computeOutput",0x18a818788:"tileInput",0x18a8187e8:"tileOutput",0x18a8f1d58:"quantizerInput",0x18a8f1da0:"quantizerOutput",0x18a8fb198:"delegate"}.items()}
sites[0x22dd026f0+us]="observer"
bps=[t.BreakpointCreateByAddress(a) for a in sites]
bps.append(t.BreakpointCreateByName("lp26_wrapper_marker"))
bps.append(t.BreakpointCreateByName("lp26_checkpoint_marker"))
pathlib.Path(os.environ["LP26_GATE"]).touch()
rows=[];errors=[];phase=-1
def read(a,n):
 e=lldb.SBError();v=p.ReadMemory(a,n,e)
 if not e.Success() or len(v)!=n:raise RuntimeError(str(e))
 return v
def reg(f,n):return f.FindRegister(n).GetValueAsUnsigned()
for _ in range(4000):
 p.Continue()
 if p.GetState()!=lldb.eStateStopped:break
 th=p.GetSelectedThread();f=th.GetFrameAtIndex(0);site=sites.get(f.GetPC())
 try:
  if site is None:
   if "lp26_wrapper_marker" in str(f.GetFunctionName()):
    phase+=1;rows.append({"site":"marker","phase":phase});continue
   if "lp26_checkpoint_marker" in str(f.GetFunctionName()):
    rows.append({"site":"checkpoint","phase":phase});continue
   errors.append("unexpected stop "+str(f.GetFunctionName()));break
  row={"site":site,"phase":phase}
  if site=="computeInput":row.update(sum=read(reg(f,"x0")+reg(f,"x8"),16).hex(),scale=read(reg(f,"x19")+0x34,4).hex())
  elif site=="tileInput":row["bgra"]=read(reg(f,"x29")-0x2c,4).hex()
  elif site in ("delegate","tileOutput","quantizerOutput","quantizerInput","computeOutput"):
   e=lldb.SBError();v=f.FindRegister("s0" if site in ("quantizerInput","computeOutput") else "s8").GetData().GetFloat(e,0)
   if not e.Success():raise RuntimeError(str(e))
   row["word"]=struct.pack("<f",v).hex()
  elif site=="observer":
   x=reg(f,"x0");row["word"]=struct.pack("<I",x&0xffffffff).hex();row["optionalTag"]=(x>>32)&255
  else:row["descriptor"]=read(reg(f,"x20")+0x114,0x21).hex()
  rows.append(row)
 except Exception as e:errors.append(str(e));break
for b in bps:b.SetEnabled(False)
print("FEEDBACK_TRACE",json.dumps({"modules":uuids,"rows":rows,"errors":errors}),flush=True)

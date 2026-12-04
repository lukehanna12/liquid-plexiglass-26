import lldb,hashlib,struct,json
T=lldb.debugger.GetSelectedTarget();P=T.GetProcess()
C=T.FindFunctions('CA::OGL::emit_sdf_bounds_internal',lldb.eFunctionNameTypeAuto);assert C.GetSize()==1
a=C.GetContextAtIndex(0).GetSymbol().GetStartAddress();v=a.GetLoadAddress(T);e=lldb.SBError()
b=P.ReadMemory(v,2932,e);assert e.Success() and hashlib.sha256(b).hexdigest()=='69c68da8a7aff1899da0a914709a07b9802ff0fa5a4946f55d592f0c858b0b42'
bps=[T.BreakpointCreateByAddress(v+off) for off in (1200,1324,1416)]
assert all(x.GetNumLocations()==1 for x in bps)
pending={};rows=[]
for _ in range(200):
 P.Continue()
 if P.GetState()!=lldb.eStateStopped:break
 t=P.GetSelectedThread();f=t.GetFrameAtIndex(0);off=f.GetPC()-v;tid=t.GetThreadID()
 def read(reg,n,fmt):
  val=f.FindRegister(reg);err=lldb.SBError()
  raw=val.GetData().ReadRawData(err,0,n)
  assert err.Success() and len(raw)==n,(reg,err)
  return struct.unpack(fmt,raw)
 if off in (1200,1324):
  h=read("v14",8,"<2f");flags=f.FindRegister("w8").GetValueAsUnsigned()
  row={"mode":4 if off==1200 else 5,"halfExtents":h,"shapeFlags":flags}
  if off==1200:row.update(radius=read("d2",8,"<d")[0],scale=read("d1",8,"<d")[0])
  else:row.update(normalized=(*read("v2",8,"<2f"),read("s4",4,"<f")[0],read("s5",4,"<f")[0]),scale=read("s17",4,"<f")[0])
  pending[tid]=row
 elif off==1416 and tid in pending:
  row=pending.pop(tid);row.update(lanes=(*read("v21",8,"<2f"),read("s9",4,"<f")[0],read("s10",4,"<f")[0]),extent=read("d18",8,"<d")[0],modeOut=read("s6",4,"<f")[0]);rows.append(row)
 else:raise RuntimeError(("unexpected",off))
for bp in bps:bp.SetEnabled(False)
print("TRACE "+json.dumps({"uuid":a.GetModule().GetUUIDString(),"rows":rows,"state":P.GetState()},sort_keys=True))

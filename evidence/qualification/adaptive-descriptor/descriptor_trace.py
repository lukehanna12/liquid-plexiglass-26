import lldb,json,struct,hashlib
t=lldb.debugger.GetSelectedTarget();p=t.GetProcess()
m=next(x for x in t.module_iter() if x.GetFileSpec().GetFilename()=="DesignLibrary")
s=m.FindSection("__TEXT");slide=s.GetLoadAddress(t)-s.GetFileAddress()
sites={0x23ffbca0c:"descriptor",0x23ffbca68:"black",0x23ffbca8c:"white",0x23ffbcab0:"saturation"}
bps=[t.BreakpointCreateByAddress(a+slide) for a in sites]
pending={};rows=[];errors=[]
def read(a,n):
 e=lldb.SBError();v=p.ReadMemory(a,n,e)
 if not e.Success() or len(v)!=n:raise RuntimeError(str(e))
 return v
code=read(0x23ffbca0c+slide,0xb0)
for i in range(240):
 p.Continue()
 if p.GetState()!=lldb.eStateStopped:break
 th=p.GetSelectedThread();f=th.GetSelectedFrame();tid=th.GetThreadID()
 k=sites.get(f.GetPC()-slide)
 if k=="descriptor":
  if tid in pending:errors.append("nested descriptor");break
  raw=read(f.FindRegister("x20").GetValueAsUnsigned()+0x114,0x24)
  pending[tid]={"descriptor":raw.hex(),"boxed":{}}
 elif k in ("black","white","saturation"):
  if tid not in pending:errors.append("unmatched setter");break
  opts=lldb.SBExpressionOptions();opts.SetLanguage(lldb.eLanguageTypeObjC_plus_plus);opts.SetIgnoreBreakpoints(True);opts.SetTimeoutInMicroSeconds(500000)
  v=f.EvaluateExpression("(float)[(id)$x1 floatValue]",opts)
  if not v.GetError().Success():errors.append(str(v.GetError()));break
  e=lldb.SBError();value=v.GetData().GetFloat(e,0)
  if not e.Success():errors.append(str(e));break
  row=pending[tid];row["boxed"][k]=struct.pack("<f",value).hex()
  offset={"black":4,"white":8,"saturation":12}[k]
  if row["boxed"][k]!=row["descriptor"][offset*2:offset*2+8]:errors.append("setter differs from descriptor");break
  if k=="saturation":rows.append(pending.pop(tid))
 else:errors.append("unexpected stop");break
print("DESCRIPTOR_TRACE",json.dumps({"moduleUUID":m.GetUUIDString(),"codeSHA256":hashlib.sha256(code).hexdigest(),"sites":{hex(k):v for k,v in sites.items()},"rows":rows,"errors":errors,"pending":len(pending)}),flush=True)
for b in bps:b.SetEnabled(False)

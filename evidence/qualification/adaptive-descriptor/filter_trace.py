import lldb,json
t=lldb.debugger.GetSelectedTarget();p=t.GetProcess()
bp=t.BreakpointCreateByName("-[CAFilter setValue:forKey:]")
rows=[];count=0;errors=[]
for i in range(300):
 p.Continue()
 if p.GetState()!=lldb.eStateStopped:break
 th=p.GetSelectedThread();f=th.GetSelectedFrame()
 if "CAFilter setValue:forKey:" not in (f.GetFunctionName() or ""):
  errors.append("unexpected stop "+str(f.GetFunctionName()));break
 count+=1
 # Read NSString key in this owned probe only.
 opts=lldb.SBExpressionOptions();opts.SetLanguage(lldb.eLanguageTypeObjC_plus_plus);opts.SetIgnoreBreakpoints(True);opts.SetTimeoutInMicroSeconds(500000)
 v=f.EvaluateExpression("(const char *)[(id)$x3 UTF8String]",opts)
 if v.GetError().Success():
  e=lldb.SBError();key=p.ReadCStringFromMemory(v.GetValueAsUnsigned(),128,e)
  if e.Success() and "FaceColorMatrix" in key:
   frames=[{"name":q.GetFunctionName(),"module":q.GetModule().GetFileSpec().GetFilename(),"fileAddress":hex(q.GetPCAddress().GetFileAddress())} for q in list(th)[:15]]
   rows.append({"key":key,"frames":frames})
 else:
  errors.append(str(v.GetError())[:200])
  if len(errors)>5:break
print("SELECTOR_TRACE",json.dumps({"setterCalls":count,"rows":rows,"errors":errors,"state":p.GetState()}),flush=True)
bp.SetEnabled(False)

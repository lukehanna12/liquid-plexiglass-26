import lldb
def trace(debugger,cmd,result,internal_dict):
 t=debugger.GetSelectedTarget()
 p=t.GetProcess()
 th=p.GetSelectedThread()
 for f in [th.GetFrameAtIndex(1)]:
  fn=f.GetFunction(); sym=f.GetSymbol()
  if fn.IsValid(): start=fn.GetStartAddress(); ins=fn.GetInstructions(t)
  else: start=sym.GetStartAddress(); ins=sym.GetInstructions(t)
  result.PutCString(f"FUNCTION {f.GetFunctionName()} start={start.GetFileAddress():x} instructions={ins.GetSize()}")
  for i in ins:
   op=i.GetMnemonic(t);oper=i.GetOperands(t);comment=i.GetComment(t)
   if op in ('bl','blr','b','br','ret') or 'setContents' in comment or 'SDF' in comment or 'sdf' in comment:
    result.PutCString(f"{i.GetAddress().GetFileAddress():x} {op} {oper} {comment}")
def __lldb_init_module(debugger,internal_dict):
 debugger.HandleCommand('command script add -f trace_lldb.trace nativecalls')

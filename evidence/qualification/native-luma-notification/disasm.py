import lldb
t=lldb.debugger.GetSelectedTarget()
m=next(x for x in t.module_iter() if x.GetFileSpec().GetFilename()=="QuartzCore")
s=m.FindSection("__TEXT");slide=s.GetLoadAddress(t)-s.GetFileAddress()
for addr,count in [(0x18a818a8c,95),(0x18a8f1d58,85),(0x18a8fb078,95),(0x18a81871c,55)]:
 print("FUNCTION",hex(addr),flush=True)
 for i in t.ReadInstructions(t.ResolveLoadAddress(addr+slide),count):
  print(hex(i.GetAddress().GetLoadAddress(t)-slide),i.GetMnemonic(t),i.GetOperands(t),i.GetComment(t),flush=True)

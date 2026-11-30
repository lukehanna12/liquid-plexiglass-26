import lldb,json
t=lldb.debugger.GetSelectedTarget()
m=next(x for x in t.module_iter() if x.GetFileSpec().GetFilename()=="DesignLibrary")
section=m.FindSection("__TEXT")
slide=section.GetLoadAddress(t)-section.GetFileAddress()
base=0x23ffbc48c
print("DESIGN_BASE",hex(slide),m.GetUUIDString())
ins=t.ReadInstructions(t.ResolveLoadAddress(base+slide),440)
for i in ins:
 a=i.GetAddress().GetLoadAddress(t)-slide
 print(hex(a),i.GetMnemonic(t),i.GetOperands(t),i.GetComment(t))

import lldb,json
t=lldb.debugger.GetSelectedTarget();p=t.GetProcess();m=next(x for x in t.module_iter() if x.GetFileSpec().GetFilename()=='DesignLibrary')
def read(a,n):
 e=lldb.SBError();v=p.ReadMemory(a,n,e);assert e.Success();return v
def ptr(a):return int.from_bytes(read(a,8),'little')&0xffffffffffff
mt=m.ResolveFileAddress(0x29ba4d5a8).GetLoadAddress(t);vw=ptr(mt-8)
for off in [0x58,0x60,0x68]:
 a=t.ResolveLoadAddress(ptr(vw+off));s=a.GetSymbol();print('WITNESS',hex(off),hex(a.GetFileAddress()),s.GetName())
 print('\n'.join(str(i) for i in t.ReadInstructions(a,32)))

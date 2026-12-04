import lldb,json
t=lldb.debugger.GetSelectedTarget();p=t.GetProcess();m=next(x for x in t.module_iter() if x.GetFileSpec().GetFilename()=='DesignLibrary')
s=m.FindSection('__TEXT');sl=s.GetLoadAddress(t)-s.GetFileAddress()
b=t.BreakpointCreateByAddress(0x2400278bc+sl)
p.Continue()
f=p.GetSelectedThread().GetFrameAtIndex(0)
def rd(ptr,n):
 e=lldb.SBError();v=p.ReadMemory(ptr,n,e)
 if not e.Success():raise RuntimeError(str(e))
 return v
def reg(k):return f.FindRegister(k).GetValueAsUnsigned()
meta=reg('x0');vt=int.from_bytes(rd(meta-8,8),'little')&0xffffffffffff
size=int.from_bytes(rd(vt+0x40,8),'little');stride=int.from_bytes(rd(vt+0x48,8),'little')
print('LAYOUT',size,stride,flush=True)
for ptr in (reg('x20'),reg('x21')):
 exp=rd(ptr+0x20,1)[0];keys=int.from_bytes(rd(ptr+0x30,8),'little')&0xffffffffffff
 vals=int.from_bytes(rd(ptr+0x38,8),'little')&0xffffffffffff
 for i in range(1<<exp):
  if int.from_bytes(rd(ptr+0x40+(i//64)*8,8),'little')>>(i%64)&1:
   print('ENTRY',i,rd(keys+i*stride,size).hex(),rd(vals+i*8,8).hex())
b.SetEnabled(False)

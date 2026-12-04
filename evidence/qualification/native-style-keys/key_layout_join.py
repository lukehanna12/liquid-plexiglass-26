import lldb,struct,json
t=lldb.debugger.GetSelectedTarget();p=t.GetProcess();m=next(x for x in t.module_iter() if x.GetFileSpec().GetFilename()=='DesignLibrary');s=m.FindSection('__TEXT');slide=s.GetLoadAddress(t)-s.GetFileAddress()
def read(a,n):
 e=lldb.SBError();v=p.ReadMemory(a,n,e);assert e.Success();return v
def u(a,n=4):return int.from_bytes(read(a,n),'little')
def ptr(a):return u(a,8)&0xffffffffffff
def words(a,b):
 q=m.ResolveFileAddress(a);return {'start':hex(a),'end':hex(b),'bytes':read(q.GetLoadAddress(t),b-a).hex(),'instructions':[str(i) for i in t.ReadInstructions(q,(b-a)//4)]}
static=[words(0x24002892c,0x240028978),words(0x2400490e0,0x240049100)]
bp=t.BreakpointCreateByAddress(0x2400278bc+slide);p.Continue()
assert p.GetState()==lldb.eStateStopped
f=p.GetSelectedThread().GetFrameAtIndex(0);mt=f.FindRegister('x0').GetValueAsUnsigned()&0xffffffffffff
desc=ptr(mt+8);vw=ptr(mt-8);q=t.ResolveLoadAddress(desc)
assert q.GetFileAddress()==0x240076e4c
o={'uuid':m.GetUUIDString(),'site':'0x2400278bc','descriptor':hex(q.GetFileAddress()),'size':u(vw+0x40,8),'stride':u(vw+0x48,8),'fieldOffsets':[u(mt+u(desc+24)*8+i*4) for i in range(u(desc+20))],'static':static}
print('KEY_LAYOUT_JOIN',json.dumps(o),flush=True)
bp.SetEnabled(False)

import lldb,json,struct
t=lldb.debugger.GetSelectedTarget();p=t.GetProcess();m=next(x for x in t.module_iter() if x.GetFileSpec().GetFilename()=='SwiftUICore')
def read(a,n):
 e=lldb.SBError();r=p.ReadMemory(m.ResolveFileAddress(a).GetLoadAddress(t),n,e);assert e.Success();return r
# ADRP PC page + 2873 pages
a=(0x22d36f900&~0xfff)+2873*4096
b=0x22d36fba8;end=0x22d36fe60
data=read(a+0x4c8,56)
print('CONST',json.dumps({'base':hex(a+0x4c8),'bytes':data.hex(),'floats':struct.unpack('<14f',data),'setterTail':read(0x22d36fdf0,end-0x22d36fdf0).hex(),'instructions':[str(i) for i in t.ReadInstructions(m.ResolveFileAddress(0x22d36fdf0),(end-0x22d36fdf0)//4)]}),flush=True)

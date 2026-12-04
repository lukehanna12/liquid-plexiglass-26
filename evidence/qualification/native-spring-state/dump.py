import lldb,json
t=lldb.debugger.GetSelectedTarget();p=t.GetProcess()
m=next(x for x in t.module_iter() if x.GetFileSpec().GetFilename()=='SwiftUICore')
d=next(x for x in t.module_iter() if x.GetFileSpec().GetFilename()=='DesignLibrary')
ranges=[(m,0x22da59e0c,0x22da5a898),(m,0x22da5ac8c,0x22da5b18c),(m,0x22d269cc8,0x22d269d00),(m,0x22d26a688,0x22d26a7ec),(d,0x2400205c0,0x240020614),(d,0x24002537c,0x240025418)]
rows=[]
for mod,start,end in ranges:
 a=mod.ResolveFileAddress(start);err=lldb.SBError();v=p.ReadMemory(a.GetLoadAddress(t),end-start,err)
 if not err.Success():raise RuntimeError(str(err))
 ins=[str(i) for i in t.ReadInstructions(a,(end-start)//4)]
 rows.append({'module':mod.GetFileSpec().GetFilename(),'uuid':mod.GetUUIDString(),'start':hex(start),'end':hex(end),'bytes':v.hex(),'instructions':ins})
print('DUMP',json.dumps(rows),flush=True)

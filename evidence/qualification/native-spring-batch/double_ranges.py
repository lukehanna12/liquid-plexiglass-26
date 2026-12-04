import lldb,json
t=lldb.debugger.GetSelectedTarget();p=t.GetProcess();m=next(x for x in t.module_iter() if x.GetFileSpec().GetFilename()=='SwiftUICore')
out=[]
for start,end in [(0x22da59a90,0x22da59e0c),(0x22da5959c,0x22da59a90),(0x22da5ab0c,0x22da5ac8c)]:
 a=m.ResolveFileAddress(start);e=lldb.SBError();b=p.ReadMemory(a.GetLoadAddress(t),end-start,e)
 if not e.Success():raise RuntimeError(str(e))
 out.append({'module':'SwiftUICore','uuid':m.GetUUIDString(),'start':hex(start),'end':hex(end),'bytes':b.hex(),'instructions':[str(i) for i in t.ReadInstructions(a,(end-start)//4)]})
print('RANGES',json.dumps(out),flush=True)

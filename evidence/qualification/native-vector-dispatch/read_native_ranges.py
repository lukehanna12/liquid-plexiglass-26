import lldb,json
t=lldb.debugger.GetSelectedTarget();p=t.GetProcess()
m=next(x for x in t.module_iter() if x.GetFileSpec().GetFilename()=='DesignLibrary')
ranges=[]
for start,end in [(0x24002055c,0x2400205c0),(0x240025270,0x240025330),(0x24002537c,0x240025418),(0x2400205c0,0x240020614)]:
 a=m.ResolveFileAddress(start)
 e=lldb.SBError();v=p.ReadMemory(a.GetLoadAddress(t),end-start,e)
 if not e.Success():raise RuntimeError(str(e))
 ranges.append({'start':hex(start),'end':hex(end),'bytes':v.hex(),'instructions':[str(i) for i in t.ReadInstructions(a,(end-start)//4)]})
print('NATIVE_RANGES',json.dumps({'uuid':m.GetUUIDString(),'ranges':ranges}),flush=True)

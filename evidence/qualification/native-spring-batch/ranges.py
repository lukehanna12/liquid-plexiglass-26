import lldb,json
t=lldb.debugger.GetSelectedTarget();p=t.GetProcess()
mods={m.GetFileSpec().GetFilename():m for m in t.module_iter()}
spec=[('SwiftUICore',0x22d269e4c,0x22d269ee4),('SwiftUICore',0x22d26a240,0x22d26a3fc),('SwiftUICore',0x22d26a800,0x22d26a89c),('DesignLibrary',0x240020758,0x240020824),('DesignLibrary',0x23ffd39bc,0x23ffd3b20),('DesignLibrary',0x240027878,0x240027b40)]
out=[]
for name,start,end in spec:
 m=mods[name];a=m.ResolveFileAddress(start);e=lldb.SBError();b=p.ReadMemory(a.GetLoadAddress(t),end-start,e)
 if not e.Success():raise RuntimeError(str(e))
 ins=[str(i) for i in t.ReadInstructions(a,(end-start)//4)]
 out.append({'module':name,'uuid':m.GetUUIDString(),'start':hex(start),'end':hex(end),'bytes':b.hex(),'instructions':ins})
print('RANGES',json.dumps(out),flush=True)

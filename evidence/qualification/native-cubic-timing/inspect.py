import lldb,json
t=lldb.debugger.GetSelectedTarget();p=t.GetProcess();m=next(x for x in t.module_iter() if x.GetFileSpec().GetFilename()=='SwiftUICore')
out=[]
for start,end in [(0x22d41864c,0x22d4187d0),(0x22d4184bc,0x22d4185f4),(0x22dc41dd0,0x22dc4205c),(0x22d419ee4,0x22d41a10c),(0x22d868698,0x22d8687e0),(0x22dc46df8,0x22dc46fc8)]:
 a=m.ResolveFileAddress(start);e=lldb.SBError();b=p.ReadMemory(a.GetLoadAddress(t),end-start,e)
 assert e.Success()
 out.append({'module':'SwiftUICore','uuid':m.GetUUIDString(),'start':hex(start),'end':hex(end),'bytes':b.hex(),'instructions':[str(i) for i in t.ReadInstructions(a,(end-start)//4)]})
print('DUMP',json.dumps(out),flush=True)

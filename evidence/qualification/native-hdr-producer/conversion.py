import lldb,json
t=lldb.debugger.GetSelectedTarget();p=t.GetProcess();m=next(x for x in t.module_iter() if x.GetFileSpec().GetFilename()=='SwiftUICore')
rows=[]
for a,b in [(0x22d36f8c4,0x22d36fba8),(0x22d36fba8,0x22d36fdf0)]:
 addr=m.ResolveFileAddress(a);e=lldb.SBError();raw=p.ReadMemory(addr.GetLoadAddress(t),b-a,e);assert e.Success()
 rows.append({'start':hex(a),'end':hex(b),'bytes':raw.hex(),'instructions':[str(i) for i in t.ReadInstructions(addr,(b-a)//4)]})
print('CONVERSION',json.dumps({'uuid':m.GetUUIDString(),'rows':rows}),flush=True)

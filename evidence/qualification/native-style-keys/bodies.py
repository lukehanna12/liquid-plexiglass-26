import lldb,json
t=lldb.debugger.GetSelectedTarget();p=t.GetProcess();m=next(x for x in t.module_iter() if x.GetFileSpec().GetFilename()=='DesignLibrary')
rows=[]
for a,b in [(0x2400208dc,0x240020a84),(0x240020a84,0x240020b20),(0x240027878,0x2400278bc),(0x2400250f8,0x24002537c)]:
 ad=m.ResolveFileAddress(a);e=lldb.SBError();raw=p.ReadMemory(ad.GetLoadAddress(t),b-a,e);assert e.Success()
 rows.append({'start':hex(a),'end':hex(b),'bytes':raw.hex(),'instructions':[str(i) for i in t.ReadInstructions(ad,(b-a)//4)]})
print('BODIES',json.dumps({'uuid':m.GetUUIDString(),'rows':rows}),flush=True)

import lldb,json
t=lldb.debugger.GetSelectedTarget();p=t.GetProcess()
m=next(x for x in t.module_iter() if x.GetFileSpec().GetFilename()=='SwiftUICore')
rows=[]
for s in m:
 n=s.GetName() or ''
 if 'Color.ResolvedHDR.animatableData.' in n and ('getter' in n or 'setter' in n) and not n.startswith('property descriptor'):
  a=s.GetStartAddress();b=s.GetEndAddress();size=b.GetFileAddress()-a.GetFileAddress()
  if 0<size<4096:
   e=lldb.SBError();raw=p.ReadMemory(a.GetLoadAddress(t),size,e)
   if e.Success():rows.append({'symbol':n,'start':hex(a.GetFileAddress()),'end':hex(b.GetFileAddress()),'bytes':raw.hex(),'instructions':[str(i) for i in t.ReadInstructions(a,size//4)]})
print('BODIES',json.dumps({'uuid':m.GetUUIDString(),'rows':rows}),flush=True)

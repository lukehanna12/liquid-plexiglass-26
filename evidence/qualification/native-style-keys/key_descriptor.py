import lldb,struct,json
t=lldb.debugger.GetSelectedTarget();p=t.GetProcess();m=next(x for x in t.module_iter() if x.GetFileSpec().GetFilename()=='DesignLibrary')
def read(a,n):
 e=lldb.SBError();v=p.ReadMemory(a,n,e);assert e.Success();return v
def rel(a):return a+struct.unpack('<i',read(a,4))[0]
def string(a):
 e=lldb.SBError();v=p.ReadCStringFromMemory(a,200,e);return v if e.Success() else None
def desc(a):
 flags=int.from_bytes(read(a,4),'little');kind=flags&31
 name=string(rel(a+8));fd=rel(a+16);n=struct.unpack('<I',read(fd+12,4))[0];st=struct.unpack('<H',read(fd+10,2))[0]
 fields=[]
 if n>100:return {}
 for i in range(n):
  r=fd+16+i*st;ty=rel(r+4);raw=read(ty,5);target=None
  if raw[0] in [1,2]:
   v=ty+1+struct.unpack('<i',raw[1:5])[0]
   if raw[0]==2:v=int.from_bytes(read(v,8),'little')&0xffffffffffff
   q=t.ResolveLoadAddress(v);target=[hex(q.GetFileAddress()),string(rel(v+8))]
  fields.append({'name':string(rel(r+8)),'typePrefix':raw.hex() if raw[0] not in [1,2] else str(raw[0]),'target':target})
 q=t.ResolveLoadAddress(a)
 return {'address':hex(q.GetFileAddress()),'name':name,'kind':kind,'fields':fields,'descriptor':read(a,28).hex()}
a=m.ResolveFileAddress(0x240076e4c).GetLoadAddress(t);d=desc(a);rows=[d]
for f in d['fields']:
 if f['target']:
  try:rows.append(desc(m.ResolveFileAddress(int(f['target'][0],16)).GetLoadAddress(t)))
  except Exception as e:print('err',e)
print('KEYDESC',json.dumps({'uuid':m.GetUUIDString(),'rows':rows}),flush=True)

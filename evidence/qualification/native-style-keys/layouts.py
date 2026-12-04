import lldb,struct,json
t=lldb.debugger.GetSelectedTarget();p=t.GetProcess();m=next(x for x in t.module_iter() if x.GetFileSpec().GetFilename()=='DesignLibrary')
def read(a,n):
 e=lldb.SBError();v=p.ReadMemory(a,n,e);assert e.Success(),str(e);return v
def u(a,n=4):return int.from_bytes(read(a,n),'little')
def rel(a):return a+struct.unpack('<i',read(a,4))[0]
def st(a):
 e=lldb.SBError();v=p.ReadCStringFromMemory(a,200,e);return v if e.Success() else None
rows=[]
for a,pg,off in [(0x240076e90,375333,0x620),(0x240076e74,375333,0x5a8),(0x240076020,375442,0x160),(0x240076ee4,375332,0x7f0),(0x240076318,375441,0x978),(0x240076c6c,375350,0xd8),(0x240077724,375309,0x8c8),(0x240076f00,375332,0x880),(0x2400761e8,375442,0x7c8),(0x24007636c,375423,0xb40),(0x240076dec,375338,0x488)]:
 ad=m.ResolveFileAddress(a).GetLoadAddress(t);ac=rel(ad+12);q=t.ResolveLoadAddress(ac);f=q.GetFileAddress();mt=m.ResolveFileAddress((f&~0xfff)+pg*4096+off).GetLoadAddress(t)
 assert u(mt+8,8)&0xffffffffffff==ad
 vw=u(mt-8,8)&0xffffffffffff;size=u(vw+0x40,8);stride=u(vw+0x48,8);kind=u(ad)&31;name=st(rel(ad+8));fd=rel(ad+16);n=u(fd+12);fs=u(fd+10,2)
 fields=[st(rel(fd+16+i*fs+8)) for i in range(n)]
 offsets=[u(mt+u(ad+24)*8+i*4) for i in range(n)] if kind==17 and u(ad+24)>0 else None
 rows.append({'type':name,'descriptor':hex(a),'metadata':hex(t.ResolveLoadAddress(mt).GetFileAddress()),'kind':kind,'size':size,'stride':stride,'fields':fields,'offsets':offsets,'descriptorWords':read(ad,28).hex(),'accessor':hex(f),'accessorWords':read(ac,16).hex()})
print('LAYOUTS',json.dumps({'uuid':m.GetUUIDString(),'rows':rows}),flush=True)

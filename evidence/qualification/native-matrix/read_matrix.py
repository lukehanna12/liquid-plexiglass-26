import lldb,json,struct,hashlib
t=lldb.debugger.GetSelectedTarget()
p=t.GetProcess()
m=next(x for x in t.module_iter() if x.GetFileSpec().GetFilename()=="QuartzCore")
s=m.FindSection("__TEXT")
slide=s.GetLoadAddress(t)-s.GetFileAddress()
addr=0x18a76c358+slide
base=addr&~4095
def read(a,n):
 e=lldb.SBError();data=p.ReadMemory(a,n,e)
 if not e.Success() or len(data)!=n:raise ValueError(str(e))
 return data
raw=read(addr,420)
a=read(base+519*4096+0x578,80)
b=read(base+519*4096+0x5c8,80)
c=read(base+517*4096+0x4f0,16)
print("MATRIX_NATIVE",json.dumps({"addressUnslid":hex(addr-slide),"codeSHA256":hashlib.sha256(raw).hexdigest(),"toYcc":a.hex(),"toRgb":b.hex(),"alphaRow":c.hex()}))

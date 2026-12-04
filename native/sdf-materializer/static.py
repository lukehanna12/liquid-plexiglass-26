import lldb,hashlib,struct,json
T=lldb.debugger.GetSelectedTarget(); P=T.GetProcess()
C=T.FindFunctions('CA::OGL::emit_sdf_bounds_internal',lldb.eFunctionNameTypeAuto); assert C.GetSize()==1
a=C.GetContextAtIndex(0).GetSymbol().GetStartAddress()
v=a.GetLoadAddress(T); e=lldb.SBError(); b=P.ReadMemory(v,2932,e)
assert e.Success() and hashlib.sha256(b).hexdigest()=='69c68da8a7aff1899da0a914709a07b9802ff0fa5a4946f55d592f0c858b0b42'
for i,j,k,n,rd in [(1220,1224,0xe30,8,8),(1388,1392,0xe30,8,8)]:
 w=struct.unpack_from('<I',b,i)[0]; l=struct.unpack_from('<I',b,j)[0]
 assert w&0x9f000000==0x90000000 and w&31==rd and (l>>5)&31==rd and ((l>>10)&4095)*n==k
 imm=((w>>5)&0x7ffff)<<2|((w>>29)&3)
 if imm&(1<<20): imm-=1<<21
 addr=((v+i)&~4095)+(imm<<12)+k
 data=P.ReadMemory(addr,n,e); assert e.Success() and len(data)==n
 print('STATIC',json.dumps(dict(adrp_offset=i,adrp_word=hex(w),load_offset=j,load_word=hex(l),static_address_relative_to_function=addr-v,bytes_le=data.hex(),value=struct.unpack('<d',data)[0])))

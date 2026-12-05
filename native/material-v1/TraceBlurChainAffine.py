import lldb,json,hashlib,struct,collections
t=lldb.debugger.GetSelectedTarget();p=t.GetProcess()
mods={name:next(m for m in t.module_iter() if m.GetFileSpec().GetFilename()==name) for name in ("DesignLibrary","QuartzCore")}
sl={name:mod.FindSection("__TEXT").GetLoadAddress(t)-mod.FindSection("__TEXT").GetFileAddress() for name,mod in mods.items()}
sites={
 "regular_return":("DesignLibrary",0x23ffea588),
 "clear_return":("DesignLibrary",0x23ffbaa90),
 "sdf_consumer":("DesignLibrary",0x23ffbc748),
 "cpu_product":("QuartzCore",0x18a778b50),
 "mapped_copy":("QuartzCore",0x18a639cd0),
 "encoder_bind":("QuartzCore",0x18a639d34),
 "cpu_inputs":("QuartzCore",0x18a778b48),
 "capture_control":("QuartzCore",0x18a681e38),
 "capture_after_override":("QuartzCore",0x18a681e50),
 "cache_copy_before":("QuartzCore",0x18a8eeb64),
 "cache_copy_after":("QuartzCore",0x18a8eeb6c),
 "mipmap_before":("QuartzCore",0x18a8efb48),
 "mipmap_after":("QuartzCore",0x18a8efb60),
 "cache_consumer":("QuartzCore",0x18a67d9d8)}
sites.update({
 "group_other_before":("QuartzCore",0x18a794994),"group_other_after":("QuartzCore",0x18a794998),
 "group_radius_before":("QuartzCore",0x18a794a5c),"group_radius_after":("QuartzCore",0x18a794a60),
 "group_alternate_radius":("QuartzCore",0x18a794a3c),"caller_entry":("QuartzCore",0x18a8ef9b4),
 "before_scale_product":("QuartzCore",0x18a8efaa4),"helper_entry":("QuartzCore",0x18a70e540),
 "helper_level":("QuartzCore",0x18a70e88c),"creator_boolean":("QuartzCore",0x18a80c740),
 "creator_flag":("QuartzCore",0x18a80c7d4),"creator_global_gate":("QuartzCore",0x18a80c730)})
def checked_mem(addr,n):
 e=lldb.SBError();b=p.ReadMemory(addr,n,e)
 assert e.Success() and len(b)==n
 return b
identity={"uuids":{k:v.GetUUIDString().upper() for k,v in mods.items()},"windows":{},"bodies":{}}
assert identity["uuids"]=={'DesignLibrary': '4A4E8FA7-6AC3-3D6B-B377-FD39089726BA', 'QuartzCore': 'C57B87A6-283C-3588-87EF-145BBEE8E257'}
expected={'cache_consumer': '3a4372ee4008d814f2780229add6b9d6a32c8109a5210ac3faed08d2ec7bc8b8', 'cache_copy_after': 'fa6ca826fd56082079060dad95779fbb3e32fc12ecc34af76a8f334546e4ab8f', 'cache_copy_before': 'f44118909ea15ab74a21f73c21d39a8ba92749ef4fdc1ee5e4a81720f30967c1', 'capture_after_override': '1f12dd45407763c6deb64cfb875bca84efb7b40d0880a648904170c488a25166', 'capture_control': '17e8af0e9715e02ff126fb868d18277a38911a86b5d589d02e113270e1b5df5b', 'clear_return': '4dad67e15746e1c09d81876299c46770719cd132efa79addb22b3e621b6b7675', 'cpu_inputs': '396cb6b00a8c8a13711a7b8e7891387656f3cad145e6d9a34fb84a131979ff5b', 'cpu_product': 'cfe55d47f9e31a2342ad162bf37217f3aa95b94510e04f3566b12efcc05d963f', 'encoder_bind': '76e6c73b84a52d4acca75e2d968e190b0d9e87ad2f516b536846607a087cffc8', 'mapped_copy': 'ae5ca7721aba08b4ae94ab82871b7986ee3aeccb0fffc6d15ca960af3b5edfb2', 'mipmap_after': 'e4c6372e6ae54db6eddb251d2ef5762ba6bb3d09a8ae3f7071f255fe8eea69dd', 'mipmap_before': '29b5a9796b6c7116cca05b9137b854311ca5e0d35c4e33ef751da797174d15e2', 'regular_return': '086ead36bf47af31f3169a34cc3ff0efa16eeffd7e48d7420b2b4aeed653efe2', 'sdf_consumer': '0235ff952416adfbf1cd92b41f5fe351bf54abe2c19c74c245642c8642973baa'}
for k,digest in expected.items():
 module,at=sites[k];raw=checked_mem(at+sl[module]-16,32)
 assert hashlib.sha256(raw).hexdigest()==digest,(k,raw.hex())
 identity["windows"][k]=raw.hex()
for name,at,length,digest in [('caller', 6619593140, 500, '8c34adba7c990324ea0bdbf018998e4b707913c5643f891a6c123ea31a05d1ea'), ('helper', 6617621824, 1124, '1524c3ababb78bb6ab618c8ce9cf3479655f8b9e644f063cad2c57dfed3d66b7'), ('writer', 6618171720, 320, '2fbd372c532b79e8e03daac272ab3ff4e4825886854c571e05c0da49d838938c')]:
 raw=checked_mem(at+sl["QuartzCore"],length);assert hashlib.sha256(raw).hexdigest()==digest,name
 identity["bodies"][name]=raw.hex()
GATE_WINDOWS=[('creator_gate', 6618662688, '9f000071e8079f1a49f83090290d6a39290100520801090af50317aae12b803de8c300b9'), ('creator_flag', 6618662840, '882a417909108052eac340b95f01007129119f1a087918120801092a882a0179')]
for name,at,data in GATE_WINDOWS:
 raw=checked_mem(at+sl["QuartzCore"],len(bytes.fromhex(data)));assert raw.hex()==data,name
 identity["bodies"][name]=raw.hex()
bps={key:t.BreakpointCreateByAddress(at+sl[module]) for key,(module,at) in sites.items()}
assert all(b.GetNumLocations()==1 for b in bps.values())
loc={at+sl[module]:key for key,(module,at) in sites.items()}
marker=p.GetSelectedThread().GetSelectedFrame().GetPC()
case=0;events=[];counts=collections.Counter();pending={};errors=[];termination="event_limit"
def reg(f,name):
 v=f.FindRegister(name);return v.GetValueAsUnsigned() if v.IsValid() else 0
def mem(addr,n):
 if not 0x10000<addr<0x7fffffffffff:return b""
 e=lldb.SBError()
 d=p.ReadMemory(addr,n,e)
 return d if e.Success() and d and len(d)==n else b""
def d0(f):
 r=f.FindRegister("d0");e=lldb.SBError()
 v=r.GetData().ReadRawData(e,0,8) if r.IsValid() else b""
 return v if e.Success() and v and len(v)==8 else b""
def pfloat(f):
 for name in ("v1","s1"):
  r=f.FindRegister(name);e=lldb.SBError()
  v=r.GetData().ReadRawData(e,0,4) if r.IsValid() else b""
  if e.Success() and v and len(v)==4:return v
 return b""
print("E2E_P_POSTSTORE_BPS",json.dumps({"slides":{k:hex(v) for k,v in sl.items()},"locations":{k:v.GetNumLocations() for k,v in bps.items()}}),flush=True)
for seq in range(2000):
 p.Continue()
 if p.GetState()!=lldb.eStateStopped:
  termination="process_"+str(p.GetState());break
 th=p.GetSelectedThread();f=th.GetSelectedFrame();pc=f.GetPC()
 if pc==marker:
  nxt=reg(f,"w0")
  if nxt!=case+1:errors.append(["marker",case,nxt])
  case=nxt;counts["marker"]+=1;continue
 kind=loc.get(pc)
 if not kind:
  errors.append(["unplanned_stop",hex(pc),case,th.GetStopReason()]);termination="unplanned_stop";break
 if kind.startswith("group_") or kind in ("caller_entry","before_scale_product","helper_entry","helper_level","creator_boolean","creator_flag","creator_global_gate"):
  def rb(name,size):
   r=f.FindRegister(name);e=lldb.SBError()
   b=r.GetData().ReadRawData(e,0,size) if r.IsValid() else b""
   return b.hex() if e.Success() and len(b)==size else None
  out={"case":case,"stage":kind,"seq":seq,"thread":th.GetThreadID()}
  if kind.startswith("group_"):
   group=reg(f,"x25")
   out.update(group=hex(group),source=hex(reg(f,"x23")),radius=mem(group+0x2cc,4).hex(),other=mem(group+0x2d0,4).hex(),s0=rb("s0",4),s14=rb("s14",4))
  elif kind=="caller_entry":
   group=reg(f,"x1");cache=reg(f,"x2")
   out.update(group=hex(group),cache=hex(cache),radius=mem(group+0x2cc,4).hex(),other=mem(group+0x2d0,4).hex(),capture=mem(cache+0x18,4).hex())
  elif kind=="before_scale_product":
   cache=reg(f,"x19");out.update(cache=hex(cache),capture=mem(cache+0x18,4).hex(),transform=rb("d2",8),scale=rb("d4",8))
  elif kind=="helper_entry":
   out.update(result=hex(reg(f,"x0")),width=reg(f,"w1"),height=reg(f,"w2"),s0=rb("s0",4),s1=rb("s1",4),bounds_ptr=hex(reg(f,"x3")),bounds=mem(reg(f,"x3"),16).hex())
  elif kind=="helper_level":
   out.update(result=hex(reg(f,"x19")),level=reg(f,"w8"),available=reg(f,"w21"))
  elif kind=="creator_global_gate":
   out.update(level=reg(f,"w4"),gate=reg(f,"w9"),pre_boolean=reg(f,"w8"))
  elif kind=="creator_boolean":
   out.update(level=reg(f,"w4"),boolean=reg(f,"w8"))
  else:
   out.update(surface=hex(reg(f,"x20")),flag=reg(f,"w8")&0xffff)
  events.append(out);counts[kind]+=1
 elif kind in ("regular_return","clear_return"):
  raw=d0(f)
  if not raw:errors.append(["unreadable_return",kind,case]);continue
  events.append({"case":case,"stage":kind,"seq":seq,"f64_le":raw.hex(),
                 "thread":th.GetThreadID()})
  counts[kind]+=1
 elif kind=="sdf_consumer":
  source=reg(f,"x20")
  raw=mem(source+0x98,8)
  if not raw:errors.append(["unreadable_sdf_source",case,hex(source)]);continue
  events.append({"case":case,"stage":kind,"seq":seq,"f64_le":raw.hex(),
                 "thread":th.GetThreadID(),"sdf_offset_bytes":0x98})
  counts[kind]+=1
 elif kind=="cpu_inputs":
  def regbits(name,size):
   rr=f.FindRegister(name);e=lldb.SBError()
   v=rr.GetData().ReadRawData(e,0,size) if rr.IsValid() else b""
   return v.hex() if e.Success() and v and len(v)==size else None
  events.append({"case":case,"stage":kind,"seq":seq,"thread":th.GetThreadID(),
                 "radius_input_f32_le":regbits("s10",4),
                 "factor_f32_le":regbits("s1",4),
                 "d8_f64_le":regbits("d8",8),
                 "d9_f64_le":regbits("d9",8)})
  counts[kind]+=1
 elif kind in ("capture_control","capture_after_override","cache_copy_before",
              "cache_copy_after","mipmap_before","mipmap_after","cache_consumer"):
  def m32(addr):
   v=mem(addr,4);return v.hex() if len(v)==4 else None
  def m16(addr):
   v=mem(addr,2);return int.from_bytes(v,"little") if len(v)==2 else None
  out={"case":case,"stage":kind,"seq":seq,"thread":th.GetThreadID()}
  if kind in ("capture_control","capture_after_override"):
   renderer=reg(f,"x22");layer=reg(f,"x20");cache=reg(f,"x27")
   q=mem(renderer+0x408,4)
   out.update({"renderer":hex(renderer),"layer":hex(layer),"cache":hex(cache),
    "control_u32":int.from_bytes(q,"little") if len(q)==4 else None,
    "layer_scale_f32_le":m32(layer+0x48),"captured_f32_le":m32(cache+0x18)})
  elif kind in ("cache_copy_before","cache_copy_after"):
   cache=reg(f,"x4")
   out.update({"cache":hex(cache),"capture_source_f32_le":m32(cache+0x18),
    "copy_target_f32_le":m32(cache+0x1c)})
  elif kind in ("mipmap_before","mipmap_after"):
   cache=reg(f,"x19")
   surface=reg(f,"x0") if kind=="mipmap_before" else 0
   b=mem(cache+0x30,8)
   out.update({"cache":hex(cache),"cache_selected_f32_le":m32(cache+0x1c),
     "surface":hex(surface) if surface else None,
     "surface_flag_u16":m16(surface+0x94) if surface else None,
     "cache_surface":hex(int.from_bytes(b,"little")) if len(b)==8 else None})
  else:
   cache=reg(f,"x27");b=mem(cache+0x30,8)
   out.update({"cache":hex(cache),"cache_selected_f32_le":m32(cache+0x1c),
    "cache_surface":hex(int.from_bytes(b,"little")) if len(b)==8 else None})
  events.append(out);counts[kind]+=1
 elif kind=="cpu_product":
  raw=pfloat(f)
  if not raw:errors.append(["unreadable_cpu_product",case]);continue
  events.append({"case":case,"stage":kind,"seq":seq,"f32_le":raw.hex(),
                 "thread":th.GetThreadID()});counts[kind]+=1
 elif kind=="mapped_copy":
  if reg(f,"x19")!=1 or reg(f,"x21")!=264:continue
  pool=reg(f,"x20");offset=reg(f,"x24")
  mapped=int.from_bytes(mem(pool+0x20,8),"little")
  source=mem(reg(f,"x22"),264);destination=mem(mapped+offset,264)
  if not source or destination!=source:
   errors.append(["copy_bytes_mismatch",case,hex(pool),offset]);continue
  key=(pool,offset)
  pending[key]={"source":source,"case":case,"seq":seq}
  events.append({"case":case,"stage":kind,"seq":seq,"f32_le":source[88:92].hex(),
                 "sha256_264":hashlib.sha256(source).hexdigest(),"bytes264":source.hex(),
                 "thread":th.GetThreadID(),"pool_offset":offset})
  counts[kind]+=1
 elif kind=="encoder_bind":
  pool=reg(f,"x20");offset=reg(f,"x23");key=(pool,offset)
  if key not in pending:continue
  earlier=pending.pop(key)
  metal=reg(f,"x21");bound=int.from_bytes(mem(pool+8,8),"little")
  mapped=int.from_bytes(mem(pool+0x20,8),"little")
  dst=mem(mapped+offset,264)
  if not metal or metal!=bound or dst!=earlier["source"] or earlier["case"]!=case:
   errors.append(["bind_bytes_or_identity",case,earlier["case"],hex(metal),hex(bound)]);continue
  events.append({"case":case,"stage":kind,"seq":seq,"f32_le":dst[88:92].hex(),
                 "sha256_264":hashlib.sha256(dst).hexdigest(),"bytes264":dst.hex(),
                 "thread":th.GetThreadID(),"pool_offset":offset,
                 "matching_copy_seq":earlier["seq"]})
  counts[kind]+=1
 else:errors.append(["unknown_kind",kind])
else:termination="event_limit"
print("E2E_P_POSTSTORE_SUMMARY",json.dumps({"termination":termination,"counts":dict(counts),
 "errors":errors,"pending":[[hex(k[0]),k[1],v["case"]] for k,v in pending.items()],
 "events":events,"identity":identity},sort_keys=True),flush=True)
for b in bps.values():b.SetEnabled(False)

"""Owned-process public Metal draw state, exact buffer extent observations only.
Public MTLBuffer/MTLTexture getters on actual bound owned-process resources. No inspection
of denied helper bodies, descriptor traversal, writes, or active processes.
The probe asserts invisible/non-key state and marks the measured render.
"""
import lldb,json,hashlib,collections
T=lldb.debugger.GetSelectedTarget();P=T.GetProcess()
q=next(m for m in T.module_iter() if m.GetFileSpec().GetFilename()=="QuartzCore")
assert q.GetUUIDString().upper()=="C57B87A6-283C-3588-87EF-145BBEE8E257"
slide=q.FindSection("__TEXT").GetLoadAddress(T)-q.FindSection("__TEXT").GetFileAddress()
def mem(addr,n):
 e=lldb.SBError();raw=P.ReadMemory(addr,n,e)
 assert e.Success() and len(raw)==n,(hex(addr),n,e.GetCString())
 return raw
sites={}
for name,addr,sha in [
 ("copy",0x18a639cd0,"ae5ca7721aba08b4ae94ab82871b7986ee3aeccb0fffc6d15ca960af3b5edfb2"),
 ("bind",0x18a639d34,"76e6c73b84a52d4acca75e2d968e190b0d9e87ad2f516b536846607a087cffc8"),
 ("cache",0x18a67d9d8,"3a4372ee4008d814f2780229add6b9d6a32c8109a5210ac3faed08d2ec7bc8b8"),
 ("cpu",0x18a778b48,"396cb6b00a8c8a13711a7b8e7891387656f3cad145e6d9a34fb84a131979ff5b")]:
 a=addr+slide;assert hashlib.sha256(mem(a-16,32)).hexdigest()==sha;sites[a]=name
for name,sym in [
 ("frame","lp17b_frame"),("end","lp17b_end"),
 ("pipeline","-[AGXG14GFamilyRenderContext setRenderPipelineState:]"),
 ("buffer","-[AGXG14GFamilyRenderContext setFragmentBuffer:offset:atIndex:]"),
 ("offset","-[AGXG14GFamilyRenderContext setFragmentBufferOffset:atIndex:]"),
 ("texture","-[AGXG14GFamilyRenderContext setFragmentTexture:atIndex:]"),
 ("draw","-[AGXG14GFamilyRenderContext drawPrimitives:vertexStart:vertexCount:instanceCount:]"),
 ("indexed","-[AGXG14GFamilyRenderContext drawIndexedPrimitives:indexCount:indexType:indexBuffer:indexBufferOffset:]")]:
 cs=T.FindFunctions(sym);assert cs.GetSize()==1,(name,cs.GetSize())
 c=cs.GetContextAtIndex(0);a=(c.GetFunction().GetStartAddress() if c.GetFunction().IsValid() else c.GetSymbol().GetStartAddress()).GetLoadAddress(T)
 sites[a]=name
bps=[T.BreakpointCreateByAddress(a) for a in sites];assert all(b.GetNumLocations()==1 for b in bps)
def ptr(a):return int.from_bytes(mem(a,8),"little")
def prop(f,obj,selector):
 if not obj:return None
 o=lldb.SBExpressionOptions();o.SetTimeoutInMicroSeconds(250000);o.SetTryAllThreads(False);o.SetIgnoreBreakpoints(True)
 e=f.EvaluateExpression('[(NSObject *)(uintptr_t)'+str(obj)+' performSelector:@selector('+selector+')] ',o)
 return e.GetObjectDescription() if e.IsValid() else None
def scalar(f,obj,selector,kind="unsigned long"):
 if not obj:return None
 o=lldb.SBExpressionOptions();o.SetTimeoutInMicroSeconds(500000);o.SetTryAllThreads(False);o.SetIgnoreBreakpoints(True)
 e=f.EvaluateExpression("("+kind+")[(id)(uintptr_t)"+str(obj)+" "+selector+"]",o)
 if not e.IsValid() or not e.GetError().Success():
  return {"unavailable":e.GetError().GetCString()}
 return e.GetValueAsUnsigned()
def binding(f,st,index,n):
 a=st.get("b"+str(index))
 if a is None:return {"unavailable":"no bound buffer observed"}
 obj,off=a
 length=scalar(f,obj,"length")
 storage=scalar(f,obj,"storageMode")
 # Shared or managed public MTLBuffer only. Exact observed binding extent.
 if not isinstance(length,int) or storage not in (0,1) or off+n>length:
  return {"buffer":hex(obj),"offset":off,"length":length,"storageMode":storage,"unavailable":"not a readable shared buffer extent"}
 base=scalar(f,obj,"contents","void *")
 if not isinstance(base,int) or base==0:return {"unavailable":"public contents unavailable","details":base}
 raw=mem(base+off,n)
 return {"buffer":hex(obj),"offset":off,"length":length,"storageMode":storage,"hex":raw.hex(),"size":n,"sha256":hashlib.sha256(raw).hexdigest()}
def textureInfo(f,obj):
 return {k:scalar(f,obj,k) for k in ["width","height","pixelFormat","mipmapLevelCount","textureType","storageMode"]}
current=None;rows=[];state={};copies={};counts=collections.Counter()
for seq in range(30000):
 P.Continue()
 if P.GetState()!=lldb.eStateStopped:break
 th=P.GetSelectedThread();f=th.GetSelectedFrame();name=sites.get(f.GetPC())
 assert name is not None,hex(f.GetPC())
 reg=lambda k:f.FindRegister(k).GetValueAsUnsigned()
 if name=="frame":
  current={"case":reg("w0"),"events":[]};state={};copies={}
  # Pipeline and buffer state may be established anew in this measured frame.
  continue
 if name=="end":
  assert current is not None and current["case"]==reg("w0")
  rows.append(current);current=None;continue
 if current is None:continue
 ev={"stage":name,"seq":seq,"thread":th.GetThreadID()}
 if name=="cache":
  c=reg("x27");ev.update(cache=hex(c),selected=mem(c+0x1c,4).hex(),surface=hex(ptr(c+0x30)))
 elif name=="cpu":
  def bits(k,n):
   err=lldb.SBError();raw=f.FindRegister(k).GetData().ReadRawData(err,0,n);assert err.Success() and len(raw)==n;return raw.hex()
  ev.update(radius=bits("s10",4),factor=bits("s1",4))
 elif name=="copy":
  n=reg("x21")
  if reg("x19")!=1 or n not in (80,120,128,224,264,272):continue
  pool=reg("x20");off=reg("x24");base=ptr(pool+0x20);buffer=ptr(pool+8)
  raw=mem(reg("x22"),n);assert raw==mem(base+off,n)
  key=(buffer,off);copies[key]=(raw,base,seq)
  ev.update(buffer=hex(buffer),offset=off,size=n,hex=raw.hex())
 elif name=="bind":
  pool=reg("x20");off=reg("x23");buffer=reg("x21");key=(buffer,off)
  if key not in copies:continue
  raw,base,copyseq=copies[key];assert buffer==ptr(pool+8) and mem(base+off,len(raw))==raw
  ev.update(buffer=hex(buffer),offset=off,size=len(raw),copySeq=copyseq,sha256=hashlib.sha256(raw).hexdigest())
 else:
  enc=reg("x0");st=state.setdefault(enc,{});ev["encoder"]=hex(enc)
  if name=="pipeline":
   label=prop(f,reg("x2"),"label");st["pipeline"]=label;ev["label"]=label
  elif name=="buffer":
   i=reg("x4");st["b"+str(i)]=(reg("x2"),reg("x3"));ev.update(index=i,buffer=hex(reg("x2")),offset=reg("x3"))
  elif name=="offset":
   i=reg("x3");prev=st.get("b"+str(i));off=reg("x2")
   if prev:st["b"+str(i)]=(prev[0],off)
   ev.update(index=i,offset=off)
  elif name=="texture":
   i=reg("x3");obj=reg("x2");st["t"+str(i)]=hex(obj);ev.update(index=i,texture=hex(obj))
  else:
   key=st.get("b1");ev.update(pipeline=st.get("pipeline"),textures={k:v for k,v in st.items() if k.startswith("t")})
   # Tghn is the observed two-resource Glass background label, Tghz
   # the retained one-resource analytic no-bleed label. Record only
   # the AIR extent within shared buffer bounds. Do not infer upload size.
   label=st.get("pipeline") or ""
   if "_Tghn" in label or "_Tghz" in label:
    n=224 if "_Tghn" in label else 264
    ev["argumentSnapshot"]=binding(f,st,1,n)
    ev["binding2Prefix"]=binding(f,st,2,2)
    ev["edrSnapshot"]=binding(f,st,6,2)
    ev["resourceInfo"]={k:dict(pointer=v,**textureInfo(f,int(v,16))) for k,v in st.items() if k in ("t3","t4")}

   if key in copies:
    raw,base,copyseq=copies[key];assert mem(base+key[1],len(raw))==raw
    ev.update(size=len(raw),buffer=hex(key[0]),offset=key[1],copySeq=copyseq,sha256=hashlib.sha256(raw).hexdigest())
 counts[name]+=1;current["events"].append(ev)
for b in bps:b.SetEnabled(False)
assert current is None
print("LP17B_TRACE "+json.dumps({"rows":rows,"counts":dict(counts),"state":P.GetState(),"uuid":q.GetUUIDString()},sort_keys=True),flush=True)

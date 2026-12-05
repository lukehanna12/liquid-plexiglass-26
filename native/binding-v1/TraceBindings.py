"""Owned-process argument-copy and native encoder boundary observations only.
Retained instruction windows pin the two previous-pass sites. No inspection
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
 ("bind",0x18a639d34,"76e6c73b84a52d4acca75e2d968e190b0d9e87ad2f516b536846607a087cffc8")]:
 a=addr+slide;assert hashlib.sha256(mem(a-16,32)).hexdigest()==sha;sites[a]=name
for name,sym in [
 ("frame","$s17LP17OwnedBindings5frameyys5Int32VF"),("end","$s17LP17OwnedBindings3endyys5Int32VF"),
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
 if name=="copy":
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
   if key in copies:
    raw,base,copyseq=copies[key];assert mem(base+key[1],len(raw))==raw
    ev.update(size=len(raw),buffer=hex(key[0]),offset=key[1],copySeq=copyseq,sha256=hashlib.sha256(raw).hexdigest())
 counts[name]+=1;current["events"].append(ev)
for b in bps:b.SetEnabled(False)
assert current is None
print("LP17_TRACE "+json.dumps({"rows":rows,"counts":dict(counts),"state":P.GetState(),"uuid":q.GetUUIDString()},sort_keys=True),flush=True)

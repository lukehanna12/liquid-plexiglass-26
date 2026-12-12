// Exact-size, device-owned scratch reuse for sequential compute dispatches.
// Never share in-flight or mapped buffers. A bounded interactive cache also
// retains the common full batch and its differently sized remainder.
const RETAIN_BYTES=4*1024*1024;
export function createBatchExecutor(device,pipeline,bindings,check,{retainSlots=1}={}){
 let idle=[],closed=false;const bytes=s=>s.inputBytes+2*s.size;
 const destroy=s=>{if(s){s.input?.destroy();s.out?.destroy();s.read?.destroy();}};
 function allocate(data,size){
  const s={inputBytes:data.byteLength,size};
  try{
   s.input=device.createBuffer({size:data.byteLength,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST,mappedAtCreation:true});
   new Uint8Array(s.input.getMappedRange()).set(new Uint8Array(data.buffer,data.byteOffset,data.byteLength));s.input.unmap();
   s.out=device.createBuffer({size,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC});
   s.read=device.createBuffer({size,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
   s.bind=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:bindings(s.input,s.out).map((buffer,binding)=>({binding,resource:{buffer}}))});
   return s;
  }catch(e){destroy(s);throw e;}
 }
 function dispose(){closed=true;for(const s of idle)destroy(s);idle=[];}
 async function run(data,size,groups,decode){
  check();
  const limit=Math.min(device.limits.maxBufferSize,device.limits.maxStorageBufferBindingSize);
  if(data.byteLength>limit||size>limit)throw RangeError("GPU batch exceeds binding budget");
  let s=null,ok=false;
  try{
   const index=idle.findIndex(x=>x.inputBytes===data.byteLength&&x.size===size);
   if(index>=0)s=idle.splice(index,1)[0];
   else if(retainSlots===1&&idle.length)destroy(idle.pop());
   if(s)device.queue.writeBuffer(s.input,0,data);
   else s=allocate(data,size);
   const encoder=device.createCommandEncoder(),pass=encoder.beginComputePass();
   pass.setPipeline(pipeline);pass.setBindGroup(0,s.bind);pass.dispatchWorkgroups(groups);pass.end();
   encoder.copyBufferToBuffer(s.out,0,s.read,0,size);device.queue.submit([encoder.finish()]);
   await s.read.mapAsync(GPUMapMode.READ);
   let result;
   try{check();result=decode(s.read.getMappedRange());}finally{s.read.unmap();}
   check();ok=true;return result;
  }finally{
   if(s){
    if(ok&&!closed&&bytes(s)<=RETAIN_BYTES&&!idle.some(x=>x.inputBytes===s.inputBytes&&x.size===s.size)){
     idle.push(s);
     while(idle.length>retainSlots||idle.reduce((n,x)=>n+bytes(x),0)>RETAIN_BYTES)destroy(idle.shift());
    }else destroy(s);
   }
  }
 }
 return {run,dispose};
}


// Source-only transformations. No shader, texture, sample or result cache.
// Full exact body matching makes future changed arithmetic fall back to the
// qualified source. These bounded integer transformations preserve operation
// order, invalid returns and integer rounding.
const oldHalfAlign="fn align(taps:vec4<u32>,w:vec4<u32>)->Aligned{\n var products=vec4<u32>(0u);var scales=vec4<i32>(0);var sharedExponent=-128;\n for(var i=0u;i<4u;i++){\n  let b=taps[i];let e=i32((b>>10u)&31u);\n  if(b>65535u||e==31){return Aligned(0,128);}\n  let m=(b&1023u)+select(0u,1024u,e!=0);\n  if(m==0u||w[i]==0u){continue;}\n  let scale=select(-24,e-25,e!=0);\n  products[i]=m*w[i];scales[i]=scale;\n  sharedExponent=max(sharedExponent,scale+i32(firstLeadingBit(m))+i32(firstLeadingBit(w[i]))-16);\n }\n if(sharedExponent==-128){return Aligned(0,-128);}\n var sum=0;\n for(var i=0u;i<4u;i++){\n  if(products[i]==0u){continue;}\n  let shift=scales[i]+1-sharedExponent;var v=0u;\n  if(shift>=0){v=products[i]<<u32(shift);}\n  else if(shift> -32){v=products[i]>>u32(-shift);}\n  sum+=select(i32(v),-i32(v),(taps[i]&32768u)!=0u);\n }\n return Aligned(sum,sharedExponent);\n}";
const vectorHalfAlign="fn align(taps:vec4<u32>,w:vec4<u32>)->Aligned{\n let e=vec4<i32>((taps>>vec4<u32>(10u))&vec4<u32>(31u));\n if(any(taps>vec4<u32>(65535u))||any(e==vec4<i32>(31))){return Aligned(0,128);}\n let m=(taps&vec4<u32>(1023u))+select(vec4<u32>(0u),vec4<u32>(1024u),e!=vec4<i32>(0));\n let scale=select(vec4<i32>(-24),e-vec4<i32>(25),e!=vec4<i32>(0));\n let products=m*w;\n let ex=select(vec4<i32>(-128),scale+vec4<i32>(firstLeadingBit(m))+vec4<i32>(firstLeadingBit(w))-vec4<i32>(16),(m!=vec4<u32>(0u))&(w!=vec4<u32>(0u)));\n let sharedExponent=max(max(ex.x,ex.y),max(ex.z,ex.w));\n if(sharedExponent==-128){return Aligned(0,-128);}\n let shift=scale+vec4<i32>(1-sharedExponent);\n let left=products<<vec4<u32>(max(shift,vec4<i32>(0)));\n let right=select(vec4<u32>(0u),products>>vec4<u32>(clamp(-shift,vec4<i32>(0),vec4<i32>(31))),shift>vec4<i32>(-32));\n let v=vec4<i32>(select(right,left,shift>=vec4<i32>(0)));\n let signed=select(v,-v,(taps&vec4<u32>(32768u))!=vec4<u32>(0u));\n return Aligned(signed.x+signed.y+signed.z+signed.w,sharedExponent);\n}";
const oldHalfFootprint="struct HalfTaps { words:vec4<u32>, weights:vec2<u32> }\nfn halfTaps(uv:vec2<f32>,index:u32,c:u32)->HalfTaps{\n let l=levels[index];let x=halfAxis(uv.x,l.x);let y=halfAxis(uv.y,l.y);\n let a=texels[l.z+y.lo*l.x+x.lo][c];let b=texels[l.z+y.lo*l.x+x.hi][c];\n let d=texels[l.z+y.hi*l.x+x.lo][c];let e=texels[l.z+y.hi*l.x+x.hi][c];\n // All stored channels are exact finite binary16 words.\n return HalfTaps(vec4<u32>(a,b,d,e),vec2<u32>(x.weight,y.weight));\n}\nfn nativeHalfMip(uv:vec2<f32>,z:f32)->vec4<f32>{\n let last=arrayLength(&levels)-1u;\n let l=clamp(z,0.0,f32(last));\n let q=u32(floor(unpack2x16float(pack2x16float(vec2<f32>(l,0.0))).x*64.0));\n let a=q/64u;let b=min(a+1u,last);let r=q%64u;\n var out=vec4<f32>(0.0);\n for(var c=0u;c<4u;c++){\n  let ta=halfTaps(uv,a,c);let tb=halfTaps(uv,b,c);\n  let w=halfBlend(HalfQuery(ta.words,tb.words,vec4<u32>(ta.weights,tb.weights),vec4<u32>(r,0u,0u,0u)));\n  if(w>65535u){return vec4<f32>(0.0,0.0,0.0,-1.0);}\n  out[c]=unpack2x16float(select(w,0u,(w&32767u)==0u)).x;\n }\n return out;\n}\n";
const sharedHalfFootprint="// All four channels use one spatial footprint. Keep each integer blend\n// and invalid-word test in the original order; do not retain texels across calls.\nstruct HalfFootprint { a:vec4<u32>, b:vec4<u32>, d:vec4<u32>, e:vec4<u32>, weights:vec2<u32> }\nfn halfFootprint(uv:vec2<f32>,index:u32)->HalfFootprint{\n let l=levels[index];let x=halfAxis(uv.x,l.x);let y=halfAxis(uv.y,l.y);\n return HalfFootprint(texels[l.z+y.lo*l.x+x.lo],texels[l.z+y.lo*l.x+x.hi],texels[l.z+y.hi*l.x+x.lo],texels[l.z+y.hi*l.x+x.hi],vec2<u32>(x.weight,y.weight));\n}\nfn nativeHalfMip(uv:vec2<f32>,z:f32)->vec4<f32>{\n let last=arrayLength(&levels)-1u;\n let l=clamp(z,0.0,f32(last));\n let q=u32(floor(unpack2x16float(pack2x16float(vec2<f32>(l,0.0))).x*64.0));\n let a=q/64u;let b=min(a+1u,last);let r=q%64u;\n let ta=halfFootprint(uv,a);let tb=halfFootprint(uv,b);\n let wa=halfWeighted(ta.weights.x,ta.weights.y,64u-r);\n let wb=halfWeighted(tb.weights.x,tb.weights.y,r);\n if(any(vec4<u32>(ta.weights,tb.weights)>vec4<u32>(256u))||r>63u){return vec4<f32>(0.0,0.0,0.0,-1.0);}\n var out=vec4<f32>(0.0);\n for(var c=0u;c<4u;c++){\n  let aa=halfAlign(vec4<u32>(ta.a[c],ta.b[c],ta.d[c],ta.e[c]),wa);\n  let bb=halfAlign(vec4<u32>(tb.a[c],tb.b[c],tb.d[c],tb.e[c]),wb);\n  let ex=max(aa.exponent,bb.exponent);\n  if(ex==128){return vec4<f32>(0.0,0.0,0.0,-1.0);}\n  let w=halfPack(halfRebase(aa,ex)+halfRebase(bb,ex),ex-17);\n  if(w>65535u){return vec4<f32>(0.0,0.0,0.0,-1.0);}\n  out[c]=unpack2x16float(select(w,0u,(w&32767u)==0u)).x;\n }\n return out;\n}\n";
const footprintDependencies=["fn halfAxis(u:f32,n:u32)->HalfAxis{\n // Observe the rounded f32 product's bits before the half-texel shift.\n // Integer Q8 extraction prevents backend FMA contraction from moving ties.\n if(u<=0.0){return HalfAxis(0u,min(1u,n-1u),0u);}\n if(u>=1.0){return HalfAxis(n-1u,n-1u,0u);}\n let bits=bitcast<u32>(u*f32(n));\n if(bits<0x3f000000u){return HalfAxis(0u,min(1u,n-1u),0u);}\n let shift=142u-(bits>>23u);\n let mantissa=(bits&0x7fffffu)|0x800000u;\n let limit=(n-1u)*256u;\n let fixed=min((mantissa>>shift)-128u,limit);\n let rounded=min(((mantissa+(1u<<(shift-1u)))>>shift)-128u,limit);\n let i=fixed>>8u;\n return HalfAxis(i,min(i+1u,n-1u),rounded-i*256u);\n}", "fn halfWeighted(kx:u32,ky:u32,r:u32)->vec4<u32>{\n let a=((256u-kx)*(256u-ky)*r+32u)/64u;\n let b=(kx*(256u-ky)*r+32u)/64u;\n return vec4<u32>(a,b,(256u-kx)*r*4u-a,kx*r*4u-b);\n}", "fn halfBlend(q:HalfQuery)->u32{\n if(any(q.weights>vec4<u32>(256u))||q.flags.x>63u){return 0xffffffffu;}\n let r=q.flags.x;\n let a=halfAlign(q.a,halfWeighted(q.weights.x,q.weights.y,64u-r));\n let b=halfAlign(q.b,halfWeighted(q.weights.z,q.weights.w,r));\n let e=max(a.exponent,b.exponent);\n if(e==128){return 0xffffffffu;}\n return halfPack(halfRebase(a,e)+halfRebase(b,e),e-17);\n}", "struct HalfQuery { a:vec4<u32>, b:vec4<u32>, weights:vec4<u32>, flags:vec4<u32> }", "var<storage,read> texels:array<vec4<u32>>;", "var<storage,read> levels:array<vec4<u32>>;"];
function replaceUnique(source,from,to){
 const i=source.indexOf(from);
 return i>=0&&source.indexOf(from,i+from.length)<0?source.slice(0,i)+to+source.slice(i+from.length):source;
}
export function optimizeGpuShader(source){
 if(typeof source!=="string")return source;
 // The footprint rule inlines part of halfBlend and hoists pure loads and
 // weight calculations. If any of those dependencies changes, keep it raw.
 const shared=footprintDependencies.every(d=>source.includes(d))&&
  (source.match(/\bhalfTaps\b/g)||[]).length===3&&
  (source.match(/\bHalfTaps\b/g)||[]).length===3&&
  !/\b(?:HalfFootprint|halfFootprint)\b/.test(source);
 // Both spelling variants implement the same integer operator.
 for(const [from,to] of [[oldHalfAlign,vectorHalfAlign],[oldHalfAlign.replaceAll("Aligned","HalfAligned").replace("fn align(","fn halfAlign("),vectorHalfAlign.replaceAll("Aligned","HalfAligned").replace("fn align(","fn halfAlign(")]])source=replaceUnique(source,from,to);
 // A future caller of halfTaps outside this original body prevents removal.
 if(shared)source=replaceUnique(source,oldHalfFootprint,sharedHalfFootprint);
 return source;
}
function optimizeLoadedShader(value){
 return Array.isArray(value)?value.map(optimizeGpuShader):optimizeGpuShader(value);
}

// Begin source retrieval after a usable adapter is found, overlapping its
// device request. Settle failures immediately; the owning factory still
// reports them only after acquiring the device and disposes it on failure.
export function startShaderLoad(load){
 const settled=Promise.resolve().then(load).then(optimizeLoadedShader).then(value=>({value}),error=>({error,failed:true}));
 return async()=>{const result=await settled;if(result.failed)throw result.error;return result.value;};
}

// Explicit diagnostic execution session. Only immutable compiled shader
// infrastructure is shared; each evaluator still owns, uploads, validates and
// destroys its source/batch buffers independently. Normal callers remain cold.
let diagnosticSession=null;
const sessionKeys=new Set(["air","appearance","compositor"]);
export function startGpuExecutionSession({coldAcquisitions=2}={}){
 if(coldAcquisitions!==0&&coldAcquisitions!==2)throw RangeError("GPU diagnostic cold acquisition count");
 if(diagnosticSession)throw Error("GPU diagnostic session already active");
 const session={slots:new Map(),seen:new Map(),closed:false,coldAcquisitions};
 diagnosticSession=session;
 const close=()=>{
  if(session.closed)return session.done;
  session.closed=true;if(diagnosticSession===session)diagnosticSession=null;
  session.done=Promise.all([...session.slots.values()].map(pending=>pending.then(slot=>slot.device.destroy(),()=>{})));
  session.slots.clear();return session.done;
 };
 return Object.freeze({close});
}
export async function acquireGpuExecutionDevice(key,unavailable,onAdapter,{storageBytes=0}={}){
 if(!sessionKeys.has(key))throw RangeError("Unknown GPU execution device kind");
 const create=async(beforeDevice)=>{
  const adapter=await globalThis.navigator?.gpu?.requestAdapter({powerPreference:"high-performance"});
  if(!adapter)throw unavailable();
  beforeDevice?.();
  // Request only the exact admitted larger source binding when the adapter
  // supports it. Default limits and diagnostic acquisition stay unchanged.
  const limits=adapter.limits;
  const requiredLimits=storageBytes>128*1024*1024&&storageBytes<=limits.maxStorageBufferBindingSize&&storageBytes<=limits.maxBufferSize?{maxStorageBufferBindingSize:storageBytes,maxBufferSize:Math.max(256*1024*1024,storageBytes)}:undefined;
  const device=await (requiredLimits?adapter.requestDevice({requiredLimits}):adapter.requestDevice());
  return {adapter,device};
 };
 const s=diagnosticSession;
 // Explicit lifecycle witnesses retain two cold acquisitions. Qualification
 // corpora can opt into pooling from first use; the normal API stays cold.
 if(!s||storageBytes>128*1024*1024||(s.seen.get(key)??0)<s.coldAcquisitions){
  if(s)s.seen.set(key,(s.seen.get(key)??0)+1);
  const {adapter,device}=await create(onAdapter);
  return {adapter,device,check:()=>{},release:()=>device.destroy(),
   module:code=>device.createShaderModule({code}),
   pipeline:(module,entryPoint)=>device.createComputePipelineAsync({layout:"auto",compute:{module,entryPoint}})};
 }
 let pending=s.slots.get(key);
 if(!pending){
  pending=create(onAdapter).then(slot=>{
   const entry={...slot,code:null,module:null,pipelines:new Map(),fault:null};
   slot.device.addEventListener("uncapturederror",e=>{entry.fault??=Error(e.error?.message??"GPU error");});
   slot.device.lost.then(()=>{entry.fault??=Error("GPU diagnostic device lost");});
   return entry;
  });
  s.slots.set(key,pending);
 }else onAdapter?.();
 const slot=await pending;
 if(s.closed)throw Error("GPU diagnostic session closed");
 if(slot.fault)throw slot.fault;
 let released=false;
 const check=()=>{if(released||s.closed)throw Error("GPU execution lease unavailable");if(slot.fault)throw slot.fault;};
 return {adapter:slot.adapter,device:slot.device,check,release:()=>{released=true;},
  module(code){
   check();
   if(slot.module){if(slot.code!==code)throw Error("GPU diagnostic shader changed during session");return slot.module;}
   slot.code=code;slot.module=slot.device.createShaderModule({code});return slot.module;
  },
  pipeline(module,entryPoint){
   check();if(module!==slot.module)throw Error("GPU diagnostic module ownership mismatch");
   let p=slot.pipelines.get(entryPoint);
   if(!p){p=slot.device.createComputePipelineAsync({layout:"auto",compute:{module,entryPoint}});slot.pipelines.set(entryPoint,p);}
   return p;
  }};
}

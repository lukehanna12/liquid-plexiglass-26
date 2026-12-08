// Exact-size, device-owned scratch reuse for sequential compute dispatches.
// Never share an in-flight or mapped buffer, never retain more than one idle
// batch, and cap retained storage independent of the admitted batch size.
const RETAIN_BYTES=4*1024*1024;
export function createBatchExecutor(device,pipeline,bindings,check){
 let idle=null,closed=false;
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
 function dispose(){closed=true;destroy(idle);idle=null;}
 async function run(data,size,groups,decode){
  check();
  const limit=Math.min(device.limits.maxBufferSize,device.limits.maxStorageBufferBindingSize);
  if(data.byteLength>limit||size>limit)throw RangeError("GPU batch exceeds binding budget");
  let s=null,ok=false;
  try{
   if(idle){
    s=idle;idle=null;
    if(s.inputBytes!==data.byteLength||s.size!==size){destroy(s);s=null;}
   }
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
    if(ok&&!closed&&!idle&&s.inputBytes+2*s.size<=RETAIN_BYTES)idle=s;
    else destroy(s);
   }
  }
 }
 return {run,dispose};
}


// Begin source retrieval after a usable adapter is found, overlapping its
// device request. Settle failures immediately; the owning factory still
// reports them only after acquiring the device and disposes it on failure.
export function startShaderLoad(load){
 const settled=Promise.resolve().then(load).then(value=>({value}),error=>({error,failed:true}));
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
export async function acquireGpuExecutionDevice(key,unavailable,onAdapter){
 if(!sessionKeys.has(key))throw RangeError("Unknown GPU execution device kind");
 const create=async(beforeDevice)=>{
  const adapter=await globalThis.navigator?.gpu?.requestAdapter({powerPreference:"high-performance"});
  if(!adapter)throw unavailable();
  beforeDevice?.();
  const device=await adapter.requestDevice();
  return {adapter,device};
 };
 const s=diagnosticSession;
 // Explicit lifecycle witnesses retain two cold acquisitions. Qualification
 // corpora can opt into pooling from first use; the normal API stays cold.
 if(!s||(s.seen.get(key)??0)<s.coldAcquisitions){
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

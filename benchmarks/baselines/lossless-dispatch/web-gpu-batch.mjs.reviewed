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

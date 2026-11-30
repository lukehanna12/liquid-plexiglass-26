// Owned explicit appearance evaluator; no automatic native parameter producer.
import {WebGPUUnavailableError} from "./gpu-evaluator.mjs";
import {appearanceQueryLanes} from "./native-appearance.mjs";
export async function createNativeAppearanceEvaluator(){
 const adapter=await globalThis.navigator?.gpu?.requestAdapter({powerPreference:"high-performance"});
 if(!adapter)throw new WebGPUUnavailableError("No WebGPU adapter");
 const device=await adapter.requestDevice(),errors=[];let disposed=false,lost=false;
 const onError=e=>errors.push(e.error?.message??"GPU error");
 device.addEventListener("uncapturederror",onError);device.lost.then(()=>{lost=true;});
 const check=()=>{if(disposed||lost||errors.length)throw Error(errors.join("; ")||"Appearance evaluator unavailable");};
 const dispose=()=>{if(!disposed){disposed=true;device.removeEventListener("uncapturederror",onError);device.destroy();}};
 const limit=Math.min(device.limits.maxStorageBufferBindingSize,device.limits.maxBufferSize);
 try{
  const response=await fetch(new URL("./native-appearance.wgsl",import.meta.url));if(!response.ok)throw Error("Appearance shader unavailable");
  const module=device.createShaderModule({code:await response.text()}),info=await module.getCompilationInfo();
  const error=info.messages.filter(m=>m.type==="error");if(error.length)throw Error(error.map(e=>e.message).join("; "));
  const pipeline=await device.createComputePipelineAsync({layout:"auto",compute:{module,entryPoint:"main"}});check();
  return Object.freeze({adapter:{vendor:adapter.info.vendor,architecture:adapter.info.architecture,isFallbackAdapter:adapter.info.isFallbackAdapter},
   async evaluate(rows){
    check();if(!Array.isArray(rows)||!rows.length||rows.length>65536||rows.length*160>limit)throw RangeError("Invalid appearance batch");
    const input=new Float32Array(rows.length*40);
    rows.forEach((q,i)=>{
     const a=Float32Array.from(appearanceQueryLanes(q));
     if(!a.every(Number.isFinite)||q.kind==="highlight"&&(a[5]===0&&a[6]===0||a[8]<=0||a[13]<=0))throw RangeError("Appearance f32 transport exhausted");
     input.set(a,i*40);
    });
    let src,out,read;
    try{
     src=device.createBuffer({size:input.byteLength,usage:GPUBufferUsage.STORAGE,mappedAtCreation:true});
     new Float32Array(src.getMappedRange()).set(input);src.unmap();
     const size=rows.length*32;
     out=device.createBuffer({size,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC});
     read=device.createBuffer({size,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
     const bind=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[src,out].map((buffer,binding)=>({binding,resource:{buffer}}))});
     const e=device.createCommandEncoder(),pass=e.beginComputePass();pass.setPipeline(pipeline);pass.setBindGroup(0,bind);pass.dispatchWorkgroups(Math.ceil(rows.length/64));pass.end();e.copyBufferToBuffer(out,0,read,0,size);device.queue.submit([e.finish()]);
     await read.mapAsync(GPUMapMode.READ);const data=new Float32Array(read.getMappedRange()).slice();read.unmap();check();
     if(!data.every(Number.isFinite))throw Error("Nonfinite appearance GPU output");
     return rows.map((q,i)=>{const a=data.subarray(i*8,i*8+8);if(a[4]<0)throw RangeError("Unresolved GPU highlight normal");return {rgba:Array.from(a.slice(0,4)),discarded:a[4]===1};});
    }finally{src?.destroy();out?.destroy();read?.destroy();}
   },dispose});
 }catch(e){dispose();throw e;}
}

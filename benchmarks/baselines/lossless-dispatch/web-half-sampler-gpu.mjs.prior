// Standalone integer half compatibility compute; continuous optical rendering is separate.
import {WebGPUUnavailableError} from "./gpu-evaluator.mjs";
export async function createHalfSamplerEvaluator(){
 const adapter=await globalThis.navigator?.gpu?.requestAdapter({powerPreference:"high-performance"});
 if(!adapter)throw new WebGPUUnavailableError("No WebGPU adapter");
 const device=await adapter.requestDevice(),errors=[];let disposed=false,lost=false;
 const onError=e=>errors.push(e.error?.message??"GPU error");
 device.addEventListener("uncapturederror",onError);device.lost.then(()=>{lost=true;});
 const check=()=>{if(disposed||lost||errors.length)throw Error(errors.join("; ")||"Half sampler evaluator unavailable");};
 const dispose=()=>{if(!disposed){disposed=true;device.removeEventListener("uncapturederror",onError);device.destroy();}};
 const limit=Math.min(device.limits.maxStorageBufferBindingSize,device.limits.maxBufferSize);
 try{
  const response=await fetch(new URL("./half-sampler.wgsl",import.meta.url));if(!response.ok)throw Error("Half sampler shader unavailable");
  const module=device.createShaderModule({code:await response.text()}),info=await module.getCompilationInfo();
  const error=info.messages.filter(m=>m.type==="error");if(error.length)throw Error(error.map(e=>e.message).join("; "));
  const pipeline=await device.createComputePipelineAsync({layout:"auto",compute:{module,entryPoint:"main"}});
  check();
  return Object.freeze({adapter:{vendor:adapter.info.vendor,architecture:adapter.info.architecture,isFallbackAdapter:adapter.info.isFallbackAdapter},
   async evaluate(rows){
    check();
    if(!Array.isArray(rows)||!rows.length||rows.length>65536||rows.length*64>limit)throw RangeError("Invalid half sampler batch");
    const input=new Uint32Array(rows.length*16);
    const valid=t=>t?.length===4&&Array.from(t).every(b=>Number.isInteger(b)&&b>=0&&b<=65535&&(b&0x7c00)!==0x7c00);
    rows.forEach(({taps,kx,ky,tapsB=[0,0,0,0],bx=0,by=0,r=0},i)=>{
     if(!valid(taps)||!valid(tapsB)||![kx,ky,bx,by].every(k=>Number.isInteger(k)&&k>=0&&k<=256)||!Number.isInteger(r)||r<0||r>63)throw RangeError("Invalid finite half sampler operand");
     input.set([...taps,...tapsB,kx,ky,bx,by,r,0,0,0],i*16);
    });
    let src,out,read;
    try{
     src=device.createBuffer({size:input.byteLength,usage:GPUBufferUsage.STORAGE,mappedAtCreation:true});
     new Uint32Array(src.getMappedRange()).set(input);src.unmap();
     const size=rows.length*4;
     out=device.createBuffer({size,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC});
     read=device.createBuffer({size,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
     const bind=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[src,out].map((buffer,binding)=>({binding,resource:{buffer}}))});
     const e=device.createCommandEncoder(),pass=e.beginComputePass();
     pass.setPipeline(pipeline);pass.setBindGroup(0,bind);pass.dispatchWorkgroups(Math.ceil(rows.length/64));pass.end();e.copyBufferToBuffer(out,0,read,0,size);device.queue.submit([e.finish()]);
     await read.mapAsync(GPUMapMode.READ);const data=new Uint32Array(read.getMappedRange()).slice();read.unmap();check();
     if(data.some(b=>b>65535))throw Error("Half sampler shader rejected operand");return Uint16Array.from(data);
    }finally{src?.destroy();out?.destroy();read?.destroy();}
   },dispose});
 }catch(e){dispose();throw e;}
}

// Owned explicit native C-stage compatibility evaluator. Native mask, rasterization
// and active-display composition are not inferred.
import {WebGPUUnavailableError} from "./gpu-evaluator.mjs";
const finiteWord=b=>Number.isInteger(b)&&b>=0&&b<=65535&&(b&0x7c00)!==0x7c00;
const finiteColor=a=>a?.length===4&&Array.from(a).every(finiteWord)&&(a[3]<=0x3c00||a[3]===0x8000);
export async function createNativeCompositorEvaluator(){
 const adapter=await globalThis.navigator?.gpu?.requestAdapter({powerPreference:"high-performance"});
 if(!adapter)throw new WebGPUUnavailableError("No WebGPU adapter");
 const device=await adapter.requestDevice(),errors=[];let disposed=false,lost=false;
 const onError=e=>errors.push(e.error?.message??"GPU error");
 device.addEventListener("uncapturederror",onError);device.lost.then(()=>{lost=true;});
 const check=()=>{if(disposed||lost||errors.length)throw Error(errors.join("; ")||"Native compositor evaluator unavailable");};
 const dispose=()=>{if(!disposed){disposed=true;device.removeEventListener("uncapturederror",onError);device.destroy();}};
 const limit=Math.min(device.limits.maxStorageBufferBindingSize,device.limits.maxBufferSize);
 try{
  const response=await fetch(new URL("./native-compositor.wgsl",import.meta.url));if(!response.ok)throw Error("Native compositor shader unavailable");
  const module=device.createShaderModule({code:await response.text()}),info=await module.getCompilationInfo();
  const error=info.messages.filter(m=>m.type==="error");if(error.length)throw Error(error.map(e=>e.message).join("; "));
  const pipeline=await device.createComputePipelineAsync({layout:"auto",compute:{module,entryPoint:"main"}});check();
  return Object.freeze({adapter:{vendor:adapter.info.vendor,architecture:adapter.info.architecture,isFallbackAdapter:adapter.info.isFallbackAdapter},
   async evaluate(rows){
    check();if(!Array.isArray(rows)||!rows.length||rows.length>65536||rows.length*64>limit)throw RangeError("Invalid native compositor batch");
    const input=new Uint32Array(rows.length*16);
    rows.forEach((q,i)=>{
     if(!q||!finiteColor(q.source)||!finiteColor(q.destination))throw RangeError("Finite half colors with unit alpha required");
     if(q.kind==="first")input.set([0,...q.source,...q.destination,0,0,0,0,0,0,0],i*16);
     else if(q.kind==="second"){
      const m=q.maskWord;
      if(!finiteColor(q.destination1)||!finiteWord(m)||m>0x3c00&&m!==0x8000||typeof (q.covered??true)!=="boolean")throw RangeError("Invalid explicit second successor operands");
      input.set([1,...q.source,...q.destination,...q.destination1,m,Number(q.covered??true),0],i*16);
     }else throw RangeError("Unknown successor");
    });
    let src,out,read;
    try{
     src=device.createBuffer({size:input.byteLength,usage:GPUBufferUsage.STORAGE,mappedAtCreation:true});
     new Uint32Array(src.getMappedRange()).set(input);src.unmap();
     const size=rows.length*32;
     out=device.createBuffer({size,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC});
     read=device.createBuffer({size,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
     const bind=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[src,out].map((buffer,binding)=>({binding,resource:{buffer}}))});
     const e=device.createCommandEncoder(),pass=e.beginComputePass();pass.setPipeline(pipeline);pass.setBindGroup(0,bind);pass.dispatchWorkgroups(Math.ceil(rows.length/64));pass.end();e.copyBufferToBuffer(out,0,read,0,size);device.queue.submit([e.finish()]);
     await read.mapAsync(GPUMapMode.READ);const data=new Uint32Array(read.getMappedRange()).slice();read.unmap();check();
     if(data.some(b=>b>65535||(b&0x7fff)>0x7c00))throw Error("Invalid compositor GPU output");
     return rows.map((q,i)=>({color0:Array.from(data.subarray(i*8,i*8+4)),color1:Array.from(data.subarray(i*8+4,i*8+8))}));
    }finally{src?.destroy();out?.destroy();read?.destroy();}
   },dispose});
 }catch(e){dispose();throw e;}
}

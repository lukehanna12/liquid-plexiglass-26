// Continuous rounded-rectangle control layers, final-sample GPU evaluation.
import {WebGPUUnavailableError} from "./gpu-evaluator.mjs";
export async function createControlSolidEvaluator(){
 const adapter=await globalThis.navigator?.gpu?.requestAdapter({powerPreference:"high-performance"});
 if(!adapter)throw new WebGPUUnavailableError("No WebGPU adapter");
 const device=await adapter.requestDevice(),errors=[];let disposed=false,lost=false;
 const listener=e=>errors.push(e.error?.message??"GPU error");device.addEventListener("uncapturederror",listener);device.lost.then(()=>lost=true);
 const check=()=>{if(disposed||lost||errors.length)throw Error(errors.join("; ")||"Control GPU unavailable");};
 const dispose=()=>{if(!disposed){disposed=true;device.removeEventListener("uncapturederror",listener);device.destroy();}};
 try{
  const response=await fetch(new URL("./control-solids.wgsl",import.meta.url));if(!response.ok)throw Error("Control shader unavailable");
  const module=device.createShaderModule({code:await response.text()});const info=await module.getCompilationInfo();const err=info.messages.filter(m=>m.type==="error");if(err.length)throw Error(err.map(m=>m.message).join("; "));
  const pipeline=await device.createComputePipelineAsync({layout:"auto",compute:{module,entryPoint:"main"}});
  return Object.freeze({dispose,adapter:{vendor:adapter.info.vendor,architecture:adapter.info.architecture,isFallbackAdapter:adapter.info.isFallbackAdapter},
   async evaluate(layers,plane,view){
    check();const {width,height,origin,rate}=view,size=plane.byteLength;
    if(!layers.length)return plane;
    const data=new Float32Array(layers.length*12);
    layers.forEach((l,i)=>data.set([l.rect[0]-origin[0],l.rect[1]-origin[1],l.rect[2],l.rect[3],...l.color,l.radius,l.opacity,0,0],i*12));
    const limit=Math.min(device.limits.maxStorageBufferBindingSize,device.limits.maxBufferSize);
    if(!data.every(Number.isFinite)||size>limit||data.byteLength>limit||Math.ceil(width/8)>device.limits.maxComputeWorkgroupsPerDimension||Math.ceil(height/8)>device.limits.maxComputeWorkgroupsPerDimension)throw RangeError("Control GPU transport exhausted");
    const head=new ArrayBuffer(16),dv=new DataView(head);dv.setUint32(0,width,true);dv.setUint32(4,height,true);dv.setUint32(8,layers.length,true);dv.setFloat32(12,1/rate,true);
    const buffers=[];
    const make=(bytes,usage)=>{const b=device.createBuffer({size:bytes.byteLength,usage,mappedAtCreation:true});buffers.push(b);new Uint8Array(b.getMappedRange()).set(new Uint8Array(bytes.buffer??bytes,bytes.byteOffset??0,bytes.byteLength));b.unmap();return b;};
    try{
     const src=make(plane,GPUBufferUsage.STORAGE),ls=make(data,GPUBufferUsage.STORAGE),h=make(head,GPUBufferUsage.UNIFORM);
     const out=device.createBuffer({size,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC});buffers.push(out);
     const read=device.createBuffer({size,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});buffers.push(read);
     const bind=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[src,ls,h,out].map((buffer,binding)=>({binding,resource:{buffer}}))});
     const enc=device.createCommandEncoder(),p=enc.beginComputePass();p.setPipeline(pipeline);p.setBindGroup(0,bind);p.dispatchWorkgroups(Math.ceil(width/8),Math.ceil(height/8));p.end();enc.copyBufferToBuffer(out,0,read,0,size);device.queue.submit([enc.finish()]);await read.mapAsync(GPUMapMode.READ);const result=new Float32Array(read.getMappedRange()).slice();read.unmap();check();if(!result.every(Number.isFinite))throw Error("Nonfinite control frame");return result;
    }finally{for(const b of buffers)b.destroy();}
   }
  });
 }catch(e){dispose();throw e;}
}

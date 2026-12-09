// Independently authored raster geometry. No native compression emulation,
// readback of native resources, or default control-renderer selection.
import {startShaderLoad} from "./gpu-batch.mjs";
import {WebGPUUnavailableError} from "./gpu-evaluator.mjs";
import {planSampledControlMeshV1} from "./sampled-control-mesh-v1.mjs";
export async function createSampledControlMeshEvaluatorV1(){
 const adapter=await globalThis.navigator?.gpu?.requestAdapter({powerPreference:"high-performance"});
 if(!adapter||adapter.info.isFallbackAdapter||adapter.info.vendor!=="apple"||adapter.info.architecture!=="metal-3"||!adapter.features.has("shader-f16"))
  throw new WebGPUUnavailableError("Sampled control mesh requires a nonfallback Apple Metal-3 shader-f16 adapter");
 const device=await adapter.requestDevice({requiredFeatures:["shader-f16"]});
 let disposed=false,lost=false;const errors=[];
 const listener=e=>errors.push(e.error?.message??"GPU error");
 device.addEventListener("uncapturederror",listener);device.lost.then(()=>{lost=true;});
 const check=()=>{if(disposed||lost||errors.length)throw Error(errors.join("; ")||"Sampled control mesh evaluator unavailable");};
 const dispose=()=>{if(!disposed){disposed=true;device.removeEventListener("uncapturederror",listener);device.destroy();}};
 try{
  const source=startShaderLoad(async()=>{const r=await fetch(new URL("./sampled-control-mesh-v1.wgsl",import.meta.url));if(!r.ok)throw Error("Sampled geometry shader unavailable");return r.text();});
  const module=device.createShaderModule({code:await source()}),ci=await module.getCompilationInfo();
  if(ci.messages.some(m=>m.type==="error"))throw Error(ci.messages.filter(m=>m.type==="error").map(m=>m.message).join("; "));
  const bgl=device.createBindGroupLayout({entries:[{binding:0,visibility:GPUShaderStage.FRAGMENT,buffer:{type:"uniform"}}]});
  const layout=device.createPipelineLayout({bindGroupLayouts:[bgl]}),pipes={};
  for(const op of [20,21])pipes[op]=await device.createRenderPipelineAsync({layout,vertex:{module,entryPoint:"vert",buffers:[{arrayStride:32,attributes:[{shaderLocation:0,offset:0,format:"float32x4"},{shaderLocation:1,offset:16,format:"float32x2"}]}]},fragment:{module,entryPoint:"f"+op,targets:[{format:"rgba16float"}]},primitive:{topology:"triangle-list"}});
  check();
  return Object.freeze({adapter:Object.freeze({vendor:adapter.info.vendor,architecture:adapter.info.architecture,isFallbackAdapter:adapter.info.isFallbackAdapter}),storage:"lossless-rgba16float",
   async evaluate(q){
    check();const p=planSampledControlMeshV1(q),[width,height]=p.textureSize,row=Math.ceil(width*8/256)*256;
    if(width>512||height>512||width>device.limits.maxTextureDimension2D||height>device.limits.maxTextureDimension2D||row*height>device.limits.maxBufferSize)throw RangeError("Sampled control mesh exceeds qualified resource bound");
    // Every invocation owns its resources, including concurrent readbacks.
    const owned=[];const keep=x=>{owned.push(x);return x;};
    const buffer=(a,usage)=>{const b=keep(device.createBuffer({size:Math.ceil(a.byteLength/4)*4,usage:usage|GPUBufferUsage.COPY_DST}));device.queue.writeBuffer(b,0,a);return b;};
    try{
     const vb=buffer(p.vertices,GPUBufferUsage.VERTEX),ub=buffer(Float32Array.from([...p.halfExtents,0,p.normalBlend,...p.normalMatrix,...p.shapeLanes]),GPUBufferUsage.UNIFORM);
     const bind=device.createBindGroup({layout:bgl,entries:[{binding:0,resource:{buffer:ub}}]});
     const draws=p.draws.map(d=>({...d,buffer:buffer(d.indices,GPUBufferUsage.INDEX)}));
     const t=keep(device.createTexture({size:[width,height],format:"rgba16float",usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_SRC}));
     const rb=keep(device.createBuffer({size:row*height,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST}));
     const enc=device.createCommandEncoder(),pass=enc.beginRenderPass({colorAttachments:[{view:t.createView(),clearValue:{r:0,g:0,b:0,a:0},loadOp:"clear",storeOp:"store"}]});
     pass.setVertexBuffer(0,vb);pass.setBindGroup(0,bind);
     for(const d of draws){pass.setPipeline(pipes[d.op]);pass.setIndexBuffer(d.buffer,"uint16");pass.drawIndexed(d.indices.length);}
     pass.end();enc.copyTextureToBuffer({texture:t},{buffer:rb,bytesPerRow:row,rowsPerImage:height},[width,height]);device.queue.submit([enc.finish()]);
     await rb.mapAsync(GPUMapMode.READ);
     let words;
     try{check();const src=new Uint16Array(rb.getMappedRange());words=new Uint16Array(width*height*4);for(let y=0;y<height;y++)words.set(src.subarray(y*row/2,y*row/2+width*4),y*width*4);}
     finally{rb.unmap();}
     check();
     if(words.some(w=>(w&0x7c00)===0x7c00))throw RangeError("Undefined/nonfinite sampled control geometry");
     return Object.freeze({width,height,words,storage:"lossless-rgba16float"});
    }finally{for(const r of owned)r.destroy();}
   },dispose});
 }catch(e){dispose();throw e;}
}

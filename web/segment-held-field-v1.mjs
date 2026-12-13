// Native-derived held displacement field before device-specific texture
// compression. The split passes prevent backend contraction from changing
// the Float32 profile and binary16 normal/coverage operands.
import {segmentLensHeldFieldPlanV1} from "./segment-lens-v1.mjs";
import {binary16Bits,decodeBinary16} from "./binary16.mjs";
import {NativeHalfTexture} from "./half-sampler.mjs";
const f=Math.fround,h=x=>decodeBinary16(binary16Bits(x));
import {heldFieldShaderV1} from "./segment-held-field-shader-v1.mjs";
export async function createSegmentHeldFieldEvaluatorV1({device:provided}={}){
 const adapter=provided?null:await globalThis.navigator?.gpu?.requestAdapter({powerPreference:"high-performance"});
 if(!provided&&!adapter)throw Error("WebGPU adapter required for held field");
 const device=provided??await adapter.requestDevice();
 let disposed=false,lost=false;device.lost.then(()=>{lost=true});
 try{
  const m=device.createShaderModule({code:heldFieldShaderV1}),info=await m.getCompilationInfo();
  if(info.messages.some(m=>m.type==="error"))throw Error(info.messages.map(m=>m.message).join("; "));
  const pipeline=entryPoint=>device.createRenderPipelineAsync({layout:"auto",vertex:{module:m,entryPoint:"vert",buffers:[{arrayStride:24,attributes:[{shaderLocation:0,offset:0,format:"float32x4"},{shaderLocation:1,offset:16,format:"float32x2"}]}]},fragment:{module:m,entryPoint,targets:[{format:"rgba32uint"}]},primitive:{topology:"triangle-list"}});
  const pipes=await Promise.all(["profileOperands","normalOperands","alphaOperands"].map(pipeline));
  async function evaluate({rect,stage,generic}){
   if(disposed||lost)throw Error("Held field unavailable");
   if(!Array.isArray(generic)||generic.length!==2||generic.some(x=>typeof x!=="boolean"))throw RangeError("Explicit held shader routes required");
   const p=segmentLensHeldFieldPlanV1({rect,stage}),[w,height]=p.size,row=Math.ceil(w*16/256)*256,resources=[],mapped=[];
   const v=Float32Array.from(p.vertices.flatMap(z=>[f(z[0]*p.matrix[0]+p.matrix[12]),f(z[1]*p.matrix[5]+p.matrix[13]),0,1,z[4],z[5]]));
   try{
    const vb=device.createBuffer({size:v.byteLength,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST});resources.push(vb);device.queue.writeBuffer(vb,0,v);
    const buffers=[],textures=[];
    for(let j=0;j<3;j++){
     const t=device.createTexture({size:[w,height],format:"rgba32uint",usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_SRC});resources.push(t);textures.push(t);
     const rb=device.createBuffer({size:row*height,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST});resources.push(rb);buffers.push(rb);
    }
    const draws=p.parts.map((q,j)=>{
     const ix=Uint16Array.from(q.indices),ib=device.createBuffer({size:ix.byteLength,usage:GPUBufferUsage.INDEX|GPUBufferUsage.COPY_DST});resources.push(ib);device.queue.writeBuffer(ib,0,ix);
     const params=new ArrayBuffer(32),d=new DataView(params);[rect[2]/2,q.prefix[3],p.profile[0]].forEach((x,i)=>d.setFloat32(i*4,x,true));d.setUint32(12,q.op,true);d.setUint32(16,+generic[j],true);
     const ub=device.createBuffer({size:32,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});resources.push(ub);device.queue.writeBuffer(ub,0,params);
     return {ib,count:ix.length,ub};
    });
    const enc=device.createCommandEncoder();
    for(let j=0;j<3;j++){
     const pipe=pipes[j],t=textures[j],rb=buffers[j],pass=enc.beginRenderPass({colorAttachments:[{view:t.createView(),loadOp:"clear",storeOp:"store",clearValue:[0,0,0,0]}]});
     pass.setPipeline(pipe);pass.setScissorRect(...p.definedRect);pass.setVertexBuffer(0,vb);
     for(const d of draws){pass.setBindGroup(0,device.createBindGroup({layout:pipe.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:d.ub}}]}));pass.setIndexBuffer(d.ib,"uint16");pass.drawIndexed(d.count);}
     pass.end();enc.copyTextureToBuffer({texture:t},{buffer:rb,bytesPerRow:row},[w,height]);
    }
    device.queue.submit([enc.finish()]);
    for(const rb of buffers){await rb.mapAsync(GPUMapMode.READ);mapped.push(rb);}
    const a=new Float32Array(buffers[0].getMappedRange()),b=new Uint32Array(buffers[1].getMappedRange()),c=new Uint32Array(buffers[2].getMappedRange()),out=new Uint16Array(w*height*4);
    const [x0,y0,sw,sh]=p.definedRect;
    for(let y=y0;y<y0+sh;y++)for(let x=x0;x<x0+sw;x++){
     const k=y*row/4+x*4,i=(y*w+x)*4,mag=h(a[k+3]),nx=decodeBinary16(b[k+1]),ny=decodeBinary16(b[k+2]),coverage=decodeBinary16(b[k+3]),alpha=decodeBinary16(c[k]);
     if(c[k+3]===0)continue;
     const tx=h(nx+ny*0),ty=h(nx*0+ny),strength=h(mag*coverage),rx=h(strength*h(tx-ty*0)),ry=h(strength*h(tx*0+ty));
     // Both native shader routes compute identical nonzero words. Only
     // generic source-over canonicalizes signed zero. The selected mesh
     // part is determined by the native split grid, not output data.
     const left=p.vertices[1][0]-p.origin[0],right=p.vertices[2][0]-p.origin[0];
     const part=(x+.5<left||x+.5>=right)?0:1;
     out.set([rx,ry,alpha,1].map(v=>binary16Bits(generic[part]&&v===0?0:v)),i);
    }
    if(disposed||lost)throw Error("Held field unavailable");return new NativeHalfTexture(w,height,out);
   }finally{mapped.forEach(x=>x.unmap());resources.forEach(x=>x.destroy());}
  }
  const a=adapter?.info;return Object.freeze({evaluate,adapter:a?Object.freeze({vendor:a.vendor,architecture:a.architecture,isFallbackAdapter:a.isFallbackAdapter}):null,dispose(){if(!disposed){disposed=true;if(!provided)device.destroy();}}});
 }catch(e){if(!provided)device.destroy();throw e;}
}

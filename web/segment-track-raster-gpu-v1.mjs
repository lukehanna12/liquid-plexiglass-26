// V33: independently rasterize the recovered track mesh, including actual
// helper-lane derivatives. No optical output or captured field is reused.
import {segmentTrackMeshV1} from "./segment-track-mesh-v1.mjs";
const f=Math.fround;
const code=`
struct V { @builtin(position) p:vec4f, @location(0) sdf:vec2f, @location(1) uv:vec2f }
struct U { @location(0) a:vec4f, @location(1) b:vec4f }
@vertex fn vert(@location(0) pos:vec4f,@location(1) sdf:vec2f,@location(2) uv:vec2f)->V{return V(pos,sdf,uv);}
@fragment fn frag(in:V)->U{return U(vec4f(in.sdf,in.uv),vec4f(dpdx(in.sdf),dpdy(in.sdf)));}
`;
export async function createSegmentTrackRasterEvaluatorV1({device:provided}={}){
 const adapter=provided?null:await globalThis.navigator?.gpu?.requestAdapter({powerPreference:"high-performance"});
 if(!provided&&!adapter)throw Error("WebGPU adapter required for UIKit raster evaluation");
 const device=provided??await adapter.requestDevice();
 let disposed=false,lost=false;device.lost.then(()=>{lost=true});
 try{
  const module=device.createShaderModule({code});
  const info=await module.getCompilationInfo();
  if(info.messages.some(m=>m.type==="error"))throw Error(info.messages.map(m=>m.message).join("; "));
  const pipeline=await device.createRenderPipelineAsync({layout:"auto",vertex:{module,entryPoint:"vert",buffers:[{arrayStride:32,attributes:[{shaderLocation:0,offset:0,format:"float32x4"},{shaderLocation:1,offset:16,format:"float32x2"},{shaderLocation:2,offset:24,format:"float32x2"}]}]},fragment:{module,entryPoint:"frag",targets:[{format:"rgba32float"},{format:"rgba32float"}]},primitive:{topology:"triangle-list"}});
  async function evaluate({geometry,size}){
   if(disposed||lost)throw Error("UIKit raster evaluator unavailable");
   if(!Array.isArray(size)||size.length!==2||!size.every(n=>Number.isSafeInteger(n)&&n>0&&n<=4096)||size[0]*size[1]>1_048_576)throw RangeError("Invalid UIKit raster attachment");
   const mesh=segmentTrackMeshV1(geometry),[w,h]=size,[x,y,sw,sh]=mesh.scissor;
   if(x<0||y<0||x+sw>w||y+sh>h)throw RangeError("UIKit raster scissor outside attachment");
   const row=Math.ceil(w*16/256)*256,sx=f(2/w),sy=f(-2/h),out=[];
   for(const draw of mesh.draws){
    const v=draw.vertices.slice(),ix=draw.indices,resources=[],mapped=[];
    for(let i=0;i<v.length;i+=8){v[i]=f(v[i]*sx-1);v[i+1]=f(v[i+1]*sy+1);v[i+2]=0;}
    try{
     const vb=device.createBuffer({size:v.byteLength,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST});resources.push(vb);device.queue.writeBuffer(vb,0,v);
     const ib=ix?device.createBuffer({size:ix.byteLength,usage:GPUBufferUsage.INDEX|GPUBufferUsage.COPY_DST}):null;
     if(ib){resources.push(ib);device.queue.writeBuffer(ib,0,ix);}
     const t=[],rb=[];
     for(let j=0;j<2;j++){const a=device.createTexture({size:[w,h],format:"rgba32float",usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_SRC});resources.push(a);t.push(a);const b=device.createBuffer({size:row*h,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});resources.push(b);rb.push(b);}
     // Negative clear sentinel in SDF x is outside the admitted geometry.
     const e=device.createCommandEncoder(),pass=e.beginRenderPass({colorAttachments:t.map((t,i)=>({view:t.createView(),loadOp:"clear",storeOp:"store",clearValue:[i===0?-65504:0,0,0,0]}))});
     pass.setPipeline(pipeline);pass.setScissorRect(x,y,sw,sh);pass.setVertexBuffer(0,vb);
     if(ib){pass.setIndexBuffer(ib,"uint16");pass.drawIndexed(ix.length);}else pass.draw(v.length/8);
     pass.end();for(let j=0;j<2;j++)e.copyTextureToBuffer({texture:t[j]},{buffer:rb[j],bytesPerRow:row},[w,h]);device.queue.submit([e.finish()]);
     const arrays=[];
     for(const b of rb){await b.mapAsync(GPUMapMode.READ);mapped.push(b);const a=new Float32Array(b.getMappedRange()),dest=new Float32Array(w*h*4);for(let j=0;j<h;j++)dest.set(a.subarray(j*row/4,j*row/4+w*4),j*w*4);arrays.push(dest);}
     const coverage=new Uint8Array(w*h);for(let j=0;j<coverage.length;j++){if(arrays[0][j*4]===-65504){arrays[0][j*4]=0;continue;}coverage[j]=1;}
     if(disposed||lost)throw Error("UIKit raster evaluator unavailable");
     out.push(Object.freeze({part:draw.part,interpolants:arrays[0],derivatives:arrays[1],coverage}));
    }finally{mapped.forEach(b=>b.unmap());resources.forEach(b=>b.destroy());}
   }
   return Object.freeze(out);
  }
  const a=adapter?.info;
  return Object.freeze({evaluate,adapter:a?Object.freeze({vendor:a.vendor,architecture:a.architecture,isFallbackAdapter:a.isFallbackAdapter}):null,dispose(){if(!disposed){disposed=true;if(!provided)device.destroy();}}});
 }catch(e){if(!provided)device.destroy();throw e;}
}

// Finite native derivative coverage. Mesh positions are evaluated for the
// actual output attachment, never cached or rescaled. R32Uint transport
// avoids the backend-dependent Float32-to-RGBA16Float storage conversion.
import {segmentLensHeldCornerPlanV1} from "./segment-lens-v1.mjs";
import {segmentRestCompositePlanV1} from "./segment-rest-composite-v1.mjs";
const shader=`
struct V { @builtin(position) p: vec4f, @location(0) @interpolate(linear) circle: vec2f };
@vertex fn vert(@location(0) pos:vec2f,@location(1) uv:vec2f)->V {
 return V(vec4f(pos,0.,1.),uv);
}
@fragment fn frag(in:V)->@location(0) u32 {
 let len=sqrt(dot(in.circle,in.circle));
 let c=clamp((1.-len)/max(fwidth(len),.0001)+.5,0.,1.);
 return (pack2x16float(vec2f(c,0.)) & 65535u) | 65536u;
}`;
const f=Math.fround;
export async function createSegmentRestCoverageEvaluatorV1({device:provided}={}){
 const adapter=provided?null:await globalThis.navigator?.gpu?.requestAdapter({powerPreference:"high-performance"});
 if(!provided&&!adapter)throw Error("WebGPU adapter required for native finite coverage");
 const device=provided??await adapter.requestDevice();
 let disposed=false,lost=false;device.lost.then(()=>{lost=true;});
 try{
  const module=device.createShaderModule({code:shader}),info=await module.getCompilationInfo();
  if(info.messages.some(m=>m.type==="error"))throw Error(info.messages.map(m=>m.message).join("; "));
  const pipeline=await device.createRenderPipelineAsync({layout:"auto",vertex:{module,entryPoint:"vert",buffers:[{arrayStride:16,attributes:[{shaderLocation:0,offset:0,format:"float32x2"},{shaderLocation:1,offset:8,format:"float32x2"}]}]},fragment:{module,entryPoint:"frag",targets:[{format:"r32uint"}]},primitive:{topology:"triangle-list"}});
  async function evaluatePlan(p,size,packed=false,inverse=false){
   if(disposed||lost)throw Error("Segment coverage evaluator unavailable");
   if(!Array.isArray(size)||size.length!==2||!size.every(n=>Number.isSafeInteger(n)&&n>0&&n<=4096)||size[0]*size[1]>16_777_216)throw RangeError("Invalid native coverage attachment");
   const [w,h]=size,[x,y,sw,sh]=p.scissor;
   if(x<0||y<0||x+sw>w||y+sh>h)throw RangeError("Native coverage scissor outside attachment");
   const v=new Float32Array(p.vertices.flatMap(z=>[p.clipSpace?z[0]:f(z[0]*f(2/w)-1),p.clipSpace?z[1]:f(z[1]*f(-2/h)+1),z[6],z[7]])),i=new Uint16Array(p.indices);
   const row=Math.ceil(w*4/256)*256,resources=[];
   let mapped=false,rb;
   try{
    const vb=device.createBuffer({size:v.byteLength,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST});resources.push(vb);
    const ib=device.createBuffer({size:i.byteLength,usage:GPUBufferUsage.INDEX|GPUBufferUsage.COPY_DST});resources.push(ib);
    rb=device.createBuffer({size:row*h,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});resources.push(rb);
    const t=device.createTexture({size:[w,h],format:"r32uint",usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_SRC});resources.push(t);
    device.queue.writeBuffer(vb,0,v);device.queue.writeBuffer(ib,0,i);
    const e=device.createCommandEncoder(),pass=e.beginRenderPass({colorAttachments:[{view:t.createView(),loadOp:"clear",storeOp:"store",clearValue:[0,0,0,0]}]});
    pass.setPipeline(pipeline);pass.setScissorRect(x,y,sw,sh);pass.setVertexBuffer(0,vb);pass.setIndexBuffer(ib,"uint16");pass.drawIndexed(i.length);pass.end();
    e.copyTextureToBuffer({texture:t},{buffer:rb,bytesPerRow:row},[w,h]);device.queue.submit([e.finish()]);
    await rb.mapAsync(GPUMapMode.READ);mapped=true;
    const data=new Uint32Array(rb.getMappedRange()),out=packed?new Uint32Array(w*h):new Uint16Array(w*h);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){const z=data[(y*row+x*4)/4];out[y*w+x]=inverse&&z===0?0x3c00:z;}
    if(disposed||lost)throw Error("Segment coverage evaluator unavailable");return out;
   }finally{if(mapped)rb.unmap();resources.forEach(r=>r.destroy());}
  }
  const a=adapter?.info;
  function evaluateHeldShadowSource({rect}){
   const p=segmentLensHeldCornerPlanV1({rect}),[x,y,w,h]=rect,sw=64*Math.ceil(w/64),sh=64;
   if(!Number.isInteger(x))throw RangeError("Fractional cold shadow source not qualified");
   const sx=f(2/sw),sy=f(-2/sh),tx=f(-1-f(sx*x)),ty=f(1-f(sy*y));
   const r=x+w,b=y+h,c=x+28,e=r-28,m=y+28;
   const vertex=(xx,yy,u,v)=>[f(xx*sx+tx),f(yy*sy+ty),0,1,0,0,u,v];
   const vertices=[
    vertex(x,y,-1,-1),vertex(c,y,0,-1),vertex(c,m,0,0),vertex(x,m,-1,0),
    vertex(e,y,0,-1),vertex(r,y,-1,-1),vertex(r,m,-1,0),vertex(e,m,0,0),
    vertex(x,m,-1,0),vertex(c,m,0,0),vertex(c,b,0,-1),vertex(x,b,-1,-1),
    vertex(e,m,0,0),vertex(r,m,-1,0),vertex(r,b,-1,-1),vertex(e,b,0,-1)
   ];
   return evaluatePlan({vertices,indices:p.indices,scissor:[0,0,w,h],clipSpace:true},[sw,sh],false,true);
  }
  return Object.freeze({evaluate:({geometry,size})=>evaluatePlan(segmentRestCompositePlanV1(geometry),size),evaluatePortal:({plan,size})=>evaluatePlan(plan,size,true),evaluateHeldShadowSource,evaluateHeldCorner:({rect})=>{const p=segmentLensHeldCornerPlanV1({rect});return evaluatePlan({...p,vertices:p.vertices.map(v=>[Math.fround(v[0]*p.matrix[0]+p.matrix[12]),Math.fround(v[1]*p.matrix[5]+p.matrix[13]),0,1,0,0,v[4],v[5]]),clipSpace:true},p.size,false,true);},adapter:a?Object.freeze({vendor:a.vendor,architecture:a.architecture,isFallbackAdapter:a.isFallbackAdapter}):null,dispose(){if(!disposed){disposed=true;if(!provided)device.destroy();}}});
 }catch(e){if(!provided)device.destroy();throw e;}
}

// Resolved finite displacement pass. Coordinates come from the native
// rectangle, three attachment origins and source/field allocation sizes.
import {NativeHalfTexture,copyHalfTransport} from "./half-sampler.mjs";
import {binary16Bits} from "./binary16.mjs";
import {segmentLensWarpSampleV1} from "./segment-lens-v1.mjs";
const f=Math.fround,vec=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);
const size=v=>vec(v,2)&&v.every(n=>Number.isSafeInteger(n)&&n>0&&n<=4096);
export function segmentLensHeldWarpPlanV1({rect,sourceSize,fieldSize,targetSize,sourceOrigin,fieldOrigin,targetOrigin,validSize,scissor,amount}){
 if(!vec(rect,4)||rect[2]<=0||rect[3]<=0||![sourceSize,fieldSize,targetSize,validSize].every(size)||validSize.some((v,i)=>v>sourceSize[i])||![sourceOrigin,fieldOrigin,targetOrigin].every(v=>vec(v,2))||!vec(scissor,4)||!scissor.every(Number.isSafeInteger)||scissor[0]<0||scissor[1]<0||scissor[2]<=0||scissor[3]<=0||scissor[0]+scissor[2]>targetSize[0]||scissor[1]+scissor[3]>targetSize[1]||!Number.isFinite(amount)||Math.abs(amount)>128)throw RangeError("Invalid resolved UIKit warp operands");
 const [x,y,w,h]=rect,[tw,th]=targetSize,[ox,oy]=targetOrigin,sx=f(2/tw),sy=f(-2/th);
 const matrix=[sx,0,0,0,0,sy,0,0,0,0,0,0,f(-1-f(sx*ox)),f(1-f(sy*oy)),0,1];
 const tex=[f(1/sourceSize[0]),f(1/sourceSize[1]),0,0,f(1/fieldSize[0]),f(1/fieldSize[1]),0,0];
 const vertices=[[x,y],[x+w,y],[x+w,y+h],[x,y+h]].map(([x,y])=>Object.freeze([f(x),f(y),0,1,f(x-sourceOrigin[0]),f(y-sourceOrigin[1]),f(x-fieldOrigin[0]),f(y-fieldOrigin[1])]));
 const uniforms=Object.freeze({matrix:Object.freeze([f(amount/sourceSize[0]),0,0,f(amount/sourceSize[1])]),clamp:Object.freeze(validSize.map((v,i)=>f((v-.5)/sourceSize[i]))),offset:Object.freeze([0,0])});
 return Object.freeze({vertices:Object.freeze(vertices),matrix:Object.freeze(matrix),tex:Object.freeze(tex),uniforms,targetSize:Object.freeze([...targetSize]),sourceSize:Object.freeze([...sourceSize]),fieldSize:Object.freeze([...fieldSize]),scissor:Object.freeze([...scissor]),indices:Object.freeze([0,1,2,2,3,0])});
}
const coordsShader=`
struct V{@builtin(position) p:vec4f,@location(0) source:vec2f,@location(1) field:vec2f}
@vertex fn vert(@location(0) pos:vec4f,@location(1) source:vec2f,@location(2) field:vec2f)->V{return V(pos,source,field);}
@fragment fn frag(in:V)->@location(0) vec4f{return vec4f(in.source,in.field);}
`;
const fusedShader=`
enable f16;
struct V{@builtin(position) p:vec4f,@location(0) source:vec2f,@location(1) field:vec2f}
struct U{mat:vec4f,clampUV:vec2f,offset:vec2f}
@group(0) @binding(0) var src:texture_2d<f32>;
@group(0) @binding(1) var fld:texture_2d<f32>;
@group(0) @binding(2) var samp:sampler;
@group(0) @binding(3) var<uniform> u:U;
@vertex fn vert(@location(0) pos:vec4f,@location(1) source:vec2f,@location(2) field:vec2f)->V{return V(pos,source,field);}
@fragment fn frag(in:V)->@location(0) vec4h{
 let f=vec4h(textureSampleLevel(fld,samp,in.field,0.0));
 let delta=vec2f(f.xy)-u.offset;
 let uv=min(u.clampUV,in.source+vec2f(dot(delta,u.mat.xy),dot(delta,u.mat.zw)));
 return vec4h(textureSampleLevel(src,samp,uv,0.0))*f.z;
}`;
export async function createSegmentHeldWarpEvaluatorV1({device:provided}={}){
 const adapter=provided?null:await globalThis.navigator?.gpu?.requestAdapter({powerPreference:"high-performance"});
 if(!provided&&!adapter)throw Error("WebGPU adapter required for finite UIKit warp");
 const device=provided??await adapter.requestDevice({requiredFeatures:["shader-f16"]});
 let disposed=false,lost=false;device.lost.then(()=>{lost=true});
 try{
  const cm=device.createShaderModule({code:coordsShader});
  const cp=await device.createRenderPipelineAsync({layout:"auto",vertex:{module:cm,entryPoint:"vert",buffers:[{arrayStride:32,attributes:[{shaderLocation:0,offset:0,format:"float32x4"},{shaderLocation:1,offset:16,format:"float32x2"},{shaderLocation:2,offset:24,format:"float32x2"}]}]},fragment:{module:cm,entryPoint:"frag",targets:[{format:"rgba32float"}]},primitive:{topology:"triangle-list"}});
  const over={srcFactor:"one",dstFactor:"one-minus-src-alpha",operation:"add"};
  const fm=device.createShaderModule({code:fusedShader});
  const fp=await device.createRenderPipelineAsync({layout:"auto",vertex:{module:fm,entryPoint:"vert",buffers:[{arrayStride:32,attributes:[{shaderLocation:0,offset:0,format:"float32x4"},{shaderLocation:1,offset:16,format:"float32x2"},{shaderLocation:2,offset:24,format:"float32x2"}]}]},fragment:{module:fm,entryPoint:"frag",targets:[{format:"rgba16float",blend:{color:over,alpha:over}}]},primitive:{topology:"triangle-list"}});
  async function evaluate({plan,source,field,destination=null}){
   if(disposed||lost)throw Error("UIKit warp evaluator unavailable");
   if(!(source instanceof NativeHalfTexture)||!(field instanceof NativeHalfTexture)||source.width!==plan.sourceSize[0]||source.height!==plan.sourceSize[1]||field.width!==plan.fieldSize[0]||field.height!==plan.fieldSize[1]||destination!==null&&(!(destination instanceof NativeHalfTexture)||destination.width!==plan.targetSize[0]||destination.height!==plan.targetSize[1]))throw RangeError("Warp texture allocation mismatch");
   const [w,h]=plan.targetSize,row=Math.ceil(w*16/256)*256,resources=[],mapped=[];
   try{
    const v=Float32Array.from(plan.vertices.flatMap(z=>[f(z[0]*plan.matrix[0]+plan.matrix[12]),f(z[1]*plan.matrix[5]+plan.matrix[13]),0,1,f(z[4]*plan.tex[0]),f(z[5]*plan.tex[1]),f(z[6]*plan.tex[4]),f(z[7]*plan.tex[5])]));
    const vb=device.createBuffer({size:v.byteLength,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST});resources.push(vb);device.queue.writeBuffer(vb,0,v);
    const ix=Uint16Array.from(plan.indices),ib=device.createBuffer({size:ix.byteLength,usage:GPUBufferUsage.INDEX|GPUBufferUsage.COPY_DST});resources.push(ib);device.queue.writeBuffer(ib,0,ix);
    const t=device.createTexture({size:[w,h],format:"rgba32float",usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_SRC});resources.push(t);
    const rb=device.createBuffer({size:row*h,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});resources.push(rb);
    const enc=device.createCommandEncoder(),pass=enc.beginRenderPass({colorAttachments:[{view:t.createView(),loadOp:"clear",storeOp:"store",clearValue:[-65504,0,0,0]}]});pass.setPipeline(cp);pass.setScissorRect(...plan.scissor);pass.setVertexBuffer(0,vb);pass.setIndexBuffer(ib,"uint16");pass.drawIndexed(ix.length);pass.end();enc.copyTextureToBuffer({texture:t},{buffer:rb,bytesPerRow:row},[w,h]);device.queue.submit([enc.finish()]);await rb.mapAsync(GPUMapMode.READ);mapped.push(rb);
    const data=new Float32Array(rb.getMappedRange()),words=new Uint16Array(w*h*4),coverage=new Uint8Array(w*h),coords=new Float32Array(w*h*4);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x,k=y*row/4+4*x;if(data[k]===-65504)continue;coverage[i]=1;const p=Array.from(data.subarray(k,k+4));coords.set(p,i*4);words.set(segmentLensWarpSampleV1({source,field,sourceUV:p.slice(0,2),fieldUV:p.slice(2),uniforms:plan.uniforms}).map(binary16Bits),i*4);}
    const isolated=new NativeHalfTexture(w,h,words);
    if(!destination)return Object.freeze({isolated,composited:isolated,coords,coverage});
    const dest=new Uint16Array(w*h*4);destination[copyHalfTransport](dest,null,0);
    // Preserve half-precision fragment output and native hardware blend in one pass.
    // A separately quantized intermediate differs at five native words.
    const d=device.createTexture({size:[w,h],format:"rgba16float",usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_DST|GPUTextureUsage.COPY_SRC});resources.push(d);
    device.queue.writeTexture({texture:d},dest,{bytesPerRow:w*8},[w,h]);
    const upload=t=>{const a=new Uint16Array(t.width*t.height*4);t[copyHalfTransport](a,null,0);const tex=device.createTexture({size:[t.width,t.height],format:"rgba16float",usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST});resources.push(tex);device.queue.writeTexture({texture:tex},a,{bytesPerRow:t.width*8},[t.width,t.height]);return tex;};
    const st=upload(source),ft=upload(field),ub=device.createBuffer({size:32,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});resources.push(ub);
    device.queue.writeBuffer(ub,0,Float32Array.from([...plan.uniforms.matrix,...plan.uniforms.clamp,...plan.uniforms.offset]));
    const sampler=device.createSampler({minFilter:"linear",magFilter:"linear"});
    const row2=Math.ceil(w*8/256)*256,ob=device.createBuffer({size:row2*h,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST});resources.push(ob);
    const enc2=device.createCommandEncoder(),p2=enc2.beginRenderPass({colorAttachments:[{view:d.createView(),loadOp:"load",storeOp:"store"}]});p2.setPipeline(fp);p2.setScissorRect(...plan.scissor);p2.setBindGroup(0,device.createBindGroup({layout:fp.getBindGroupLayout(0),entries:[{binding:0,resource:st.createView()},{binding:1,resource:ft.createView()},{binding:2,resource:sampler},{binding:3,resource:{buffer:ub}}]}));p2.setVertexBuffer(0,vb);p2.setIndexBuffer(ib,"uint16");p2.drawIndexed(ix.length);p2.end();enc2.copyTextureToBuffer({texture:d},{buffer:ob,bytesPerRow:row2},[w,h]);device.queue.submit([enc2.finish()]);await ob.mapAsync(GPUMapMode.READ);mapped.push(ob);
    const result=new Uint16Array(ob.getMappedRange()),out=new Uint16Array(dest);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(coverage[y*w+x])out.set(result.subarray(y*row2/2+x*4,y*row2/2+x*4+4),(y*w+x)*4);
    if(disposed||lost)throw Error("UIKit warp evaluator unavailable");
    return Object.freeze({isolated,composited:new NativeHalfTexture(w,h,out),coords,coverage});
   }finally{mapped.forEach(x=>x.unmap());resources.forEach(x=>x.destroy());}
  }
  const a=adapter?.info;return Object.freeze({evaluate,adapter:a?Object.freeze({vendor:a.vendor,architecture:a.architecture,isFallbackAdapter:a.isFallbackAdapter}):null,dispose(){if(!disposed){disposed=true;if(!provided)device.destroy();}}});
 }catch(e){if(!provided)device.destroy();throw e;}
}

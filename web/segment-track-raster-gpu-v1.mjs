// V33: independently rasterize the recovered track mesh, including actual
// helper-lane derivatives. No optical output or captured field is reused.
import {heldCornerCode} from "./segment-held-field-shader-v1.mjs";
import {segmentLensHeldOpticalMeshV1} from "./segment-held-optical-mesh-v1.mjs";
import {segmentTrackMeshV1} from "./segment-track-mesh-v1.mjs";
import {binary16Bits,decodeBinary16} from "./binary16.mjs";
import {segmentTrackHighlightMeshV1} from "./segment-track-highlight-v1.mjs";
const f=Math.fround;
const code=`
struct V { @builtin(position) p:vec4f, @location(0) sdf:vec2f, @location(1) uv:vec2f }
struct U { @location(0) a:vec4f, @location(1) b:vec4f }
@vertex fn vert(@location(0) pos:vec4f,@location(1) sdf:vec2f,@location(2) uv:vec2f)->V{return V(pos,sdf,uv);}
@fragment fn frag(in:V)->U{return U(vec4f(in.sdf,in.uv),vec4f(dpdx(in.sdf),dpdy(in.sdf)));}
`;
const cornerCode=`
fn hh(x:f32)->f32 {return unpack2x16float(pack2x16float(vec2f(x,0))).x;}
fn sat(x:f32)->f32{return clamp(x,0.,1.);}
fn mix2(a:f32,b:f32,t:f32)->f32{return fma(b,t,fma(-a,t,a));}
fn dot2(a:vec2f)->f32{return fma(a.y,a.y,a.x*a.x);}
fn rs(x:f32)->f32{if(x==0.){return 0.;}return inverseSqrt(x);}
fn corner(p:vec2f,hw:f32,hh0:f32)->vec3f{
 let k:f32=24.*1.5286649465560913;
 let q=abs(p);
 let n=max(vec2f(0), (q+vec2f(k-hw,k-hh0))*(1./k));
 let v=q+vec2f(24.-hw,24.-hh0);let px=max(v,vec2f(0));
 let ds=dot2(n);let rr=rs(ds);let r=ds*rr;let big=max(n.x,n.y);
 var u=0.;if(big>0.){u=sat(min(n.x,n.y)*(1./big));}
 let poly=fma(fma(fma(fma(-.9260540008544922,u,3.1560099124908447),u,-3.6412200927734375),u,1.268030047416687),u,.2685309946537018);
 let den=fma(-poly,(u*u)*sat(r),1.);
 let rounded=fma(ds,rr,1.)-(1./den);
 let sv=max(vec2f(0),fma(n,vec2f(1.5286649465560913),vec2f(-.5286650061607361)));
 let sq=dot2(sv);let smoothed=fma(sq*rs(sq),.6541655659675598,.3458344340324402);
 let a=rounded;let b=smoothed;
 let sign=select(-1.,1.,n.y>n.x);
 let value=mix2(a,b,sat(fma(sign,u,.5-sign)));
 let z=hh(fma(k,hh(value-1.),min(0.,max(hh(v.x),hh(v.y)))));
 let inv=rs(dot2(px));
 var na=vec2f(hh(px.x*inv),hh(px.y*inv));
 if(hh(na.x+na.y)<=0.){na=select(vec2f(0,1),vec2f(1,0),v.x>v.y);}
 na=na*select(vec2f(-1),vec2f(1),p>=vec2f(0));
 let invn=hh(rs(hh(fma(na.y,na.y,hh(na.x*na.x)))));
 return vec3f(z,hh(na.x*invn),hh(na.y*invn));
}
`;
const highlightCode=code.replace("@location(0) sdf:vec2f","@location(0) @interpolate(linear) sdf:vec2f").replace("@location(1) uv:vec2f }","@location(1) @interpolate(flat) uv:vec2f }")+`
${cornerCode}
@fragment fn highlight(in:V)->U {
 let hw=in.uv.x;
 var q:vec3f;
 if(in.uv.y==21.){q=corner(in.sdf,hw,24.);}
 else{
  let v=abs(in.sdf)-vec2f(hw,24.);
  let n=select(vec2f(0.,select(-1.,1.,in.sdf.y>=0.)),vec2f(select(-1.,1.,in.sdf.x>=0.),0.),v.x>v.y);
  q=vec3f(hh(max(v.x,v.y)),n);
 }
 let inv=hh(rs(hh(hh(q.y*q.y)+hh(q.z*q.z))));
 let depth=-q.x*inv;
 return U(vec4f(q,1.),vec4f(abs(dpdx(depth))+abs(dpdy(depth)),0.,0.,0.));
}
`;
const heldHighlightCode=highlightCode.replace(cornerCode,heldCornerCode.replace("let z=hh(hh(k*hh(value-1.))+min(0.,max(hh(v.x),hh(v.y))));","let z=hh(fma(k,hh(value-1.),min(0.,max(hh(v.x),hh(v.y)))));").replace("return vec3f(z,na.x,na.y);","return vec3f(z,hh(na.x*invn),hh(na.y*invn));")).replace("hw,24.","hw,28.").replace("hw,24.","hw,28.");
const computeCode=`
${cornerCode}
@group(0) @binding(0) var<storage,read> src:array<vec4f>;
@group(0) @binding(1) var<storage,read_write> dst:array<vec4f>;
@compute @workgroup_size(32) fn main(@builtin(global_invocation_id) id:vec3u){
 if(id.x>=arrayLength(&src)){return;}
 let q=src[id.x];dst[id.x]=vec4f(corner(q.xy,q.z,q.w),1.);
}
`;
const heldGeometryCode=`
${heldCornerCode.replace("let z=hh(hh(k*hh(value-1.))+min(0.,max(hh(v.x),hh(v.y))));","let z=hh(fma(k,hh(value-1.),min(0.,max(hh(v.x),hh(v.y)))));").replace("return vec3f(z,na.x,na.y);","return vec3f(z,hh(na.x*invn),hh(na.y*invn));")}
@group(0) @binding(0) var<storage,read> src:array<vec4f>;
@group(0) @binding(1) var<storage,read_write> dst:array<vec4f>;
@compute @workgroup_size(32) fn main(@builtin(global_invocation_id) id:vec3u){
 if(id.x>=arrayLength(&src)){return;}
 let q=src[id.x];var g:vec3f;
 if(q.w==4.){g=corner(q.xy,q.z,28.);}
 else{let v=vec2f(hh(abs(q.x)-q.z),hh(abs(q.y)-28.));g=vec3f(max(v.x,v.y),select(vec2f(0.,select(-1.,1.,q.y>=0.)),vec2f(select(-1.,1.,q.x>=0.),0.),v.x>v.y));}
 dst[id.x]=vec4f(g,1.);
}`;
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
  const hm=device.createShaderModule({code:highlightCode});
  const hi=await hm.getCompilationInfo();
  if(hi.messages.some(m=>m.type==="error"))throw Error(hi.messages.map(m=>m.message).join("; "));
  const hp=await device.createRenderPipelineAsync({layout:"auto",vertex:{module:hm,entryPoint:"vert",buffers:[{arrayStride:32,attributes:[{shaderLocation:0,offset:0,format:"float32x4"},{shaderLocation:1,offset:16,format:"float32x2"},{shaderLocation:2,offset:24,format:"float32x2"}]}]},fragment:{module:hm,entryPoint:"highlight",targets:[{format:"rgba32float"},{format:"rgba32float"}]},primitive:{topology:"triangle-list"}});
  const hhm=device.createShaderModule({code:heldHighlightCode});
  const hhp=await device.createRenderPipelineAsync({layout:"auto",vertex:{module:hhm,entryPoint:"vert",buffers:[{arrayStride:32,attributes:[{shaderLocation:0,offset:0,format:"float32x4"},{shaderLocation:1,offset:16,format:"float32x2"},{shaderLocation:2,offset:24,format:"float32x2"}]}]},fragment:{module:hhm,entryPoint:"highlight",targets:[{format:"rgba32float"},{format:"rgba32float"}]},primitive:{topology:"triangle-list"}});
  const cm=device.createShaderModule({code:computeCode});
  const ci=await cm.getCompilationInfo();
  if(ci.messages.some(m=>m.type==="error"))throw Error(ci.messages.map(m=>m.message).join("; "));
  const cp=await device.createComputePipelineAsync({layout:"auto",compute:{module:cm,entryPoint:"main"}});
  const heldModule=device.createShaderModule({code:heldGeometryCode});
  const heldPipeline=await device.createComputePipelineAsync({layout:"auto",compute:{module:heldModule,entryPoint:"main"}});
  async function evaluateHeld(geometry){
   const size=geometry.targetSize,[w,h]=size,hw=geometry.rect[2]/2,draws=await evaluateMesh(segmentLensHeldOpticalMeshV1(geometry),size),result=[];
   for(const draw of draws){
    const ids=[],values=[];
    for(let i=0;i<draw.coverage.length;i++)if(draw.coverage[i]){
     ids.push(i);const k=i*4,x=draw.interpolants[k],y=draw.interpolants[k+1],d=draw.derivatives,dx=(i%w)%2===0?1:-1,dy=Math.floor(i/w)%2===0?1:-1,part=Math.abs(draw.part);
     values.push(x,y,hw,part,f(x+dx*d[k]),f(y+dx*d[k+1]),hw,part,f(x+dy*d[k+2]),f(y+dy*d[k+3]),hw,part,x,f(y-7),hw,4);
    }
    if(!ids.length){result.push(draw);continue;}
    const a0=Float32Array.from(values),n=a0.byteLength,resources=[];let r,mapped=false;
    try{
     const a=device.createBuffer({size:n,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST});resources.push(a);
     const b=device.createBuffer({size:n,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC});resources.push(b);
     r=device.createBuffer({size:n,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST});resources.push(r);device.queue.writeBuffer(a,0,a0);
     const group=device.createBindGroup({layout:heldPipeline.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:a}},{binding:1,resource:{buffer:b}}]});
     const e=device.createCommandEncoder(),pass=e.beginComputePass();pass.setPipeline(heldPipeline);pass.setBindGroup(0,group);pass.dispatchWorkgroups(Math.ceil(values.length/4/32));pass.end();e.copyBufferToBuffer(b,0,r,0,n);device.queue.submit([e.finish()]);await r.mapAsync(GPUMapMode.READ);mapped=true;
     const data=new Float32Array(r.getMappedRange()),fields=new Float32Array(w*h*16);
     for(let j=0;j<ids.length;j++)fields.set(data.subarray(j*16,j*16+16),ids[j]*16);
     result.push(Object.freeze({...draw,fields}));
    }finally{if(mapped)r.unmap();resources.forEach(x=>x.destroy());}
   }
   return Object.freeze(result);
  }
  async function highlightCompute(geometry,size,held=false){
   const mesh=segmentTrackHighlightMeshV1(geometry,held);
   const raw=await evaluateMesh({projection:mesh.projection,scissor:mesh.scissor,draws:[mesh.draws[0]]},size);
   const [w,h]=size,hw=geometry.rect[2]/2;
   const results=[];
   for(const draw of raw){
    const ids=[],values=[];
    for(let i=0;i<draw.coverage.length;i++){
     if(!draw.coverage[i])continue;
     ids.push(i);
     const k=4*i,x=draw.interpolants[k],y=draw.interpolants[k+1],dx=(i%w)%2===0?1:-1,dy=Math.floor(i/w)%2===0?1:-1;
     values.push(x,y,hw,held?4:24,f(x+dx*draw.derivatives[k]),f(y+dx*draw.derivatives[k+1]),hw,held?4:24,f(x+dy*draw.derivatives[k+2]),f(y+dy*draw.derivatives[k+3]),hw,held?4:24);
    }
    const a0=Float32Array.from(values),n=a0.byteLength,resources=[];
    try{
     const a=device.createBuffer({size:n,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST});resources.push(a);
     const b=device.createBuffer({size:n,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC});resources.push(b);
     const r=device.createBuffer({size:n,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST});resources.push(r);
     device.queue.writeBuffer(a,0,a0);
     const group=device.createBindGroup({layout:(held?heldPipeline:cp).getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:a}},{binding:1,resource:{buffer:b}}]});
     const e=device.createCommandEncoder(),pass=e.beginComputePass();pass.setPipeline(held?heldPipeline:cp);pass.setBindGroup(0,group);pass.dispatchWorkgroups(Math.ceil(values.length/4/32));pass.end();e.copyBufferToBuffer(b,0,r,0,n);device.queue.submit([e.finish()]);await r.mapAsync(GPUMapMode.READ);
     const data=new Float32Array(r.getMappedRange()),field=new Float32Array(w*h*4),derivatives=new Float32Array(w*h*4),hh=x=>{return decodeBinary16(binary16Bits(x))},depth=k=>f(-data[k]*hh(1/Math.sqrt(hh(hh(data[k+1]*data[k+1])+(held?data[k+2]*data[k+2]:hh(data[k+2]*data[k+2]))))));
     for(let j=0;j<ids.length;j++){const i=ids[j],k=j*12;field.set(data.subarray(k,k+4),i*4);derivatives[i*4]=f(Math.abs(f(depth(k+4)-depth(k)))+Math.abs(f(depth(k+8)-depth(k))));}
     r.unmap();results.push(Object.freeze({part:draw.part,field,derivatives,coverage:draw.coverage}));
    }finally{resources.forEach(x=>x.destroy());}
   }
   const center=await evaluateMesh({projection:mesh.projection,scissor:mesh.scissor,draws:[mesh.draws[1]]},size,hw,held);
   results.push(center[0]);
   return Object.freeze(results);
  }
  async function evaluateMesh(mesh,size,hw=0,held=false){
   if(disposed||lost)throw Error("UIKit raster evaluator unavailable");
   if(!Array.isArray(size)||size.length!==2||!size.every(n=>Number.isSafeInteger(n)&&n>0&&n<=4096)||size[0]*size[1]>1_048_576)throw RangeError("Invalid UIKit raster attachment");
   const [w,h]=size,[x,y,sw,sh]=mesh.scissor;
   if(x<0||y<0||x+sw>w||y+sh>h)throw RangeError("UIKit raster scissor outside attachment");
   const row=Math.ceil(w*16/256)*256,sx=f(2/w),sy=f(-2/h),out=[];
   for(const draw of mesh.draws){
    const v=draw.vertices.slice(),ix=draw.indices,resources=[],mapped=[];
    for(let i=0;i<v.length;i+=8){v[i]=f(v[i]*sx+(mesh.projection?.[12]??-1));v[i+1]=f(v[i+1]*sy+(mesh.projection?.[13]??1));v[i+2]=0;if(hw){v[i+6]=hw;v[i+7]=draw.part;}}
    try{
     const vb=device.createBuffer({size:v.byteLength,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST});resources.push(vb);device.queue.writeBuffer(vb,0,v);
     const ib=ix?device.createBuffer({size:ix.byteLength,usage:GPUBufferUsage.INDEX|GPUBufferUsage.COPY_DST}):null;
     if(ib){resources.push(ib);device.queue.writeBuffer(ib,0,ix);}
     const t=[],rb=[];
     for(let j=0;j<2;j++){const a=device.createTexture({size:[w,h],format:"rgba32float",usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_SRC});resources.push(a);t.push(a);const b=device.createBuffer({size:row*h,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});resources.push(b);rb.push(b);}
     // Negative clear sentinel in SDF x is outside the admitted geometry.
     const e=device.createCommandEncoder(),pass=e.beginRenderPass({colorAttachments:t.map((t,i)=>({view:t.createView(),loadOp:"clear",storeOp:"store",clearValue:[i===0?-65504:0,0,0,0]}))});
     pass.setPipeline(hw?(held?hhp:hp):pipeline);pass.setScissorRect(x,y,sw,sh);pass.setVertexBuffer(0,vb);
     if(ib){pass.setIndexBuffer(ib,"uint16");pass.drawIndexed(ix.length);}else pass.draw(v.length/8);
     pass.end();for(let j=0;j<2;j++)e.copyTextureToBuffer({texture:t[j]},{buffer:rb[j],bytesPerRow:row},[w,h]);device.queue.submit([e.finish()]);
     const arrays=[];
     for(const b of rb){await b.mapAsync(GPUMapMode.READ);mapped.push(b);const a=new Float32Array(b.getMappedRange()),dest=new Float32Array(w*h*4);for(let j=0;j<h;j++)dest.set(a.subarray(j*row/4,j*row/4+w*4),j*w*4);arrays.push(dest);}
     const coverage=new Uint8Array(w*h);for(let j=0;j<coverage.length;j++){if(arrays[0][j*4]===-65504){arrays[0][j*4]=0;continue;}coverage[j]=1;}
     if(disposed||lost)throw Error("UIKit raster evaluator unavailable");
     out.push(Object.freeze(hw?{part:draw.part,field:arrays[0],derivatives:arrays[1],coverage}:{part:draw.part,interpolants:arrays[0],derivatives:arrays[1],coverage}));
    }finally{mapped.forEach(b=>b.unmap());resources.forEach(b=>b.destroy());}
   }
   return Object.freeze(out);
  }
  const a=adapter?.info;
  return Object.freeze({evaluate:({geometry,size})=>evaluateMesh(segmentTrackMeshV1(geometry),size),evaluateHighlights:({geometry,size})=>highlightCompute(geometry,size),evaluateHeld,evaluateHeldHighlights:geometry=>highlightCompute(geometry,geometry.targetSize,true),adapter:a?Object.freeze({vendor:a.vendor,architecture:a.architecture,isFallbackAdapter:a.isFallbackAdapter}):null,dispose(){if(!disposed){disposed=true;if(!provided)device.destroy();}}});
 }catch(e){if(!provided)device.destroy();throw e;}
}

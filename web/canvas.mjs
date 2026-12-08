import {packPrefix,WebGPUUnavailableError} from "./gpu-evaluator.mjs";
import {startShaderLoad} from "./gpu-batch.mjs";
import {ContinuousScene} from "./sampling.mjs";
import * as sdk from "./api-core.mjs";
const makeQuery=(...a)=>sdk.makeQuery(...a),sample=(...a)=>sdk.sample(...a);
import {precisionPlan,renderCPU} from "./precision.mjs";

const srgb=x=>{x=Math.max(0,Math.min(1,x));return x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055;};
function transport(scene,integrator){
 const source=scene.toFloat32();
 if(!source.every(Number.isFinite))throw RangeError("Source outside f32 transport domain");
 const meta=Float32Array.from([scene.width,scene.height,0,0,...scene.step,integrator==="prefix"?1:0,1]);
 if(!meta.every(Number.isFinite)||meta[4]<=0||meta[5]<=0)throw RangeError("Source lattice outside f32 transport domain");
 return {source,meta,prefix:integrator==="prefix"?packPrefix(scene.width,scene.height,source):new Float32Array(4)};
}
export async function createCanvasRenderer(canvas,scene,{path=null,integrator="direct",offscreen=false}={}){
 if(!(scene instanceof ContinuousScene)||!["prefix","direct"].includes(integrator)||typeof offscreen!=="boolean")throw TypeError("Fixed source and valid integrator required");
 if(!canvas||typeof canvas!=="object"||!Number.isSafeInteger(canvas.width)||!Number.isSafeInteger(canvas.height)||(!offscreen&&typeof canvas.getContext!=="function"))throw TypeError("Canvas or offscreen dimensions required");
 const adapter=await globalThis.navigator?.gpu?.requestAdapter();
 if(!adapter)throw new WebGPUUnavailableError();
 const shaderSource=startShaderLoad(()=>Promise.all(["vector-path.wgsl","continuous.wgsl","canvas.wgsl"].map(async name=>{
  const response=await fetch(new URL(name,import.meta.url));
  if(!response.ok)throw Error("Shader unavailable: "+name);
  return response.text();
 })));
 const device=await adapter.requestDevice();
 let context=null;
 const buffers=[],errors=[];
 let disposed=false,lost=false,target=null,targetView=null,lastFrame=null,reading=false;
 const uniformData=new Float32Array(72);
 const onError=e=>errors.push(e.error?.message??"Uncaptured WebGPU error");
 device.addEventListener("uncapturederror",onError);
 const deviceLost=device.lost.then(info=>{
  lost=true;
  if(!disposed)errors.push(info.message||"Device lost");
  return Object.freeze({reason:info.reason,message:info.message,disposed});
 });
 function alive(){
  if(disposed)throw Error("Renderer disposed");
  if(lost||errors.length)throw Error(errors.join("; ")||"Device lost");
 }
 function make(data,usage){
  if(data.byteLength>device.limits.maxBufferSize)throw RangeError("GPU buffer exceeds device limit");
  const b=device.createBuffer({size:data.byteLength,usage,mappedAtCreation:true});
  buffers.push(b);
  new Uint8Array(b.getMappedRange()).set(new Uint8Array(data.buffer,data.byteOffset,data.byteLength));
  b.unmap();return b;
 }
 function dispose(){
  if(disposed)return;
  disposed=true;lastFrame=null;device.removeEventListener("uncapturederror",onError);
  try{context?.unconfigure();}finally{try{target?.destroy();target=null;targetView=null;for(const b of buffers)b.destroy();}finally{device.destroy();}}
 }
 try{
  context=offscreen?null:canvas.getContext("webgpu");
  if(!offscreen&&!context)throw new WebGPUUnavailableError("WebGPU canvas unavailable");
  const code=await shaderSource();
  const shader=device.createShaderModule({code:code.join("\n")});
  const info=await shader.getCompilationInfo();
  const compilationErrors=info.messages.filter(x=>x.type==="error");
  if(compilationErrors.length)throw Error(compilationErrors.map(x=>x.message).join("\n"));
  const format=offscreen?"rgba8unorm":navigator.gpu.getPreferredCanvasFormat();
  context?.configure({device,format,alphaMode:"premultiplied",usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_DST});
  const pipeline=await device.createRenderPipelineAsync({layout:"auto",vertex:{module:shader,entryPoint:"vertexMain"},fragment:{module:shader,entryPoint:"fragmentMain",targets:[{format}]},primitive:{topology:"triangle-list"}});
  const limit=Math.min(device.limits.maxStorageBufferBindingSize,device.limits.maxBufferSize);
  if(scene.width*scene.height*16>limit||integrator==="prefix"&&(scene.width+1)*(scene.height+1)*32>limit)throw RangeError("Source exceeds GPU binding budget");
  const initial=transport(scene,integrator);
  const src=make(initial.source,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST);
  const meta=make(initial.meta,GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST);
  const vector=make(path?.curves??new Float32Array(12),GPUBufferUsage.STORAGE);
  const prefix=make(initial.prefix,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST);
  const uniform=make(new Float32Array(72),GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST);
  const bind=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[[1,src],[2,meta],[4,vector],[5,prefix],[6,uniform]].map(([binding,buffer])=>({binding,resource:{buffer}}))});
  alive();
  return {
   adapter:adapter.info,
   get lastRoute(){return lastFrame?.route??null;},
   get status(){return disposed?"disposed":lost||errors.length?"failed":"ready";},
   deviceLost,
   // Replace only source samples and their logical lattice. No optical field is
   // rasterized or rescaled. Shape and pipeline resources remain stable.
   updateScene(next){
    alive();if(reading)throw Error("Frame readback in progress");
    if(!(next instanceof ContinuousScene)||next.width!==scene.width||next.height!==scene.height)throw RangeError("Scene dimensions changed; create a new renderer");
    const t=transport(next,integrator);
    device.queue.writeBuffer(src,0,t.source);
    device.queue.writeBuffer(meta,0,t.meta);
    device.queue.writeBuffer(prefix,0,t.prefix);
    scene=next;lastFrame=null;
   },
   draw(surface,{origin=[0,0],density=1,magnification=1,samples=2}={},state={}){
    alive();if(reading)throw Error("Frame readback in progress");
    lastFrame=null;
    const width=canvas.width,height=canvas.height;
    if(!Number.isSafeInteger(samples)||samples<1||samples>4||Math.max(width,height)>device.limits.maxTextureDimension2D)throw RangeError("Invalid canvas viewport");
    const viewport={width,height,origin,density,magnification,samples};
    // Optional for the immutable historical baseline module in regression tests.
    surface=sdk.resolveSceneMaterial?.(surface,scene)??surface;
    const plan=precisionPlan(surface,scene,viewport);
    if(plan.route==="unsupported")throw RangeError("Coordinate precision exhausted; rebase or use higher precision");
    const identity=surface.glass.style==="identity";
    if(!identity&&surface.path!==path)throw Error("Vector path must match renderer construction");
    // A fragment cannot return unresolved curve diagnostics to the host.
    const route=identity?"identity":surface.path?"cpu":plan.route;
    if(route==="cpu"){
     const rgba=renderCPU(surface,scene,viewport,state,sample,{...plan,route:"cpu"},srgb);
     const bytes=Uint8Array.from(rgba,v=>Math.round(Math.max(0,Math.min(1,v))*255));
     if(offscreen){lastFrame={width,height,route,bytes};return;}
     if(format==="bgra8unorm")for(let i=0;i<bytes.length;i+=4){const b=bytes[i];bytes[i]=bytes[i+2];bytes[i+2]=b;}
     else if(format!=="rgba8unorm")throw Error("Unsupported canvas fallback format");
     device.queue.writeTexture({texture:context.getCurrentTexture()},bytes,{bytesPerRow:width*4},[width,height]);
     lastFrame={width,height,route};return;
    }
    if(!identity){
     const q=makeQuery(surface,...origin,state),data=uniformData;
     data.fill(0);
     data.set(q);data.set(q.logical.diamondStep,14);
     const gx=(origin[0]-scene.origin[0])/scene.step[0],gy=(origin[1]-scene.origin[1])/scene.step[1],ix=Math.floor(gx),iy=Math.floor(gy);
     if(![ix,iy].every(x=>Number.isSafeInteger(x)&&Math.abs(x)<=1048576))throw RangeError("Source origin outside transport range");
     data.set([0,0,plan.rate,samples],56);
     data.set([q.logical.geometry[0],q.logical.geometry[1],q[20],q[21]],60);
     data.set([gx-ix,gy-iy,ix,iy],64);
     if(path)data.set([...path.origin,path.normalizedTolerance,path.scale],68);
     device.queue.writeBuffer(uniform,0,data);
    }
    if(offscreen&&(!target||!targetView||target.width!==width||target.height!==height)){
     target?.destroy();target=null;targetView=null;
     target=device.createTexture({size:[width,height],format,usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_SRC});
     targetView=target.createView();
    }
    const encoder=device.createCommandEncoder();
    const pass=encoder.beginRenderPass({colorAttachments:[{view:offscreen?targetView:context.getCurrentTexture().createView(),clearValue:{r:0,g:0,b:0,a:0},loadOp:"clear",storeOp:"store"}]});
    if(!identity){pass.setPipeline(pipeline);pass.setBindGroup(0,bind);pass.draw(3);}
    pass.end();device.queue.submit([encoder.finish()]);
    lastFrame={width,height,route};
   },
   async idle(){alive();await device.queue.onSubmittedWorkDone();alive();},
   async readPixels(){
    alive();
    if(!offscreen||!lastFrame)throw Error("Offscreen frame required");
    if(reading)throw Error("Frame readback in progress");
    const {width,height,bytes}=lastFrame;
    if(canvas.width!==width||canvas.height!==height)throw Error("Canvas resized; draw a new frame before readback");
    if(bytes)return bytes.slice();
    if(!target)throw Error("Offscreen frame required");
    const stride=Math.ceil(width*4/256)*256;
    if(stride*height>device.limits.maxBufferSize)throw RangeError("Readback exceeds GPU buffer budget");
    const buf=device.createBuffer({size:stride*height,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
    reading=true;
    try{
     const encoder=device.createCommandEncoder();
     encoder.copyTextureToBuffer({texture:target},{buffer:buf,bytesPerRow:stride},[width,height]);
     device.queue.submit([encoder.finish()]);await buf.mapAsync(GPUMapMode.READ);alive();
     const raw=new Uint8Array(buf.getMappedRange()),out=new Uint8Array(width*height*4);
     for(let y=0;y<height;y++)out.set(raw.subarray(y*stride,y*stride+width*4),y*width*4);
     return out;
    }finally{reading=false;buf.destroy();}
   },
   dispose
  };
 }catch(e){dispose();throw e;}
}

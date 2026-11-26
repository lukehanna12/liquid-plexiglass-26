import {packPrefix} from "./gpu-evaluator.mjs";
import {ContinuousScene} from "./sampling.mjs";
import {makeQuery,sample} from "./index.mjs";
import {precisionPlan,renderCPU} from "./precision.mjs";
export async function createCanvasRenderer(canvas,scene,{path=null,integrator="prefix",offscreen=false}={}){
 if(!(scene instanceof ContinuousScene)||!["prefix","direct"].includes(integrator))throw new TypeError("Fixed source and valid integrator required");
 const adapter=await navigator.gpu?.requestAdapter();if(!adapter)throw Error("WebGPU unavailable");
 const device=await adapter.requestDevice();const context=offscreen?null:canvas.getContext("webgpu");if(!offscreen&&!context){device.destroy();throw Error("WebGPU canvas unavailable");}
 const buffers=[];let disposed=false,target=null,lastRoute=null,cpuPixels=null;const errors=[];
 device.addEventListener('uncapturederror',e=>errors.push(e.error.message));device.lost.then(info=>{if(!disposed)errors.push(info.message||'Device lost')});
 const make=(data,usage)=>{const b=device.createBuffer({size:data.byteLength,usage,mappedAtCreation:true});new Uint8Array(b.getMappedRange()).set(new Uint8Array(data.buffer,data.byteOffset,data.byteLength));b.unmap();buffers.push(b);return b;};
 try{
 const code=await Promise.all(["vector-path.wgsl","continuous.wgsl","canvas.wgsl"].map(async name=>{const response=await fetch(new URL(name,import.meta.url));if(!response.ok)throw Error(name);return response.text();}));
 const shader=device.createShaderModule({code:code.join("\n")});const info=await shader.getCompilationInfo();const errors=info.messages.filter(x=>x.type==="error");if(errors.length)throw Error(errors.map(x=>x.message).join("\n"));
 const format=offscreen?"rgba8unorm":navigator.gpu.getPreferredCanvasFormat();context?.configure({device,format,alphaMode:"premultiplied",usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_DST});
 const pipeline=await device.createRenderPipelineAsync({layout:"auto",vertex:{module:shader,entryPoint:"vertexMain"},fragment:{module:shader,entryPoint:"fragmentMain",targets:[{format}]},primitive:{topology:"triangle-list"}});
 const source=Float32Array.from(scene.rgba),prefixBytes=(scene.width+1)*(scene.height+1)*32;
 if(source.byteLength>device.limits.maxStorageBufferBindingSize||integrator==="prefix"&&prefixBytes>device.limits.maxStorageBufferBindingSize)throw RangeError("Source exceeds GPU binding budget");
 const src=make(source,GPUBufferUsage.STORAGE),meta=make(Float32Array.from([scene.width,scene.height,0,0,...scene.step,integrator==="prefix"?1:0,1]),GPUBufferUsage.UNIFORM);
 const vector=make(path?.curves??new Float32Array(12),GPUBufferUsage.STORAGE),prefix=make(integrator==="prefix"?packPrefix(scene.width,scene.height,source):new Float32Array(4),GPUBufferUsage.STORAGE);
 const uniform=make(new Float32Array(72),GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST);
 const bind=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[[1,src],[2,meta],[4,vector],[5,prefix],[6,uniform]].map(([binding,buffer])=>({binding,resource:{buffer}}))});
 return {adapter:adapter.info,get lastRoute(){return lastRoute;},draw(surface,{origin=[0,0],density=1,magnification=1,samples=2}={},state={}){
 if(disposed)throw Error("Renderer disposed");
 const rate=density*magnification;if(!Array.isArray(origin)||origin.length!==2||!origin.every(Number.isFinite)||!Number.isFinite(rate)||density<=0||magnification<=0||!Number.isInteger(samples)||samples<1||samples>4||!canvas.width||!canvas.height||Math.max(canvas.width,canvas.height)>device.limits.maxTextureDimension2D)throw RangeError("Invalid canvas viewport");
 const identity=surface.glass.style==="identity";
 const viewport={width:canvas.width,height:canvas.height,origin,density,magnification,samples};
 const plan=precisionPlan(surface,scene,viewport);
 if(plan.route==="unsupported")throw RangeError("Coordinate precision exhausted; rebase or use higher precision");
 // The fragment route cannot report a per-subsample unresolved curve back to the host.
 // Use the adaptive CPU solver for vector presentation instead of silently dropping coverage.
 lastRoute=identity?"identity":surface.path?"cpu":plan.route;
 cpuPixels=null;
 if(!identity&&lastRoute==="cpu"){
  const srgb=x=>{x=Math.max(0,Math.min(1,x));return x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055;};
  // Match the fragment route: encode each sample before premultiplied averaging.
  const rgba=renderCPU(surface,scene,viewport,state,sample,{...plan,route:"cpu"},srgb);
  const bytes=Uint8Array.from(rgba,v=>Math.round(Math.max(0,Math.min(1,v))*255));
  if(offscreen){cpuPixels=bytes;return;}
  if(format==="bgra8unorm"){for(let i=0;i<bytes.length;i+=4){const b=bytes[i];bytes[i]=bytes[i+2];bytes[i+2]=b;}}
  else if(format!=="rgba8unorm")throw Error("Unsupported canvas fallback format");
  device.queue.writeTexture({texture:context.getCurrentTexture()},bytes,{bytesPerRow:canvas.width*4},[canvas.width,canvas.height]);return;
 }
 if(!identity){
 if(surface.path!==path)throw Error("Vector path must match renderer construction");
 const q=makeQuery(surface,...origin,state),data=new Float32Array(72);data.set(q);data.set(q.logical.diamondStep,14);
 const gx=(origin[0]-scene.origin[0])/scene.step[0],gy=(origin[1]-scene.origin[1])/scene.step[1],ix=Math.floor(gx),iy=Math.floor(gy);
 if(![ix,iy].every(x=>Number.isSafeInteger(x)&&Math.abs(x)<=1048576))throw RangeError("Source origin outside transport range");
 data.set([0,0,rate,samples],56);data.set([q.logical.geometry[0],q.logical.geometry[1],q[20],q[21]],60);data.set([gx-ix,gy-iy,ix,iy],64);if(path)data.set([...path.origin,path.normalizedTolerance,path.scale],68);
 device.queue.writeBuffer(uniform,0,data);
 }
 if(offscreen&&(!target||target.width!==canvas.width||target.height!==canvas.height)){target?.destroy();target=device.createTexture({size:[canvas.width,canvas.height],format,usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_SRC});}
 const encoder=device.createCommandEncoder(),pass=encoder.beginRenderPass({colorAttachments:[{view:(offscreen?target:context.getCurrentTexture()).createView(),clearValue:{r:0,g:0,b:0,a:0},loadOp:"clear",storeOp:"store"}]});
 if(!identity){pass.setPipeline(pipeline);pass.setBindGroup(0,bind);pass.draw(3);}pass.end();device.queue.submit([encoder.finish()]);
 },async idle(){await device.queue.onSubmittedWorkDone();if(errors.length)throw Error(errors.join('; '));},async readPixels(){if(!offscreen||disposed)throw Error("Offscreen frame required");if(cpuPixels)return cpuPixels.slice();if(!target)throw Error("Offscreen frame required");const stride=Math.ceil(canvas.width*4/256)*256,buf=device.createBuffer({size:stride*canvas.height,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});try{const encoder=device.createCommandEncoder();encoder.copyTextureToBuffer({texture:target},{buffer:buf,bytesPerRow:stride},[canvas.width,canvas.height]);device.queue.submit([encoder.finish()]);await buf.mapAsync(GPUMapMode.READ);const raw=new Uint8Array(buf.getMappedRange()),out=new Uint8Array(canvas.width*canvas.height*4);for(let y=0;y<canvas.height;y++)out.set(raw.subarray(y*stride,y*stride+canvas.width*4),y*canvas.width*4);return out;}finally{buf.destroy();}},dispose(){if(!disposed){disposed=true;context?.unconfigure();target?.destroy();for(const b of buffers)b.destroy();device.destroy();}}};
 }catch(e){context?.unconfigure();target?.destroy();for(const b of buffers)b.destroy();device.destroy();throw e;}
}

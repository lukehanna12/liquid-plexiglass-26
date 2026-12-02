import {WebGPUUnavailableError} from "./gpu-evaluator.mjs";
import {AirMipSource,gpuTransport} from "./air-mip-source.mjs";
import {validateAirUniforms,validateAirBleed,windowBlurStep} from "./air-optics.mjs";
import {foregroundQueryLanes} from "./air-foreground.mjs";
const finite=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(Number.isFinite);
export const AIR_QUERY_LANES=72;
export function airQueryLanes(p,u){
 validateAirUniforms(u);
 if(!p||!finite(p.uv,2)||!finite(p.normal,2)||![p.distance,p.shadowDistance,p.coverage,p.shadowShapeOpacity].every(Number.isFinite)||p.coverage<0||p.coverage>1||p.shadowShapeOpacity<0||p.shadowShapeOpacity>1)throw RangeError("Invalid AIR point");
 const a=[...p.uv,...p.normal,p.distance,p.shadowDistance,p.coverage,p.shadowShapeOpacity,...u.displacementMatrix,...u.faceRows,...u.shadowRows,...u.blurWeights,...u.blurDistances,u.innerAmount,u.innerHeight,u.outerAmount,u.outerHeight,u.blurWord,u.shadowAmount,u.shadowHeight,u.shadowDistanceOffset,u.shadowCoverageScale,u.shadowBlurWord,u.faceOpacity,u.shadowOpacity,u.shadowFaceOpacity,u.shadowBaseAlpha,u.outerOpacity,u.outerStart,u.outerEnd,Number(u.complex),u.holdingOpacity,u.holdingStart,u.holdingEnd,u.holdingWhite,u.clampLimit,u.edr,Number(u.preserveHue),0,0,0];
 if(a.length!==AIR_QUERY_LANES||!a.every(Number.isFinite))throw RangeError("Invalid AIR lanes");return a;
}
export function packAirQuery(p,u){
 const a=Float32Array.from(airQueryLanes(p,u));
 if(a.length!==AIR_QUERY_LANES||!a.every(Number.isFinite)||a[45]<=0||a[47]<=0||a[50]<=0||(a[61]===1&&a[58]>0&&a[59]===a[60])||a[40]>a[41]||a[41]>a[42]||a[42]>a[43])throw RangeError("AIR f32 transport domain");
 for(let i=0;i<3;i++)if(a[40+i]===a[41+i]&&a[37+i]!==0&&!(i===2&&windowBlurStep(u)))throw RangeError("AIR f32 blur interval exhausted");
 return a;
}
export async function createAirOpticsEvaluator(source){
 if(!(source instanceof AirMipSource))throw TypeError("Explicit AirMipSource required");
 const adapter=await globalThis.navigator?.gpu?.requestAdapter({powerPreference:"high-performance"});
 if(!adapter)throw new WebGPUUnavailableError();
 const device=await adapter.requestDevice(),owned=[],errors=[];let disposed=false,lost=false;
 const onError=e=>errors.push(e.error?.message??"GPU error");device.addEventListener("uncapturederror",onError);
 device.lost.then(()=>{lost=true;});
 const check=()=>{if(disposed||lost||errors.length)throw Error(errors.join("; ")||"AIR evaluator unavailable");};
 const dispose=()=>{if(!disposed){disposed=true;device.removeEventListener("uncapturederror",onError);owned.forEach(b=>b.destroy());device.destroy();}};
 const limit=Math.min(device.limits.maxBufferSize,device.limits.maxStorageBufferBindingSize);
 function buffer(a,usage,track=true){
  if(a.byteLength>limit)throw RangeError("AIR GPU buffer budget");
  const b=device.createBuffer({size:a.byteLength,usage,mappedAtCreation:true});
  try{new Uint8Array(b.getMappedRange()).set(new Uint8Array(a.buffer,a.byteOffset,a.byteLength));b.unmap();}catch(e){b.destroy();throw e;}if(track)owned.push(b);return b;
 }
 try{
  const response=await fetch(new URL("./air-optics.wgsl",import.meta.url));if(!response.ok)throw Error("AIR shader unavailable");
  const module=device.createShaderModule({code:await response.text()});
  const info=await module.getCompilationInfo();const err=info.messages.filter(m=>m.type==="error");if(err.length)throw Error(err.map(m=>m.lineNum+":"+m.linePos+" "+m.message).join("\n"));
  const pipeline=await device.createComputePipelineAsync({layout:"auto",compute:{module,entryPoint:"main"}});
  const {texels,meta,words}=source[gpuTransport](),values=buffer(words??texels,GPUBufferUsage.STORAGE),levels=buffer(meta,GPUBufferUsage.STORAGE);
  check();
  const dispatch=async(points,makeQuery)=>{
    check();if(!Array.isArray(points)||!points.length||points.length>65536)throw RangeError("Invalid AIR batch");
    const packed=new Float32Array(points.length*92);points.forEach((p,i)=>{const q=makeQuery(p);q[69]=source.sampling==="native-bgra8"?2:Number(source.sampling==="native-half");packed.set(q,i*92);});
    let input,out,read;const size=points.length*12*4;
    try{
     input=buffer(packed,GPUBufferUsage.STORAGE,false);
     out=device.createBuffer({size,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC});
     read=device.createBuffer({size,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
     const bind=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[input,values,levels,out].map((buffer,binding)=>({binding,resource:{buffer}}))});
     const e=device.createCommandEncoder(),pass=e.beginComputePass();pass.setPipeline(pipeline);pass.setBindGroup(0,bind);pass.dispatchWorkgroups(Math.ceil(points.length/64));pass.end();e.copyBufferToBuffer(out,0,read,0,size);device.queue.submit([e.finish()]);
     await read.mapAsync(GPUMapMode.READ);const data=new Float32Array(read.getMappedRange()).slice();read.unmap();check();
     if(!data.every(Number.isFinite))throw Error("Nonfinite AIR GPU result");
     const nullable=v=>v<0?null:v;
     return Array.from({length:points.length},(_,i)=>{const a=data.subarray(i*12,i*12+12);if(a[9]!==1)throw RangeError("AIR GPU operand outside validated domain");return {rgba:Array.from(a.slice(0,4)),innerLOD:nullable(a[4]),outerLOD:nullable(a[5]),shadowLOD:nullable(a[6]),shadowWeight:a[7],discarded:a[8]===1};});
    }finally{input?.destroy();out?.destroy();read?.destroy();}
  };
  return Object.freeze({adapter:{vendor:adapter.info.vendor,architecture:adapter.info.architecture,isFallbackAdapter:adapter.info.isFallbackAdapter},
   evaluate(points,u,bleed=null){
    if(bleed!==null)validateAirBleed(bleed);
    return dispatch(points,p=>{const a=new Float32Array(92);a.set(packAirQuery(p,u));if(bleed){a[70]=1;a.set([...bleed.rows,bleed.amount,bleed.height,bleed.blurWord,bleed.opacity,bleed.start,bleed.end,...bleed.darken],72);if(!a.every(Number.isFinite)||a[85]<=0||a[87]!==0&&a[88]===a[89])throw RangeError("Bleed f32 transport exhausted");}return a;});
   },
   async evaluateForeground(points,u){return (await dispatch(points,p=>foregroundQueryLanes(p,u))).map(r=>r.rgba);},dispose});
 }catch(e){dispose();throw e;}
}

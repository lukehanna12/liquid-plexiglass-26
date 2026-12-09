// Explicit sampled image geometry candidate. No native control allocation,
// mesh assembly, provider selection, or cross-adapter equivalence is inferred.
import {WebGPUUnavailableError} from "./gpu-evaluator.mjs";
import {createBatchExecutor,startShaderLoad} from "./gpu-batch.mjs";
export async function createExplicitSdfImageEvaluatorV1(){
 const adapter=await globalThis.navigator?.gpu?.requestAdapter({powerPreference:"high-performance"});
 if(!adapter||adapter.info.isFallbackAdapter||adapter.info.vendor!=="apple"||adapter.info.architecture!=="metal-3"||!adapter.features.has("shader-f16"))
  throw new WebGPUUnavailableError("Explicit sampled geometry requires a nonfallback Apple Metal-3 shader-f16 adapter");
 const device=await adapter.requestDevice({requiredFeatures:["shader-f16"]});
 let disposed=false,lost=false,batch;const errors=[];
 const listener=e=>errors.push(e.error?.message??"GPU error");
 device.addEventListener("uncapturederror",listener);device.lost.then(()=>{lost=true;});
 const check=()=>{if(disposed||lost||errors.length)throw Error(errors.join("; ")||"Sampled geometry evaluator unavailable");};
 const dispose=()=>{if(!disposed){disposed=true;batch?.dispose();device.removeEventListener("uncapturederror",listener);device.destroy();}};
 try{
  const source=startShaderLoad(async()=>{const r=await fetch(new URL("./sampled-sdf-image-v1.wgsl",import.meta.url));if(!r.ok)throw Error("Sampled geometry shader unavailable");return r.text();});
  const module=device.createShaderModule({code:await source()}),info=await module.getCompilationInfo();
  if(info.messages.some(m=>m.type==="error"))throw Error(info.messages.filter(m=>m.type==="error").map(m=>m.message).join("; "));
  const pipeline=await device.createComputePipelineAsync({layout:"auto",compute:{module,entryPoint:"main"}});
  batch=createBatchExecutor(device,pipeline,(src,out)=>[src,out],check);
  const vec=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(v=>Number.isFinite(v)&&Math.fround(v)===v&&Math.abs(v)<=1024);
  return Object.freeze({adapter:Object.freeze({vendor:adapter.info.vendor,architecture:adapter.info.architecture,isFallbackAdapter:adapter.info.isFallbackAdapter}),
   async evaluate(rows){
    check();if(!Array.isArray(rows)||!rows.length||rows.length>65536||Math.ceil(rows.length/64)>device.limits.maxComputeWorkgroupsPerDimension)throw RangeError("Invalid explicit geometry batch");
    const input=new Float32Array(rows.length*16);
    rows.forEach((q,i)=>{
     if(!q||![20,21,22].includes(q.op)||!vec(q.point,2)||!vec(q.halfExtents,2)||!q.halfExtents.every(v=>v>0)||!vec(q.shapeLanes,4)||!vec(q.normalMatrix,4)||!Number.isFinite(q.normalBlend)||Math.fround(q.normalBlend)!==q.normalBlend||q.normalBlend<0||q.normalBlend>1||
      q.normalBlend!==0&&q.point.every(v=>v===0)||q.op===21&&(q.shapeLanes[2]===0||q.shapeLanes.slice(0,2).some(v=>v<0||v>1))||q.op===22&&q.shapeLanes.some(v=>v===0))throw RangeError("Invalid explicit sampled geometry operands");
     input.set([...q.point,...q.halfExtents,...q.shapeLanes,...q.normalMatrix,q.op,q.normalBlend,0,0],i*16);
    });
    return batch.run(input,rows.length*8,Math.ceil(rows.length/64),mapped=>{
     const out=new Uint16Array(mapped);if(out.some(w=>(w&0x7c00)===0x7c00))throw RangeError("Nonfinite geometry output");
     return new Uint16Array(out);
    });
   },dispose});
 }catch(e){dispose();throw e;}
}

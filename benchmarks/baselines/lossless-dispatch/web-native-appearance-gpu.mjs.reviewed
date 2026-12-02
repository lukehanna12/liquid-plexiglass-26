// Owned explicit appearance evaluator; no automatic native parameter producer.
import {WebGPUUnavailableError} from "./gpu-evaluator.mjs";
import {createBatchExecutor,startShaderLoad} from "./gpu-batch.mjs";
import {appearanceQueryLanes} from "./native-appearance.mjs";
export async function createNativeAppearanceEvaluator(){
 const adapter=await globalThis.navigator?.gpu?.requestAdapter({powerPreference:"high-performance"});
 if(!adapter)throw new WebGPUUnavailableError("No WebGPU adapter");
 const shaderSource=startShaderLoad(async()=>{const response=await fetch(new URL("./native-appearance.wgsl",import.meta.url));if(!response.ok)throw Error("Appearance shader unavailable");return response.text();});
 const device=await adapter.requestDevice(),errors=[];let disposed=false,lost=false,batch=null;
 const onError=e=>errors.push(e.error?.message??"GPU error");
 device.addEventListener("uncapturederror",onError);device.lost.then(()=>{lost=true;});
 const check=()=>{if(disposed||lost||errors.length)throw Error(errors.join("; ")||"Appearance evaluator unavailable");};
 const dispose=()=>{if(!disposed){disposed=true;device.removeEventListener("uncapturederror",onError);batch?.dispose();device.destroy();}};
 const limit=Math.min(device.limits.maxStorageBufferBindingSize,device.limits.maxBufferSize);
 try{
  const module=device.createShaderModule({code:await shaderSource()}),info=await module.getCompilationInfo();
  const error=info.messages.filter(m=>m.type==="error");if(error.length)throw Error(error.map(e=>e.message).join("; "));
  const pipeline=await device.createComputePipelineAsync({layout:"auto",compute:{module,entryPoint:"main"}});
  batch=createBatchExecutor(device,pipeline,(src,out)=>[src,out],check);check();
  return Object.freeze({adapter:{vendor:adapter.info.vendor,architecture:adapter.info.architecture,isFallbackAdapter:adapter.info.isFallbackAdapter},
   async evaluate(rows){
    check();if(!Array.isArray(rows)||!rows.length||rows.length>65536||rows.length*160>limit)throw RangeError("Invalid appearance batch");
    const input=new Float32Array(rows.length*40);
    rows.forEach((q,i)=>{
     const a=Float32Array.from(appearanceQueryLanes(q));
     if(!a.every(Number.isFinite)||q.kind==="highlight"&&(a[5]===0&&a[6]===0||a[8]<=0||a[13]<=0))throw RangeError("Appearance f32 transport exhausted");
     input.set(a,i*40);
    });
    return batch.run(input,rows.length*32,Math.ceil(rows.length/64),mapped=>{
     const data=new Float32Array(mapped);
     if(!data.every(Number.isFinite))throw Error("Nonfinite appearance GPU output");
     return rows.map((q,i)=>{const a=data.subarray(i*8,i*8+8);if(a[4]<0)throw RangeError("Unresolved GPU highlight normal");return {rgba:Array.from(a.subarray(0,4)),discarded:a[4]===1};});
    });
   },dispose});
 }catch(e){dispose();throw e;}
}

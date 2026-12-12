import {controlAppearanceRows} from "./control-execution.mjs";
// Owned explicit appearance evaluator; no automatic native parameter producer.
import {WebGPUUnavailableError} from "./gpu-evaluator.mjs";
import {createBatchExecutor,startShaderLoad,acquireGpuExecutionDevice} from "./gpu-batch.mjs";
import {appearanceQueryLanes} from "./native-appearance.mjs";
export async function createNativeAppearanceEvaluator({reuse=false}={}){
 let shaderSource;
 const acquisition=acquireGpuExecutionDevice("appearance",()=>new WebGPUUnavailableError(),()=>{shaderSource=startShaderLoad(async()=>{const response=await fetch(new URL("./native-appearance.wgsl",import.meta.url));if(!response.ok)throw Error("Appearance shader unavailable");return response.text();});});
 const lease=await acquisition,{adapter,device}=lease,errors=[];let disposed=false,lost=false,batch=null,entry="main";const pipelines=new Map(),retained=new Map();
 const onError=e=>errors.push(e.error?.message??"GPU error");
 device.addEventListener("uncapturederror",onError);device.lost.then(()=>{lost=true;});
 const check=()=>{lease.check();if(disposed||lost||errors.length)throw Error(errors.join("; ")||"Appearance evaluator unavailable");};
 const dispose=()=>{if(!disposed){disposed=true;device.removeEventListener("uncapturederror",onError);batch?.dispose();for(const ex of retained.values())ex.dispose();retained.clear();lease.release();}};
 const limit=Math.min(device.limits.maxStorageBufferBindingSize,device.limits.maxBufferSize);
 try{
  const module=lease.module(await shaderSource()),info=await module.getCompilationInfo();
  const error=info.messages.filter(m=>m.type==="error");if(error.length)throw Error(error.map(e=>e.message).join("; "));
  async function executor(name){
   check();let pending=pipelines.get(name);
   if(!pending){pending=lease.pipeline(module,name);pipelines.set(name,pending);}
   const pipeline=await pending;check();
   if(reuse){
     let ex=retained.get(name);
     if(!ex){if(retained.size===2){const first=retained.keys().next().value;retained.get(first).dispose();retained.delete(first);}ex=createBatchExecutor(device,pipeline,(src,out)=>[src,out],check,{retainSlots:2});retained.set(name,ex);}
     return ex;
    }
    if(!batch||entry!==name){batch?.dispose();batch=createBatchExecutor(device,pipeline,(src,out)=>[src,out],check);entry=name;}
   return batch;
  }
  async function evaluateControlRows(input){
   check();
   if(!reuse||!(input instanceof Float32Array)||!input.length||input.length%40||input.length/40>65536||input.byteLength>limit||!input.every(Number.isFinite))throw RangeError("Invalid packed appearance rows");
   const count=input.length/40;
   // Internal rows were already validated at their original binary64 inputs.
   const ex=await executor("main");
   return ex.run(input,count*32,Math.ceil(count/64),mapped=>{
    const data=new Float32Array(mapped),out=new Float32Array(count*4);
    if(!data.every(Number.isFinite))throw Error("Nonfinite appearance GPU output");
    for(let i=0;i<count;i++){if(data[i*8+4]<0)throw RangeError("Unresolved GPU highlight normal");out.set(data.subarray(i*8,i*8+4),i*4);}
    return out;
   });
  }
  return Object.freeze({[controlAppearanceRows]:evaluateControlRows,adapter:{vendor:adapter.info.vendor,architecture:adapter.info.architecture,isFallbackAdapter:adapter.info.isFallbackAdapter},
   async evaluate(rows){
    check();if(!Array.isArray(rows)||!rows.length||rows.length>65536||rows.length*160>limit)throw RangeError("Invalid appearance batch");
    // Validate and snapshot all rows before asynchronous pipeline creation.
    const groups=new Map(),out=new Array(rows.length);
    rows.forEach((q,i)=>{
     let a;
     if(reuse&&q.kind==="vibrant"&&(q.nativeFiniteAppearance===undefined||q.nativeFiniteAppearance===false)){
      // The bounded logical operands prove finite binary64 arithmetic:
      // denom >= EPS, all channels/matrix lanes <= 65504, alpha in [0,1].
      // Keep every original input-domain check, skip unused CPU result.
      const finite=(x,n)=>Array.isArray(x)&&x.length===n&&x.every(v=>Number.isFinite(v)&&Math.abs(v)<=65504);
      const unit=x=>Number.isFinite(x)&&x>=0&&x<=1;
      const dest=q.destination===undefined?q.sampled:q.destination,limit=q.clampLimit===undefined?0:q.clampLimit,hue=q.preserveHue===undefined?false:q.preserveHue;
      if(!unit(q.sourceAlpha)||!finite(q.sampled,4)||!unit(q.sampled[3])||!finite(dest,4)||!unit(dest[3])||!finite(q.matrix,20)||!Number.isFinite(limit)||limit<0||limit>65504||typeof hue!=="boolean")throw RangeError("Invalid vibrant operands");
      a=new Float32Array(40);a.set([0,q.sourceAlpha,limit,Number(hue)]);a.set(q.sampled,4);a.set(dest,8);a.set(q.matrix,12);
     }else a=Float32Array.from(appearanceQueryLanes(q));
     if(!a.every(Number.isFinite)||q.kind==="highlight"&&(a[5]===0&&a[6]===0||a[8]<=0||a[13]<=0))throw RangeError("Appearance f32 transport exhausted");
     const name=a[0]===2?"finite_vibrancy":a[0]===3?"finite_key_fill":"main";
     if(!groups.has(name))groups.set(name,[]);groups.get(name).push({i,a});
    });
    for(const [name,g] of groups){
     const input=new Float32Array(g.length*40);g.forEach(({a},i)=>input.set(a,i*40));
     const ex=await executor(name);
     const values=await ex.run(input,g.length*32,Math.ceil(g.length/64),mapped=>{
      const data=new Float32Array(mapped);
      if(!data.every(Number.isFinite))throw Error("Nonfinite appearance GPU output");
      return g.map((_,i)=>{const a=data.subarray(i*8,i*8+8);if(a[4]<0)throw RangeError("Unresolved GPU highlight normal");return {rgba:Array.from(a.subarray(0,4)),discarded:a[4]===1};});
     });
     g.forEach(({i},j)=>out[i]=values[j]);
    }
    return out;
   },dispose});
 }catch(e){dispose();throw e;}
}

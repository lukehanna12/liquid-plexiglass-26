// Owned explicit native C-stage compatibility evaluator. Native mask, rasterization
// and active-display composition are not inferred.
import {WebGPUUnavailableError} from "./gpu-evaluator.mjs";
import {createBatchExecutor,startShaderLoad} from "./gpu-batch.mjs";
import {nativeInactiveTintPlan,validateInactiveTintBackground,validateInactiveUniformTintSource,validateInactiveTintBytes} from "./native-tint.mjs";
const finiteWord=b=>Number.isInteger(b)&&b>=0&&b<=65535&&(b&0x7c00)!==0x7c00;
const finiteColor=a=>a?.length===4&&Array.from(a).every(finiteWord)&&(a[3]<=0x3c00||a[3]===0x8000);
export async function createNativeCompositorEvaluator(){
 const adapter=await globalThis.navigator?.gpu?.requestAdapter({powerPreference:"high-performance"});
 if(!adapter)throw new WebGPUUnavailableError("No WebGPU adapter");
 const shaderSource=startShaderLoad(async()=>{const response=await fetch(new URL("./native-compositor.wgsl",import.meta.url));if(!response.ok)throw Error("Native compositor shader unavailable");return response.text();});
 const device=await adapter.requestDevice(),errors=[];let disposed=false,lost=false,batch=null;
 const onError=e=>errors.push(e.error?.message??"GPU error");
 device.addEventListener("uncapturederror",onError);device.lost.then(()=>{lost=true;});
 const check=()=>{if(disposed||lost||errors.length)throw Error(errors.join("; ")||"Native compositor evaluator unavailable");};
 const dispose=()=>{if(!disposed){disposed=true;device.removeEventListener("uncapturederror",onError);batch?.dispose();device.destroy();}};
 const limit=Math.min(device.limits.maxStorageBufferBindingSize,device.limits.maxBufferSize);
 try{
  const module=device.createShaderModule({code:await shaderSource()}),info=await module.getCompilationInfo();
  const error=info.messages.filter(m=>m.type==="error");if(error.length)throw Error(error.map(e=>e.message).join("; "));
  const pipeline=await device.createComputePipelineAsync({layout:"auto",compute:{module,entryPoint:"main"}});
  batch=createBatchExecutor(device,pipeline,(src,out)=>[src,out],check);check();
  return Object.freeze({adapter:{vendor:adapter.info.vendor,architecture:adapter.info.architecture,isFallbackAdapter:adapter.info.isFallbackAdapter},
   async evaluate(rows){
    check();if(!Array.isArray(rows)||!rows.length||rows.length>65536||rows.length*64>limit)throw RangeError("Invalid native compositor batch");
    const input=new Uint32Array(rows.length*16);
    rows.forEach((q,i)=>{
     if(q?.kind==="inactiveUniformTint"||q?.kind==="inactiveUniformTintBytes"){
      const plan=nativeInactiveTintPlan(q);
      const byte=q.kind==="inactiveUniformTintBytes";validateInactiveUniformTintSource(q,q.source,byte);
      const a=plan.matrixHalf===null?0:plan.matrixHalf[18];
      let mode=byte?5:3,face=new Uint32Array(8);
      if(q.resolvedFace!==undefined){
       const f=q.resolvedFace;
       if(byte||q.shape!==undefined&&q.shape!=="capsule"||q.size[0]!==128||q.size[1]!==84||
          !f||![f.white,f.black,f.saturation].every(Number.isFinite)||f.white<0||f.white>1||f.black<0||f.black>1||f.saturation<0||f.saturation>2||
          !Array.isArray(f.premultipliedFill)||f.premultipliedFill.length!==4||!f.premultipliedFill.every(x=>Number.isFinite(x)&&x>=0&&x<=1)||
          f.premultipliedFill.slice(0,3).some(x=>x>f.premultipliedFill[3]))throw RangeError("Invalid qualified resolved half face");
       mode=6;face.set(new Uint32Array(Float32Array.of(f.white,f.black,f.saturation,...f.premultipliedFill).buffer));
      }
      input.set([mode,q.scheme==="dark"?1:0,a,q.style==="clear"?1:0,...q.source,...face],i*16);
      return;
     }
     if(q?.kind==="inactiveTint"||q?.kind==="inactiveTintBytes"){
      const plan=nativeInactiveTintPlan(q);
      const byte=q.kind==="inactiveTintBytes";if(byte)validateInactiveTintBytes(q.background);else validateInactiveTintBackground(q.background);
      const a=plan.matrixHalf===null?0:plan.matrixHalf[18];
      input.set([byte?4:2,q.scheme==="dark"?1:0,a,0,...q.background,0,0,0,0,0,0,0,0],i*16);
      return;
     }
     if(!q||!finiteColor(q.source)||!finiteColor(q.destination))throw RangeError("Finite half colors with unit alpha required");
     if(q.kind==="first")input.set([0,...q.source,...q.destination,0,0,0,0,0,0,0],i*16);
     else if(q.kind==="second"){
      const m=q.maskWord;
      if(!finiteColor(q.destination1)||!finiteWord(m)||m>0x3c00&&m!==0x8000||typeof (q.covered??true)!=="boolean")throw RangeError("Invalid explicit second successor operands");
      input.set([1,...q.source,...q.destination,...q.destination1,m,Number(q.covered??true),0],i*16);
     }else throw RangeError("Unknown successor");
    });
    return batch.run(input,rows.length*32,Math.ceil(rows.length/64),mapped=>{
     const data=new Uint32Array(mapped);
     if(data.some(b=>b>65535||(b&0x7fff)>0x7c00))throw Error("Invalid compositor GPU output");
     return rows.map((q,i)=>({color0:Array.from(data.subarray(i*8,i*8+4)),color1:Array.from(data.subarray(i*8+4,i*8+8))}));
    });
   },dispose});
 }catch(e){dispose();throw e;}
}

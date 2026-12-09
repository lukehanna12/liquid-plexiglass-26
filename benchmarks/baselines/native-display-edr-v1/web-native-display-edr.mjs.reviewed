// Pass 32: explicit ColorSync reference-white consumer. Never infer the
// compositor's active profile, headroom, coefficient producer or presentation.
import {nativeFma32 as F} from "./native-field.mjs";
import {nativePositiveNormalPowf} from "./backdrop-feedback.mjs";
import {createBatchExecutor,startShaderLoad} from "./gpu-batch.mjs";
const f=Math.fround;
function finite32(v){return typeof v==="number"&&Number.isFinite(f(v));}
function words(rgb,state){
 if(!Array.isArray(rgb)||rgb.length!==3||!rgb.every(finite32)||!Array.isArray(state)||state.length!==17||!state.every(finite32))throw RangeError("Three finite RGB operands and 17 resolved Float32 coefficients required");
 const r=rgb.map(f),s=state.map(f);
 if(!(s[0]>0&&s[2]>=s[7]&&s[3]>0&&s[6]>0&&s[15]>0&&s[16]>0))throw RangeError("Invalid resolved tone-map state");
 return [r,s];
}
// The public extended-linear owned bitmap target setter normalizes a finite
// request. This is not automatic display policy.
export function normalizeOwnedEDRTarget(request){
 if(!finite32(request))throw RangeError("Finite Float32 target required");
 const x=f(request);return x<=0?0:Math.max(1,x);
}
export function nativeReferenceWhiteToneMap(rgb,state){
 const [r,s]=words(rgb,state);
 const [scale,slope,peak,target,intercept,extension,g,knee,p0,p1,p2,a,b,c,d,inv,floor]=s;
 const x=r.map(v=>f(v*scale)),m=Math.max(...x,floor);
 if(!x.every(Number.isFinite))throw RangeError("Nonfinite scaled operands");
 let y;
 if(m<=knee)y=f(m*slope);
 else if(m>=peak)y=F(extension,m,intercept);
 else{
  const radicand=F(a,m,b);if(!(radicand>=0&&Number.isFinite(radicand)))throw RangeError("Invalid resolved tone-map radical");
  const t=f(f(f(Math.sqrt(radicand))+c)*d),u=f(1-t);
  y=F(f(t*t),p2,F(f(u*u),p0,f(f(t*f(u+u))*p1)));
 }
 if(g!==1){const z=f(y*inv);y=f(nativePositiveNormalPowf(z,g)*target);}
 const ratio=f(y/m),out=x.map(v=>f(v*ratio));
 if(!out.every(Number.isFinite))throw RangeError("Nonfinite resolved tone-map output");
 return out;
}
// Independent integer/dyadic WGSL implementation for the retained exponent
// domain [0.5,1]. Finite controls are word-exact; arbitrary midpoint/exception
// identity with target libm is not established.
export async function createReferenceWhiteToneMapEvaluator(){
 const adapter=await globalThis.navigator?.gpu?.requestAdapter({powerPreference:"high-performance"});
 if(!adapter)throw Error("WebGPU unavailable for tone mapping");
 const source=startShaderLoad(async()=>{const r=await fetch(new URL("./reference-white-tone-map.wgsl",import.meta.url));if(!r.ok)throw Error("Tone-map shader unavailable");return r.text();});
 const device=await adapter.requestDevice();let batch=null,closed=false,lost=false;const errors=[];
 const onError=e=>errors.push(e.error?.message??"GPU error");
 device.addEventListener("uncapturederror",onError);device.lost.then(()=>{lost=true;});
 const check=()=>{if(closed||lost||errors.length)throw Error(errors.join("; ")||"Tone-map evaluator unavailable");};
 const dispose=()=>{if(!closed){closed=true;batch?.dispose();device.removeEventListener("uncapturederror",onError);device.destroy();}};
 try{
  const module=device.createShaderModule({code:await source()});
  const bad=(await module.getCompilationInfo()).messages.filter(m=>m.type==="error");
  if(bad.length)throw Error(bad.map(m=>m.message).join("; "));
  const pipeline=await device.createComputePipelineAsync({layout:"auto",compute:{module,entryPoint:"main"}});
  batch=createBatchExecutor(device,pipeline,(input,out)=>[input,out],check);
  const limit=Math.min(device.limits.maxBufferSize,device.limits.maxStorageBufferBindingSize);
  const maxRows=Math.min(16384,Math.floor(limit/80),device.limits.maxComputeWorkgroupsPerDimension*64);
  if(maxRows<1)throw RangeError("Insufficient GPU tone-map budget");
  check();
  return Object.freeze({adapter:{vendor:adapter.info.vendor,architecture:adapter.info.architecture,isFallbackAdapter:adapter.info.isFallbackAdapter},
   async evaluate(rows){
    check();
    if(!Array.isArray(rows)||rows.length>1048576)throw RangeError("Invalid tone-map batch");
    const input=new Float32Array(rows.length*20);
    // Snapshot all caller inputs before dispatch. Validate the native finite
    // domain without substituting CPU results for independently evaluated GPU.
    rows.forEach((row,i)=>{const [r,s]=words(row?.rgb,row?.state);if(s[6]<.5||s[6]>1)throw RangeError("Outside retained GPU exponent domain");nativeReferenceWhiteToneMap(r,s);input.set(r,i*20);input.set(s,i*20+3);});
    const out=new Array(rows.length);
    for(let base=0;base<rows.length;base+=maxRows){
     const n=Math.min(maxRows,rows.length-base);
     await batch.run(input.subarray(base*20,(base+n)*20),n*16,Math.ceil(n/64),mapped=>{
      const values=new Float32Array(mapped);for(let i=0;i<n;i++){const v=Array.from(values.subarray(i*4,i*4+3));if(!v.every(Number.isFinite))throw RangeError("Nonfinite GPU tone-map output");out[base+i]=v;}
     });
    }
    check();return out;
   },dispose});
 }catch(e){dispose();throw e;}
}

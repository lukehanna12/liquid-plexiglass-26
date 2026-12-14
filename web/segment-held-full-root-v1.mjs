// Joined native finite lossless cold -> warm root sequence. The track
// output, label assets and resolved shader/topology choices are explicit.
import {createSegmentHeldColdRootEvaluatorV1} from "./segment-held-cold-root-v1.mjs";
import {createSegmentHeldWarmEvaluatorV1} from "./segment-held-warm-v1.mjs";
export async function createSegmentHeldFullRootEvaluatorV1({device:provided}={}){
 const adapter=provided?null:await globalThis.navigator?.gpu?.requestAdapter({powerPreference:"high-performance"});
 if(!provided&&!adapter)throw Error("WebGPU adapter required");
 const device=provided??await adapter.requestDevice({requiredFeatures:["shader-f16"]});let cold,warm,disposed=false;
 try{
  cold=await createSegmentHeldColdRootEvaluatorV1({device});warm=await createSegmentHeldWarmEvaluatorV1({device});
  return Object.freeze({adapter:adapter?Object.freeze({vendor:adapter.info.vendor,architecture:adapter.info.architecture,isFallbackAdapter:adapter.info.isFallbackAdapter}):null,
   dispose(){if(!disposed){disposed=true;cold.dispose();warm.dispose();if(!provided)device.destroy();}},
   async evaluate({cold:input,warm:state}){
    if(disposed)throw Error("Disposed held full root evaluator");
    const c=await cold.evaluate(input),w=await warm.evaluate({...state,rect:input.rect,root:c.final,mask:input.mask,noise:input.noise,scheme:input.scheme});
    return Object.freeze({cold:c,warm:w,final:w.final});
   }});
 }catch(e){cold?.dispose();warm?.dispose();if(!provided)device.destroy();throw e;}
}

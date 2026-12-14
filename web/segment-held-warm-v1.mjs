// Joined lossless warm root stages. Label capture and native shadow assets
// remain explicit. A label producer can consume the generated background.
import {renderSegmentHeldLabelCaptureV1} from "./segment-held-label-v1.mjs";
import {NativeHalfTexture} from "./half-sampler.mjs";
import {createSegmentHeldRootBackdropEvaluatorV1} from "./segment-held-backdrop-composite-v1.mjs";
import {createSegmentHeldContentEvaluatorV1} from "./segment-held-content-v1.mjs";
import {createSegmentHeldRootForegroundEvaluatorV1} from "./segment-held-root-foreground-v1.mjs";
export async function createSegmentHeldWarmEvaluatorV1({device:provided}={}){
 const adapter=provided?null:await globalThis.navigator?.gpu?.requestAdapter({powerPreference:"high-performance"});
 if(!provided&&!adapter)throw Error("WebGPU adapter required");
 const device=provided??await adapter.requestDevice({requiredFeatures:["shader-f16"]});let bg,content,fg,disposed=false;
 try{
  bg=await createSegmentHeldRootBackdropEvaluatorV1({device});content=await createSegmentHeldContentEvaluatorV1({device});fg=await createSegmentHeldRootForegroundEvaluatorV1({device});
  return Object.freeze({adapter:adapter?Object.freeze({vendor:adapter.info.vendor,architecture:adapter.info.architecture,isFallbackAdapter:adapter.info.isFallbackAdapter}):null,
   dispose(){if(!disposed){disposed=true;bg.dispose();content.dispose();fg.dispose();if(!provided)device.destroy();}},
   async evaluate({rect,root,labelProducer,labels,scheme,mask,noise,backdropGeneric,contentGeneric,foregroundGeneric,bleedDarken,negativeShadowZero,backgroundScissor,scissor,highlightScissor,highlightBranch}){
    if(disposed||!(root instanceof NativeHalfTexture)||(typeof labelProducer!=="function"&&!Array.isArray(labels)))throw Error("Explicit warm root and label producer required");
    const b=await bg.evaluate({rect,root,generic:backdropGeneric,bleedDarken,negativeShadowZero,backgroundScissor});
    const labelTexture=typeof labelProducer==="function"?await labelProducer(b.background):renderSegmentHeldLabelCaptureV1({rect,root:b.background,labels,scheme});
    const c=await content.evaluate({rect,labels:labelTexture,generic:contentGeneric,mask,noise});
    const f=await fg.evaluate({rect,background:b.background,content:c.content,generic:foregroundGeneric,scissor,highlightScissor,highlightBranch});
    return Object.freeze({backdrop:b,content:c,foreground:f,final:f.final});
   }});
 }catch(e){bg?.dispose();content?.dispose();fg?.dispose();if(!provided)device.destroy();throw e;}
}

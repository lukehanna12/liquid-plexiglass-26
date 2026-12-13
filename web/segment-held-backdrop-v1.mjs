// Joins the native resolved backdrop capture, displacement field and warp.
// The lossless source/storage route is deliberately explicit.
import {NativeHalfTexture,copyHalfTransport} from "./half-sampler.mjs";
import {segmentLensHeldCapturePlanV1,segmentLensHeldFieldPlanV1,segmentLensSourceCaptureV1} from "./segment-lens-v1.mjs";
import {createSegmentHeldFieldEvaluatorV1} from "./segment-held-field-v1.mjs";
import {createSegmentHeldWarpEvaluatorV1,segmentLensHeldWarpPlanV1} from "./segment-held-warp-v1.mjs";
export function captureSegmentHeldSourceV1({rect,stage,root,label=null}){
 if(!(root instanceof NativeHalfTexture)||label!==null&&!(label.texture instanceof NativeHalfTexture))throw RangeError("Explicit held source textures required");
 const plan=segmentLensHeldCapturePlanV1({rect,stage,rootSize:[root.width,root.height],label:label&&{rect:label.rect,size:[label.texture.width,label.texture.height]}});
 const words=t=>{const a=new Uint16Array(t.width*t.height*4);t[copyHalfTransport](a,null,0);return a;};
 const compact=segmentLensSourceCaptureV1({...plan,draws:plan.draws.map((d,i)=>({...d,words:words(i?label.texture:root)}))}).words;
 const [w,h]=plan.size,[x,y,dw,dh]=plan.definedRect,full=new Uint16Array(w*h*4);
 for(let j=0;j<dh;j++)full.set(compact.subarray(j*dw*4,(j+1)*dw*4),((j+y)*w+x)*4);
 return Object.freeze({plan,texture:new NativeHalfTexture(w,h,full)});
}
export async function createSegmentHeldBackdropEvaluatorV1({device:provided}={}){
 const adapter=provided?null:await globalThis.navigator?.gpu?.requestAdapter({powerPreference:"high-performance"});
 if(!provided&&!adapter)throw Error("WebGPU adapter required for held backdrop");
 const device=provided??await adapter.requestDevice({requiredFeatures:["shader-f16"]});
 let field,warp,disposed=false;
 try{
  field=await createSegmentHeldFieldEvaluatorV1({device});warp=await createSegmentHeldWarpEvaluatorV1({device});
  async function evaluate({rect,root,amount=9,generic=[false,false]}){
   if(disposed)throw Error("Held backdrop evaluator disposed");
   const capture=captureSegmentHeldSourceV1({rect,stage:"backdrop",root});
   const fp=segmentLensHeldFieldPlanV1({rect,stage:"backdrop"}),f=await field.evaluate({rect,stage:"backdrop",generic});
   const [x,y,w,h]=rect,l=Math.ceil(x),r=Math.floor(x+w),validSize=[r-l,h],sourceOrigin=capture.plan.origin;
   const plan=segmentLensHeldWarpPlanV1({rect:[l,y,r-l,h],sourceSize:capture.plan.size,fieldSize:fp.size,targetSize:capture.plan.size,sourceOrigin,fieldOrigin:fp.origin,targetOrigin:sourceOrigin,validSize,scissor:[0,0,w,h],amount});
   const result=await warp.evaluate({plan,source:capture.texture,field:f});
   return Object.freeze({capture:capture.texture,field:f,warp:result.composited,capturePlan:capture.plan,fieldPlan:fp,warpPlan:plan});
  }
  const a=adapter?.info;return Object.freeze({evaluate,adapter:a?Object.freeze({vendor:a.vendor,architecture:a.architecture,isFallbackAdapter:a.isFallbackAdapter}):null,dispose(){if(!disposed){disposed=true;field.dispose();warp.dispose();if(!provided)device.destroy();}}});
 }catch(e){field?.dispose();warp?.dispose();if(!provided)device.destroy();throw e;}
}

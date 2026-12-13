// Resolved content from the explicit label capture, with generated fields,
// shadow blend and corner clipping. Does not generate label/noise/mask assets.
import {NativeHalfTexture} from "./half-sampler.mjs";
import {segmentLensHeldFieldPlanV1} from "./segment-lens-v1.mjs";
import {createSegmentHeldFieldEvaluatorV1} from "./segment-held-field-v1.mjs";
import {segmentLensHeldWarpPlanV1,createSegmentHeldWarpEvaluatorV1} from "./segment-held-warp-v1.mjs";
import {createSegmentRestCoverageEvaluatorV1} from "./segment-rest-coverage-gpu-v1.mjs";
import {renderSegmentHeldShadowCornerV1} from "./segment-held-shadow-v1.mjs";
export function segmentHeldContentPlanV1({rect}){
 const [x,y,w,h]=rect,p=segmentLensHeldFieldPlanV1({rect,stage:"content"}),a=segmentLensHeldFieldPlanV1({rect,stage:"backdrop"});
 if(!Number.isInteger(x))throw RangeError("Fractional held content geometry not yet qualified");
 return segmentLensHeldWarpPlanV1({rect,sourceSize:a.size,fieldSize:p.size,targetSize:p.size,sourceOrigin:[x,y],fieldOrigin:p.origin,targetOrigin:p.origin,validSize:[w,h],scissor:[0,0,w+35,91],amount:-17.5});
}
export async function createSegmentHeldContentEvaluatorV1({device:provided}={}){
 const adapter=provided?null:await globalThis.navigator?.gpu?.requestAdapter({powerPreference:"high-performance"});
 if(!provided&&!adapter)throw Error("WebGPU adapter required");
 const device=provided??await adapter.requestDevice({requiredFeatures:["shader-f16"]});let field,warp,coverage,disposed=false;
 try{
  field=await createSegmentHeldFieldEvaluatorV1({device});warp=await createSegmentHeldWarpEvaluatorV1({device});coverage=await createSegmentRestCoverageEvaluatorV1({device});
  return Object.freeze({adapter:adapter?Object.freeze({vendor:adapter.info.vendor,architecture:adapter.info.architecture,isFallbackAdapter:adapter.info.isFallbackAdapter}):null,dispose(){if(!disposed){disposed=true;field.dispose();warp.dispose();coverage.dispose();if(!provided)device.destroy();}},async evaluate({rect,labels,generic,mask,noise}){
   if(disposed||!(labels instanceof NativeHalfTexture))throw Error("Invalid held content inputs");
   const plan=segmentHeldContentPlanV1({rect}),f=await field.evaluate({rect,stage:"content",generic}),r=await warp.evaluate({plan,source:labels,field:f}),corner=await coverage.evaluateHeldCorner({rect});
   return Object.freeze({field:f,warped:r.isolated,...renderSegmentHeldShadowCornerV1({rect,before:r.isolated,mask,noise,coverage:corner})});
  }});
 }catch(e){field?.dispose();warp?.dispose();coverage?.dispose();if(!provided)device.destroy();throw e;}
}

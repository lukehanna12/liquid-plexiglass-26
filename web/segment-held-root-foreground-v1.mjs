// Resolved finite warm content -> inner displacement -> foreground/rim.
import {NativeHalfTexture} from "./half-sampler.mjs";
import {segmentLensHeldFieldPlanV1} from "./segment-lens-v1.mjs";
import {createSegmentHeldFieldEvaluatorV1} from "./segment-held-field-v1.mjs";
import {createSegmentHeldWarpEvaluatorV1,segmentLensHeldWarpPlanV1} from "./segment-held-warp-v1.mjs";
import {createSegmentHeldMaterialEvaluatorV1} from "./segment-held-material-v1.mjs";
export function segmentHeldRootForegroundPlanV1({rect,rootSize}){
 const c=segmentLensHeldFieldPlanV1({rect,stage:"content"}),f=segmentLensHeldFieldPlanV1({rect,stage:"innerWarm"}),span=Math.ceil(rect[0]+rect[2])-Math.floor(rect[0]),validSize=[span+35,91];
 return segmentLensHeldWarpPlanV1({rect:[...c.origin,...validSize],sourceSize:c.size,fieldSize:f.size,targetSize:rootSize,sourceOrigin:c.origin,fieldOrigin:f.origin,targetOrigin:[0,0],validSize,scissor:[...f.origin,span+63,119],amount:-14});
}
export async function createSegmentHeldRootForegroundEvaluatorV1({device:provided}={}){
 const adapter=provided?null:await globalThis.navigator?.gpu?.requestAdapter({powerPreference:"high-performance"});
 if(!provided&&!adapter)throw Error("WebGPU adapter required");
 const device=provided??await adapter.requestDevice({requiredFeatures:["shader-f16"]});
 let field,warp,material,disposed=false;
 try{
  field=await createSegmentHeldFieldEvaluatorV1({device});warp=await createSegmentHeldWarpEvaluatorV1({device});material=await createSegmentHeldMaterialEvaluatorV1({device});
  return Object.freeze({adapter:adapter?Object.freeze({vendor:adapter.info.vendor,architecture:adapter.info.architecture,isFallbackAdapter:adapter.info.isFallbackAdapter}):null,
   dispose(){if(!disposed){disposed=true;field.dispose();warp.dispose();material.dispose();if(!provided)device.destroy();}},
   async evaluate({rect,background,content,generic,scissor,highlightScissor,highlightBranch}){
    if(disposed||!(background instanceof NativeHalfTexture)||!(content instanceof NativeHalfTexture))throw Error("Invalid held foreground inputs");
    const plan=segmentHeldRootForegroundPlanV1({rect,rootSize:[background.width,background.height]}),f=await field.evaluate({rect,stage:"innerWarm",generic});
    const w=await warp.evaluate({plan,source:content,field:f,destination:background});
    const fg=await material.evaluate({rect,kind:"foreground",root:w.composited,targetOrigin:[0,0],scissor,highlightScissor,highlightBranch});
    return Object.freeze({plan,field:f,warped:w.composited,capture:fg.capture,final:fg.final});
   }});
 }catch(e){field?.dispose();warp?.dispose();material?.dispose();if(!provided)device.destroy();throw e;}
}

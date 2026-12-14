// Joined cold material route. The finite cold inner field is admitted
// only for explicit lossless storage. A device-specific lossy field is
// not silently substituted by a portable approximation.
import {NativeHalfTexture} from "./half-sampler.mjs";
import {segmentLensHeldFieldPlanV1} from "./segment-lens-v1.mjs";
import {createSegmentHeldBackdropEvaluatorV1} from "./segment-held-backdrop-v1.mjs";
import {segmentHeldBackdropCompositePlanV1,renderSegmentHeldBackdropCompositeV1} from "./segment-held-backdrop-composite-v1.mjs";
import {createSegmentRestCoverageEvaluatorV1} from "./segment-rest-coverage-gpu-v1.mjs";
import {createSegmentHeldFieldEvaluatorV1} from "./segment-held-field-v1.mjs";
import {segmentLensHeldWarpPlanV1,createSegmentHeldWarpEvaluatorV1} from "./segment-held-warp-v1.mjs";
import {createSegmentHeldMaterialEvaluatorV1} from "./segment-held-material-v1.mjs";
import {renderSegmentHeldColdShadowSourceV1} from "./segment-held-shadow-v1.mjs";
const f=Math.fround,ceil64=x=>64*Math.ceil(x/64);
export function segmentHeldColdMaterialPlanV1({rect,rootSize,labelRect}){
 const [x,y,w,h]=rect,[lx,ly,lw,lh]=labelRect;
 if(!Number.isInteger(x)||!labelRect.every(Number.isSafeInteger)||lh!==48||ly!==y+4||lw<=0)throw RangeError("Unqualified cold label geometry");
 const targetSize=[ceil64(lw),64],targetOrigin=[lx,ly],p=segmentHeldBackdropCompositePlanV1({rect,rootSize}),[tw,th]=targetSize;
 const scissor=pad=>{const l=Math.max(lx,x-pad),r=Math.min(lx+lw,x+w+pad);if(l>=r)throw RangeError("Cold lens outside label target");return [l-lx,0,r-l,lh];};
 const sx=f(2/tw),sy=f(-2/th),tx=f(-1-f(sx*lx)),ty=f(1-f(sy*ly));
 const composite=Object.freeze({...p,rootSize:Object.freeze(targetSize),targetOrigin:Object.freeze(targetOrigin),scissor:Object.freeze(scissor(0)),clipSpace:true,vertices:Object.freeze(p.vertices.map(v=>Object.freeze([f(v[0]*sx+tx),f(v[1]*sy+ty),0,1,...v.slice(4)])))});
 const field=segmentLensHeldFieldPlanV1({rect,stage:"innerCold"}),warp=segmentLensHeldWarpPlanV1({rect,sourceSize:p.sourceSize,fieldSize:field.size,targetSize,sourceOrigin:[x,y],fieldOrigin:field.origin,targetOrigin,validSize:[w,h],scissor:scissor(14),amount:-14});
 return Object.freeze({composite,warp,field,backgroundScissor:Object.freeze(scissor(9)),foregroundScissor:Object.freeze([0,0,lw,lh]),highlightScissor:Object.freeze(scissor(1)),labelRect:Object.freeze([...labelRect]),targetSize:Object.freeze(targetSize),targetOrigin:Object.freeze(targetOrigin)});
}
export async function createSegmentHeldColdMaterialEvaluatorV1({device:provided}={}){
 const adapter=provided?null:await globalThis.navigator?.gpu?.requestAdapter({powerPreference:"high-performance"});
 if(!provided&&!adapter)throw Error("WebGPU adapter required");
 const device=provided??await adapter.requestDevice({requiredFeatures:["shader-f16"]});let backdrop,coverage,field,warp,material,disposed=false;
 try{
  backdrop=await createSegmentHeldBackdropEvaluatorV1({device});coverage=await createSegmentRestCoverageEvaluatorV1({device});field=await createSegmentHeldFieldEvaluatorV1({device});warp=await createSegmentHeldWarpEvaluatorV1({device});material=await createSegmentHeldMaterialEvaluatorV1({device});
  return Object.freeze({adapter:adapter?Object.freeze({vendor:adapter.info.vendor,architecture:adapter.info.architecture,isFallbackAdapter:adapter.info.isFallbackAdapter}):null,dispose(){if(!disposed){disposed=true;backdrop.dispose();coverage.dispose();field.dispose();warp.dispose();material.dispose();if(!provided)device.destroy();}},
   async evaluate({rect,root,labelRect,mask,noise,backdropGeneric,innerGeneric,innerStorage,bleedDarken,negativeShadowZero,highlightBranch}){
    if(disposed||!(root instanceof NativeHalfTexture)||innerStorage!=="lossless")throw Error("Explicit lossless cold field storage required");
    const p=segmentHeldColdMaterialPlanV1({rect,rootSize:[root.width,root.height],labelRect}),b=await backdrop.evaluate({rect,root,generic:backdropGeneric}),zero=new NativeHalfTexture(...p.targetSize,new Uint16Array(p.targetSize[0]*p.targetSize[1]*4)),cm=await coverage.evaluatePortal({plan:p.composite,size:p.targetSize}),composited=renderSegmentHeldBackdropCompositeV1({root:zero,source:b.warp,plan:p.composite,coverage:cm});
    const bg=await material.evaluate({rect,kind:"background",root,label:{rect:labelRect,texture:composited},targetOrigin:p.targetOrigin,scissor:p.backgroundScissor,bleedDarken,negativeShadowZero});
    const shadow=renderSegmentHeldColdShadowSourceV1({rect,mask,noise,coverage:await coverage.evaluateHeldShadowSource({rect})}),innerField=await field.evaluate({rect,stage:"innerCold",generic:innerGeneric}),inner=await warp.evaluate({plan:p.warp,source:shadow,field:innerField,destination:bg.final});
    const fg=await material.evaluate({rect,kind:"foreground",root,label:{rect:labelRect,texture:inner.composited},targetOrigin:p.targetOrigin,scissor:p.foregroundScissor,highlightScissor:p.highlightScissor,highlightBranch});
    return Object.freeze({plan:p,backdrop:b,composited,backgroundCapture:bg.capture,background:bg.final,shadow,innerField,warped:inner.composited,foregroundCapture:fg.capture,final:fg.final});
   }});
 }catch(e){backdrop?.dispose();coverage?.dispose();field?.dispose();warp?.dispose();material?.dispose();if(!provided)device.destroy();throw e;}
}

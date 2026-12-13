// Resolved lossless held material stage. Generates the backdrop capture,
// optical mesh/field and final foreground rim, without intermediate oracles.
import {NativeHalfTexture} from "./half-sampler.mjs";
import {captureSegmentHeldSourceV1} from "./segment-held-backdrop-v1.mjs";
import {createSegmentTrackRasterEvaluatorV1} from "./segment-track-raster-gpu-v1.mjs";
import {segmentHeldOpticalDrawsV1} from "./segment-track-optics-v1.mjs";
import {renderSegmentTrackHighlightsV1,segmentTrackHighlightMaterialV1} from "./segment-track-highlight-v1.mjs";
export async function createSegmentHeldMaterialEvaluatorV1({device}={}){
 const raster=await createSegmentTrackRasterEvaluatorV1({device});let disposed=false;
 return Object.freeze({adapter:raster.adapter,dispose(){if(!disposed){disposed=true;raster.dispose();}},async evaluate({rect,kind,root,label=null,targetOrigin,scissor,highlightScissor=null,highlightBranch,bleedDarken=false,negativeShadowZero=false}){
  if(disposed||!(root instanceof NativeHalfTexture)||!["foreground","background"].includes(kind))throw RangeError("Invalid held material stage");
  const destination=label?.texture??root;
  const capture=captureSegmentHeldSourceV1({rect,stage:kind,root,label});
  const source=capture.texture,sourceSize=[source.width,source.height],targetSize=[destination.width,destination.height],g={rect,kind,sourceSize,sourceOrigin:capture.plan.origin,targetOrigin,targetSize,scissor};
  const valid=new Uint8Array(source.width*source.height*4),[x,y,w,h]=capture.plan.definedRect;
  for(let j=y;j<y+h;j++)valid.fill(1,(j*source.width+x)*4,(j*source.width+x+w)*4);
  const draws=await raster.evaluateHeld(g);
  const material=segmentHeldOpticalDrawsV1({root:destination,source,draws,kind,width:rect[2],bleedDarken,negativeShadowZero,sourceValidity:valid});
  if(kind==="background")return Object.freeze({capture:source,material,final:material});
  if(!highlightScissor||!["held","held-bright"].includes(highlightBranch))throw RangeError("Explicit held foreground highlight scissor required");
  const highlights=await raster.evaluateHeldHighlights({...g,scissor:highlightScissor});
  const final=renderSegmentTrackHighlightsV1({root:material,draws:highlights.map(d=>({...d,binding:segmentTrackHighlightMaterialV1({width:rect[2],branch:highlightBranch,part:d.part})}))});
  return Object.freeze({capture:source,material,final});
 }});
}

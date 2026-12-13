// V35: joined finite native UIKit resting-control pipeline. The scene
// attachment, native allocation and material notification are explicit;
// glyph sources are inputs. No captured intermediate optical pixels.
import {NativeHalfTexture} from "./half-sampler.mjs";
import {segmentTrackSourceV1} from "./segment-track-source-v1.mjs";
import {segmentTrackResolvedBindingV1} from "./segment-track-appearance-v1.mjs";
import {createSegmentTrackRasterEvaluatorV1} from "./segment-track-raster-gpu-v1.mjs";
import {segmentTrackOpticalDrawsV1} from "./segment-track-optics-v1.mjs";
import {segmentTrackHighlightMaterialV1,renderSegmentTrackHighlightsV1} from "./segment-track-highlight-v1.mjs";
import {segmentTrackPortalRestorePlanV1,segmentTrackPortalRestoreV1} from "./segment-track-portal-restore-v1.mjs";
import {segmentTrackPortalPlanV1,segmentTrackPortalCaptureV1} from "./segment-track-portal-v1.mjs";
import {createSegmentRestCoverageEvaluatorV1} from "./segment-rest-coverage-gpu-v1.mjs";
import {renderSegmentRestFiniteV1} from "./segment-rest-pipeline-v1.mjs";
import {renderSegmentRestLabelsV1} from "./segment-rest-label-v1.mjs";

export async function createSegmentRestRendererV1({device:provided}={}){
 const adapter=provided?null:await globalThis.navigator?.gpu?.requestAdapter({powerPreference:"high-performance"});
 if(!provided&&!adapter)throw Error("WebGPU adapter required for finite UIKit renderer");
 const device=provided??await adapter.requestDevice();
 let raster,coverage,disposed=false,lost=false;
 device.lost.then(()=>{lost=true});
 try{
  raster=await createSegmentTrackRasterEvaluatorV1({device});
  coverage=await createSegmentRestCoverageEvaluatorV1({device});
  async function render({root,track,rest,labels=[],portal=null}){
   if(disposed||lost)throw Error("UIKit renderer unavailable");
   if(!(root instanceof NativeHalfTexture)||!track||!rest||!["light","dark"].includes(rest.scheme))throw RangeError("Explicit resolved UIKit resting inputs required");
   const size=[root.width,root.height],{source}=segmentTrackSourceV1({...track,root});
   const rd=await raster.evaluate({geometry:track,size});
   const draws=rd.map(d=>({...d,binding:segmentTrackResolvedBindingV1({...track,width:track.rect[2],part:d.part}).bytes}));
   const sdf=segmentTrackOpticalDrawsV1({root,source,draws});
   let opticalTrack=sdf;
   if(track.active){
    const hd=await raster.evaluateHighlights({geometry:{rect:track.rect,scissor:track.highlightScissor},size});
    opticalTrack=renderSegmentTrackHighlightsV1({root:sdf,draws:hd.map(d=>({...d,binding:segmentTrackHighlightMaterialV1({width:track.rect[2],part:d.part,branch:track.branch})}))});
   }
   const portalAtlas=portal?segmentTrackPortalCaptureV1({root:opticalTrack,plan:segmentTrackPortalPlanV1({...portal,rect:track.rect,rootSize:size})}):null;
   const mask=await coverage.evaluate({geometry:rest.geometry,size});
   const selected=new NativeHalfTexture(...size,renderSegmentRestFiniteV1({...rest,root:opticalTrack,coverage:mask}));
   const labeled=new NativeHalfTexture(...size,renderSegmentRestLabelsV1({root:selected,labels,scheme:rest.scheme}));
   if(disposed||lost)throw Error("UIKit renderer unavailable");
   let final=labeled;
   if(portalAtlas){
    const plan=segmentTrackPortalRestorePlanV1({...portal,rect:track.rect,rootSize:size}),mask=await coverage.evaluatePortal({plan,size});
    final=segmentTrackPortalRestoreV1({root:labeled,atlas:portalAtlas,plan,coverage:mask});
   }
   return Object.freeze({sdf,track:opticalTrack,portalAtlas,selected,labeled,final});
  }
  const a=adapter?.info;
  return Object.freeze({render,adapter:a?Object.freeze({vendor:a.vendor,architecture:a.architecture,isFallbackAdapter:a.isFallbackAdapter}):null,dispose(){if(!disposed){disposed=true;raster.dispose();coverage.dispose();if(!provided)device.destroy();}}});
 }catch(e){raster?.dispose();coverage?.dispose();if(!provided)device.destroy();throw e;}
}

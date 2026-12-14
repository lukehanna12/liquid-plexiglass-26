// Cold label knockout and root restoration. The admitted route requires
// separated glyphs: any nonzero glyph sample in the lens edge band fails.
import {NativeHalfTexture,copyHalfTransport} from "./half-sampler.mjs";
import {binary16Bits,decodeBinary16} from "./binary16.mjs";
import {segmentLabelAlphaV1,segmentRestLabelMatrixV1} from "./segment-rest-label-v1.mjs";
import {vibrantColorMatrix} from "./native-appearance.mjs";
import {mode4Field} from "./native-field.mjs";
import {segmentTrackPortalPlanV1,segmentTrackPortalCaptureV1} from "./segment-track-portal-v1.mjs";
import {segmentTrackPortalRestorePlanV1,segmentTrackPortalRestoreV1} from "./segment-track-portal-restore-v1.mjs";
import {createSegmentRestCoverageEvaluatorV1} from "./segment-rest-coverage-gpu-v1.mjs";
import {createSegmentHeldColdMaterialEvaluatorV1} from "./segment-held-cold-material-v1.mjs";
const f=Math.fround,h=x=>decodeBinary16(binary16Bits(x));
function words(t){const a=new Uint16Array(t.width*t.height*4);t[copyHalfTransport](a,null,0);return a;}
export function renderSegmentHeldColdOverlayV1({rect,root,labelRect,material,labels,scheme}){
 if(!(root instanceof NativeHalfTexture)||!(material instanceof NativeHalfTexture)||!Array.isArray(labels)||labels.length>64||!labelRect.every(Number.isSafeInteger))throw RangeError("Explicit cold overlay inputs required");
 const [ox,oy,lw,lh]=labelRect,[x,y,rw,rh]=rect,w=material.width,ht=material.height;
 if(ox<0||oy<0||lw>w||lh>ht||ox+lw>root.width||oy+lh>root.height)throw RangeError("Cold label bounds");
 const out=new Uint16Array(w*ht*4),src=words(root),matrix=segmentRestLabelMatrixV1({scheme});
 for(const l of labels){
  const [lx,ly,gw,gh]=l.rect;
  if(l.size[0]!==2*gw||l.size[1]!==2*gh)throw RangeError("Cold glyph geometry");
  segmentLabelAlphaV1({...l,uv:[0,0]});
  for(let j=Math.max(0,Math.ceil(ly-oy-.5));j<Math.min(lh,Math.ceil(ly+gh-oy-.5));j++)for(let i=Math.max(0,Math.ceil(lx-ox-.5));i<Math.min(lw,Math.ceil(lx+gw-ox-.5));i++){
   const px=i+ox+.5,py=j+oy+.5,a=segmentLabelAlphaV1({...l,uv:[f((px-lx)/gw),f(1-(py-ly)/gh)]});if(!a)continue;
   // In the observed cold encoder, the third auxiliary draw has
   // a placeholder source bound. The selected optical attachment is
   // not composited into the label backdrop. Admit only the saturated
   // regions of the native knockout; edge-crossing glyphs fail closed.
   let keep=1;
   if(px>=x-2&&px<=x+rw+2&&py>=y-2&&py<=y+rh+2){
    const d=mode4Field(px-x-rw/2,py-y-rh/2,rw,rh,rh/2,{blendX:1,blendY:0}).distance;
    if(d < -3)keep=0;
    else if(d<=3)throw RangeError("Cold glyph intersects unresolved knockout edge band");
   }
   const q=(j*w+i)*4,k=((j+oy)*root.width+i+ox)*4,rgba=Array.from(src.subarray(k,k+4),decodeBinary16),dst=Array.from(out.subarray(q,q+4),decodeBinary16);
   out.set(vibrantColorMatrix({sourceAlpha:a,sampled:rgba,destination:dst,matrix,clampLimit:1,nativeFiniteAppearance:true}).map(v=>binary16Bits(v*keep)),q);
  }
 }
 return new NativeHalfTexture(w,ht,out);
}
export function compositeSegmentHeldColdOverlayV1({root,overlay,labelRect}){
 const [x,y,w,h0]=labelRect,o=words(root),a=words(overlay);
 for(let j=0;j<h0;j++)for(let i=0;i<w;i++){const p=(j*overlay.width+i)*4,q=((j+y)*root.width+i+x)*4,t=h(1-decodeBinary16(a[p+3]));for(let k=0;k<4;k++)o[q+k]=binary16Bits(h(decodeBinary16(a[p+k])+t*decodeBinary16(o[q+k])));}
 return new NativeHalfTexture(root.width,root.height,o);
}
export async function createSegmentHeldColdRootEvaluatorV1({device:provided}={}){
 const adapter=provided?null:await navigator.gpu.requestAdapter({powerPreference:"high-performance"});
 if(!provided&&!adapter)throw Error("WebGPU adapter required");
 const device=provided??await adapter.requestDevice({requiredFeatures:["shader-f16"]});let material,coverage,disposed=false;
 try{
  material=await createSegmentHeldColdMaterialEvaluatorV1({device});coverage=await createSegmentRestCoverageEvaluatorV1({device});
  return Object.freeze({adapter:adapter?Object.freeze({vendor:adapter.info.vendor,architecture:adapter.info.architecture,isFallbackAdapter:adapter.info.isFallbackAdapter}):null,
   dispose(){if(!disposed){disposed=true;material.dispose();coverage.dispose();if(!provided)device.destroy();}},
   async evaluate(options){
    if(disposed)throw Error("Disposed cold root evaluator");
    const {root,labelRect,portalSourceSize,endpoints}=options,m=await material.evaluate(options);
    const overlay=renderSegmentHeldColdOverlayV1({...options,material:m.final}),composited=compositeSegmentHeldColdOverlayV1({root,overlay,labelRect});
    if(!Array.isArray(portalSourceSize)||!Array.isArray(endpoints))throw RangeError("Explicit cold portal topology required");
    const portal={rect:labelRect,sourceSize:portalSourceSize,rootSize:[root.width,root.height],endpoints},atlas=segmentTrackPortalCaptureV1({root,plan:segmentTrackPortalPlanV1(portal)}),plan=segmentTrackPortalRestorePlanV1(portal),mask=await coverage.evaluatePortal({plan,size:portal.rootSize}),final=segmentTrackPortalRestoreV1({root:composited,atlas,plan,coverage:mask});
    return Object.freeze({material:m,overlay,composited,atlas,final});
   }});
 }catch(e){material?.dispose();coverage?.dispose();if(!provided)device.destroy();throw e;}
}

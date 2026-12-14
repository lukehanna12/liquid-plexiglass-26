// Native held label capture: backdrop-aware vibrancy into transparent
// offscreen storage, not the resting label source-over onto the root.
import {NativeHalfTexture,copyHalfTransport} from "./half-sampler.mjs";
import {binary16Bits,decodeBinary16} from "./binary16.mjs";
import {segmentLabelAlphaV1,segmentRestLabelMatrixV1} from "./segment-rest-label-v1.mjs";
import {segmentLensHeldFieldPlanV1} from "./segment-lens-v1.mjs";
import {vibrantColorMatrix} from "./native-appearance.mjs";
const f=Math.fround;
export function renderSegmentHeldLabelCaptureV1({rect,root,labels,scheme}){
 const p=segmentLensHeldFieldPlanV1({rect,stage:"backdrop"}),[ox,oy]=p.origin,[w,h]=p.size;
 if(!(root instanceof NativeHalfTexture)||!Array.isArray(labels)||labels.length>64)throw RangeError("Explicit held label inputs required");
 const matrix=segmentRestLabelMatrixV1({scheme}),out=new Uint16Array(w*h*4),words=new Uint16Array(root.width*root.height*4);
 root[copyHalfTransport](words,null,0);
 for(const label of labels){
  const [x,y,rw,rh]=label.rect;
  if(![x,y,rw,rh].every(Number.isFinite)||rw<=0||rh<=0||label.size?.[0]!==2*rw||label.size?.[1]!==2*rh)throw RangeError("Invalid held glyph geometry");
  segmentLabelAlphaV1({...label,uv:[0,0]});
  for(let j=Math.max(0,Math.ceil(y-oy-.5));j<Math.min(p.definedRect[3],Math.ceil(y+rh-oy-.5));j++)for(let i=Math.max(0,Math.ceil(x-ox-.5));i<Math.min(rect[2],Math.ceil(x+rw-ox-.5));i++){
   if(i+ox<0||i+ox>=root.width||j+oy<0||j+oy>=root.height)throw RangeError("Held glyph outside root");
   const a=segmentLabelAlphaV1({...label,uv:[f((i+ox+.5-x)/rw),f(1-(j+oy+.5-y)/rh)]});
   if(!a)continue;
   const q=(j*w+i)*4,k=((j+oy)*root.width+i+ox)*4,rgba=Array.from(words.subarray(k,k+4),decodeBinary16),dst=Array.from(out.subarray(q,q+4),decodeBinary16);
   const z=vibrantColorMatrix({sourceAlpha:a,sampled:rgba,destination:dst,matrix,clampLimit:1,nativeFiniteAppearance:true});
   out.set(z.map(binary16Bits),q);
  }
 }
 return new NativeHalfTexture(w,h,out);
}

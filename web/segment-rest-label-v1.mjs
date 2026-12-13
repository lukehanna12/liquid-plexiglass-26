// V26 native A8 label sampling and destination vibrancy. Glyph production
// remains explicit; no captured label is used by the runtime implementation.
import {binary16Bits,decodeBinary16} from "./binary16.mjs";
import {nativeHalfAxis,NativeHalfTexture,copyHalfTransport} from "./half-sampler.mjs";
import {vibrantColorMatrix} from "./native-appearance.mjs";
const f=Math.fround;
export function segmentLabelAlphaV1({source,size,uv}){
 if(!Array.isArray(size)||size.length!==2||!size.every(n=>Number.isSafeInteger(n)&&n>0&&n<=4096)||
 !(source instanceof Uint8Array)||source.length!==size[0]*size[1]||!Array.isArray(uv)||uv.length!==2||!uv.every(Number.isFinite))throw RangeError("Invalid UIKit label alpha source");
 const [w,h]=size,[a,b,k]=nativeHalfAxis(f(uv[0]),w),[c,d,z]=nativeHalfAxis(f(uv[1]),h);
 const a8=(source[c*w+a]*(256-k)*(256-z)+source[c*w+b]*k*(256-z)+source[d*w+a]*(256-k)*z+source[d*w+b]*k*z)/(65536*255);
 return decodeBinary16(binary16Bits(a8));
}
export function segmentRestLabelMatrixV1({scheme}){
 if(!["dark","light"].includes(scheme))throw RangeError("Invalid UIKit label appearance");
 const light=scheme==="light",bias=light?-1:1,opacity=light?1:decodeBinary16(binary16Bits(.95));
 return Object.freeze([1,0,0,0,bias,0,1,0,0,bias,0,0,1,0,bias,0,0,0,opacity,0]);
}
export function renderSegmentRestLabelsV1({root,labels,scheme}){
 if(!(root instanceof NativeHalfTexture)||!Array.isArray(labels)||labels.length>64)throw RangeError("Explicit native root and label sources required");
 const m=segmentRestLabelMatrixV1({scheme}),w=root.width,h=root.height,out=new Uint16Array(w*h*4);root[copyHalfTransport](out,null,0);
 for(const l of labels){
  if(!Array.isArray(l.rect)||l.rect.length!==4||!l.rect.every(Number.isFinite)||l.rect[2]<=0||l.rect[3]<=0||
  !Array.isArray(l.size)||l.size.length!==2||l.size[0]!==2*l.rect[2]||l.size[1]!==2*l.rect[3])throw RangeError("Expected native two-times label geometry");
  segmentLabelAlphaV1({...l,uv:[0,0]});
  const [x,y,rw,rh]=l.rect;
  for(let j=Math.max(0,Math.ceil(y-.5));j<Math.min(h,Math.ceil(y+rh-.5));j++)for(let i=Math.max(0,Math.ceil(x-.5));i<Math.min(w,Math.ceil(x+rw-.5));i++){
   const sourceAlpha=segmentLabelAlphaV1({...l,uv:[f((i+.5-x)/rw),f(1-(j+.5-y)/rh)]});
   if(!sourceAlpha)continue;
   const k=(j*w+i)*4,rgba=Array.from(out.subarray(k,k+4),decodeBinary16);
   const result=vibrantColorMatrix({sourceAlpha,sampled:rgba,destination:rgba,matrix:m,clampLimit:1,preserveHue:false,nativeFiniteAppearance:true});
   out.set(result.map(binary16Bits),k);
  }
 }
 return out;
}

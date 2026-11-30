// Explicit little-endian LPH ABI decode from pinned uniform_field_layouts.jsonl.
// No native producer inference; caller declares no-bleed route and EDR word.
import {decodeBinary16} from "./binary16.mjs";
import {validateAirUniforms} from "./air-optics.mjs";
export function decodeAirNoBleedUniforms(bytes,{layout,edr}={}){
 if(!(bytes instanceof Uint8Array)||!["base224","sdf272","sdf264"].includes(layout)||!Number.isFinite(edr)||edr<0)throw RangeError("Explicit LPH layout and EDR required");
 const size={base224:224,sdf272:272,sdf264:264}[layout];
 if(bytes.byteLength!==size)throw RangeError("Invalid LPH argument size");
 const offset=layout==="base224"?0:48,d=new DataView(bytes.buffer,bytes.byteOffset+offset,bytes.byteLength-offset),f=i=>d.getFloat32(i,true),h=i=>decodeBinary16(d.getUint16(i,true)),fv=(i,n)=>Array.from({length:n},(_,j)=>f(i+j*4)),hv=(i,n)=>Array.from({length:n},(_,j)=>h(i+j*2));
 const bool=i=>{const x=h(i);if(x!==0&&x!==1)throw RangeError("Unqualified native Boolean");return x===1;};
 const height=(amount,inv)=>{
  if(amount===0&&(!Number.isFinite(inv)||inv<=0))return 1; // dead envelope; no invented active value
  if(!Number.isFinite(inv)||inv<=0)throw RangeError("Unqualified active inverse-height operand");
  return 1/inv;
 };
 if(h(180)!==0||h(206)!==0)throw RangeError("Not the supported no-bleed ARM64 route");
 const innerAmount=f(16),outerAmount=f(24),shadowAmount=f(56);
 const u={displacementMatrix:fv(0,4),innerAmount,innerHeight:height(innerAmount,f(20)),outerAmount,outerHeight:height(outerAmount,f(28)),outerStart:f(32),outerEnd:f(36),blurWord:f(40),
 shadowAmount,shadowHeight:height(shadowAmount,f(60)),shadowOffset:fv(64,2),shadowBlurWord:f(72),shadowCoverageScale:f(76),faceRows:hv(80,12),shadowRows:hv(128,12),
 shadowFaceOpacity:f(152),shadowBaseAlpha:f(156),blurWeights:hv(160,4),blurDistances:hv(168,4),faceOpacity:h(182),shadowDistanceOffset:h(188),shadowOpacity:h(190),outerOpacity:h(192),
 holdingOpacity:h(194),holdingStart:h(196),holdingEnd:h(198),clampLimit:h(200),preserveHue:bool(202),holdingWhite:h(204),complex:bool(208),edr};
 validateAirUniforms(u);if(!u.shadowOffset.every(Number.isFinite))throw RangeError("Invalid shadow offset");
 for(const k of ["displacementMatrix","shadowOffset","faceRows","shadowRows","blurWeights","blurDistances"])Object.freeze(u[k]);
 return Object.freeze(u);
}

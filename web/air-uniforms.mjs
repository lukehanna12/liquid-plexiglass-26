// Explicit little-endian LPH ABI decode from pinned uniform_field_layouts.jsonl.
// No native producer inference; caller declares layout and EDR word.
import {decodeBinary16} from "./binary16.mjs";
import {validateAirUniforms,validateAirBleed} from "./air-optics.mjs";
export function decodeAirBackgroundUniforms(bytes,{layout,edr,nativeFiniteRefraction=false,nativeFiniteBackground=false}={}){
 if(!(bytes instanceof Uint8Array)||!["base224","sdf272","sdf264"].includes(layout)||bytes.byteLength!=={base224:224,sdf272:272,sdf264:264}[layout])throw RangeError("Invalid explicit LPH layout");
 const offset=layout==="base224"?0:48,d=new DataView(bytes.buffer,bytes.byteOffset+offset,bytes.byteLength-offset);
 const f=i=>d.getFloat32(i,true),h=i=>decodeBinary16(d.getUint16(i,true));
 const amount=f(48),inv=f(52),opacity=h(180);
 const bleed=Object.freeze({rows:Object.freeze(Array.from({length:12},(_,i)=>h(104+2*i))),darken:Object.freeze([h(184),h(186)]),amount,height:opacity===0&&(!(inv>0)||amount===0&&inv===Infinity)?1:1/inv,blurWord:f(44),start:h(176),end:h(178),opacity});
 validateAirBleed(bleed);
 const noBleed=Uint8Array.from(bytes);new DataView(noBleed.buffer).setUint16(offset+180,0,true);
 return Object.freeze({uniforms:decodeAirNoBleedUniforms(noBleed,{layout,edr,nativeFiniteRefraction:nativeFiniteRefraction||nativeFiniteBackground,nativeFiniteBackground}),bleed,...(nativeFiniteBackground?{finiteRefraction:Object.freeze({background:true,inverse:Object.freeze([f(20),f(28),f(60),f(52)]),wide:h(206)===1})}:nativeFiniteRefraction?{finiteRefraction:Object.freeze({inverse:Object.freeze([f(20),f(28)]),wide:h(206)===1})}:{})});
}
export function decodeAirNoBleedUniforms(bytes,{layout,edr,nativeFiniteRefraction=false,nativeFiniteBackground=false}={}){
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
 if(h(180)!==0||h(206)!==0&&!(nativeFiniteRefraction&&h(206)===1))throw RangeError("Not the supported no-bleed ARM64 route");
 // Retained clock-text binding: +Inf inverse shadow coverage is dead at zero opacity.
 // Normalize only that inactive lane; reject nonfinite active scales.
 const innerAmount=f(16),outerAmount=f(24),shadowAmount=f(56);
 const u={displacementMatrix:fv(0,4),innerAmount,innerHeight:height(innerAmount,f(20)),outerAmount,outerHeight:height(outerAmount,f(28)),outerStart:f(32),outerEnd:f(36),blurWord:f(40),
 shadowAmount,shadowHeight:height(shadowAmount,f(60)),shadowOffset:fv(64,2),shadowBlurWord:f(72),shadowCoverageScale:h(190)===0&&f(76)===Infinity?0:f(76),faceRows:hv(80,12),shadowRows:hv(128,12),
 shadowFaceOpacity:f(152),shadowBaseAlpha:f(156),blurWeights:hv(160,4),blurDistances:hv(168,4),faceOpacity:h(182),shadowDistanceOffset:h(188),shadowOpacity:h(190),outerOpacity:h(192),
 holdingOpacity:nativeFiniteBackground?Math.max(0,h(194)):h(194),holdingStart:h(196),holdingEnd:h(198),clampLimit:h(200),preserveHue:bool(202),holdingWhite:h(204),complex:bool(208),edr};
 validateAirUniforms(u);if(!u.shadowOffset.every(Number.isFinite))throw RangeError("Invalid shadow offset");
 for(const k of ["displacementMatrix","shadowOffset","faceRows","shadowRows","blurWeights","blurDistances"])Object.freeze(u[k]);
 return Object.freeze(u);
}

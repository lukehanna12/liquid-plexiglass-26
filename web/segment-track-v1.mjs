// UIKit GlassStyleProvider, 48pt horizontal track. Native evidence V19.
// Explicit source allocation and appearance are required; this is a binding
// producer, NOT a reconstruction of the native adaptive appearance policy.
import {binary16Bits} from "./binary16.mjs";
import {decodeAirBackgroundUniforms} from "./air-uniforms.mjs";
import {windowAppearanceBytes} from "./native-filter.mjs";
import {observedBlurWord} from "./public-scalars.mjs";
import {segmentLensHostStateV1} from "./segment-lens-v1.mjs";
export function segmentTrackBindingV1({width,sourceSize,part=0,active,appearance,shadowOpacity}){
 if(!Number.isFinite(width)||width<48||![-4,0,4].includes(part)||
 !Array.isArray(sourceSize)||sourceSize.length!==2||!sourceSize.every(n=>Number.isSafeInteger(n)&&n>0&&n<=16384)||
 typeof active!=="boolean"||!appearance||typeof appearance.bleedDarken!=="boolean"||
 !Number.isFinite(appearance.clamp)||appearance.clamp<0||
 !Number.isFinite(shadowOpacity)||shadowOpacity<0||shadowOpacity>1||(!active&&shadowOpacity!==0))
 throw RangeError("Invalid explicit UIKit track operands");
 const bytes=new Uint8Array(264),d=new DataView(bytes.buffer);
 const prefix=[width/2,24,part,0,1,0,0,1,0,1,24,0];
 const floats=[.25/sourceSize[0],0,0,.25/sourceSize[1],-38.4,1/12,
 active?9.6:0,active?1/6:Infinity,-1,-.5,observedBlurWord(active?4/3:2,1,.25),0,
 16.8,1/16.8,30,1/19.2,0,-8,0,active?1/24:Infinity];
 prefix.forEach((v,i)=>d.setFloat32(i*4,v,true));
 floats.forEach((v,i)=>d.setFloat32(48+i*4,v,true));
 const h=(i,v)=>d.setUint16(48+i,binary16Bits(Math.fround(v)),true);
 [1,active?.5:0,0,active?-.5:0,active?-24:0,active?-1:0,0,0,1,0,0,1].forEach((v,i)=>h(160+i*2,v));
 h(190,shadowOpacity);h(192,active?.3:0);h(194,active?1:0);
 h(196,active?-1:0);h(198,active?-.5:0);h(204,active?.97:1);h(208,1);
 const result=windowAppearanceBytes(bytes,"sdf264",appearance,1);
 return Object.freeze({bytes:result,...decodeAirBackgroundUniforms(result,{layout:"sdf264",edr:1})});
}
const matrices=Object.freeze({
 dark:Object.freeze([1.082,-.113,-.011,0,.135,-.034,1.003,-.011,0,.135,-.034,-.113,1.105,0,.135,0,0,0,1,0].map(Math.fround)),
 light:Object.freeze([1.185,-.05,-.005,0,-.2,-.015,1.15,-.005,0,-.2,-.015,-.05,1.195,0,-.2,0,0,0,1,0].map(Math.fround))
});
export function segmentRestMaterialV1({scheme}){
 if(!Object.hasOwn(matrices,scheme))throw RangeError("Invalid UIKit appearance");
 return Object.freeze({radius:20,blurRadius:2,matrix:matrices[scheme],shadowOpacity:0});
}
// Native resting selection target only. Does not assume that CA's blur and
// color-matrix composition are equivalent to a CSS filter.
export function segmentRestPlanV1({widths,selected=0,rtl=false,scheme}){
 if(typeof rtl!=="boolean")throw RangeError("Invalid UIKit layout direction");
 const state=segmentLensHostStateV1({widths,selected,rtl});
 const m=state.model;
 return Object.freeze({trackRect:Object.freeze([0,0,widths.reduce((a,b)=>a+b,0),48]),trackRadius:24,
 thumbRect:Object.freeze([m.center-m.width/2,4,m.width,40]),material:segmentRestMaterialV1({scheme})});
}

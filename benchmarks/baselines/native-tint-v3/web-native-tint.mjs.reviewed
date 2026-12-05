import {binary16Bits,decodeBinary16} from "./binary16.mjs";
// Finite mounted SwiftUI tint/environment filter graph, not native hue rendering.
// The 19 invariant lanes and lane 18 alpha are directly observed native bytes.
const TINT=Object.freeze({
 light:"1687433f04a85b3e2eddb13c00000000d0ccccbd70a4823d71206a3f2460b13c00000000d0ccccbd188c823d20bf5b3eb6be383f00000000d0ccccbd0000000000000000000000000000803f00000000",
 dark:"1687433f04a85b3e2eddb13c00000000d0cccc3d70a4823d71206a3f2460b13c00000000c8cccc3d188c823d20bf5b3eb6be383f00000000c8cccc3d0000000000000000000000000000803f00000000"});
const VIBRANCY=Object.freeze({
 light:"3ee8993fe02d80bf16d9cebd000000006666663f075f98be9b55ff3e840dcfbd000000006666663f226c98be522780bf270fb33f000000006666663f0000000000000000000000000000803f00000000",
 dark:"7e8c2940121497bfd781f3bd000000009999193ef38eb3be7bf2e83f211ff4bd000000009999193e2aa9b3bef60697bfaa603840000000009999193e0000000000000000000000000000803f00000000"});
function matrix(hex){
 const bytes=Uint8Array.from(hex.match(/../g),v=>parseInt(v,16)),view=new DataView(bytes.buffer);
 return Array.from({length:20},(_,i)=>view.getFloat32(i*4,true));
}
export function nativeStaticTintGraph({style,scheme,opacity=null,interactive=false}){
 if(!["regular","clear"].includes(style)||!Object.hasOwn(TINT,scheme)||typeof interactive!=="boolean"||
    opacity!==null&&(!Number.isFinite(opacity)||opacity<0||opacity>1))throw RangeError("Invalid static tint graph");
 const tint=opacity===null?null:matrix(TINT[scheme]);if(tint)tint[18]=Math.fround(opacity);
 return Object.freeze({layerCount:tint?20:13,filterCount:tint?3:2,baseScale:style==="regular"?.25:.5,
  tintMatrix:tint?Object.freeze(tint):null,vibrancy:Object.freeze(matrix(VIBRANCY[scheme])),backdropAware:tint!==null,
  scope:"finite 128x84 mounted SwiftUI static state; hue and actual event response unresolved"});
}

// Mounted container tint matrix words for explicit sRGB red and blue, not
// SwiftUI's dynamic system Color.red/blue. Alpha is the sole varying lane.
const CONTAINER_TINT=Object.freeze({
 dark:Object.freeze({
 red:"0e9f02bc91b5dbbc447031bb0000000052b8803f4fca313d4486153e8883713c0000000049e1fabc6dca313d5d86153eb083713c0000000071e1fabc0000000000000000000000000000803f00000000",
 blue:"4fca313d4486153e8883713c0000000047e1fabc4fca313d4486153e8883713c0000000049e1fabc0e9f02bc91b5dbbc447031bb0000000052b8803f0000000000000000000000000000803f00000000"}),
 light:Object.freeze({
 red:"7229ae3d1379923ebe95ec3c000000009a99193f000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000803f00000000",
 blue:"000000000000000000000000000000000000000000000000000000000000000000000000000000007229ae3d1379923ebe95ec3c000000009a99193f0000000000000000000000000000803f00000000"})
});
export const nativeContainerTintCurve=Object.freeze([Math.fround(.60938),Math.fround(.00663),Math.fround(.47124),Math.fround(.99115)]);
export function nativeContainerTintMatrix(scheme,rgba){
 if(!Object.hasOwn(CONTAINER_TINT,scheme)||rgba?.length!==4||!Array.from(rgba).every(x=>Number.isFinite(x)&&x>=0&&x<=1))throw RangeError("Invalid container tint");
 const hue=rgba[0]===1&&rgba[1]===0&&rgba[2]===0?"red":rgba[0]===0&&rgba[1]===0&&rgba[2]===1?"blue":null;
 if(hue===null)return null;
 const m=matrix(CONTAINER_TINT[scheme][hue]);m[18]=Math.fround(rgba[3]);return Object.freeze(m);
}
// Continuous counterpart of the observed [-1,0,10] white/white/clear
// premultiplied gradient. Invert the actual timing curve's x coordinate.
export function nativeContainerTintWeight(distance){
 if(!Number.isFinite(distance))throw RangeError("Finite tint distance required");
 if(distance<=0)return 1;if(distance>=10)return 0;
 const [x1,y1,x2,y2]=nativeContainerTintCurve,x=distance/10;
 const cubic=(t,a,b)=>3*(1-t)*(1-t)*t*a+3*(1-t)*t*t*b+t*t*t;
 let lo=0,hi=1;for(let i=0;i<48;i++){const t=(lo+hi)/2;if(cubic(t,x1,x2)<x)lo=t;else hi=t;}
 return Math.max(0,Math.min(1,1-cubic((lo+hi)/2,y1,y2)));
}
// Native mask/gradient operands; matrix compositing is an explicitly
// portable projection over the evaluated backdrop, not vibrantColorMatrix
// native execution. Preserve coverage and premultiplied alpha.
export function projectContainerTint(base,distance,m){
 const weight=nativeContainerTintWeight(distance)*m[18],a=base[3];
 if(weight===0||a===0)return base;
 const rgb=base.slice(0,3).map(v=>v/a);
 return [...rgb.map((v,i)=>a*(v+(m[5*i]*rgb[0]+m[5*i+1]*rgb[1]+m[5*i+2]*rgb[2]+m[5*i+3]+m[5*i+4]-v)*weight)),a];
}

// Explicit, host-confirmed inactive opaque RGBA16Float center composition.
// The matrix coefficients and half arithmetic are independently witnessed;
// the supplied background is the already composed face, not a source guess.
export function nativeInactiveTintPlan({style,scheme,active,size,color}){
 if(active!==false||size?.length!==2||!((size[0]===128&&(size[1]===84||size[1]===48))||(size[0]===320&&size[1]===64)))
  throw RangeError("Inactive tint requires confirmed inactive qualified capsule");
 if(color!==null&&(!color||color.linearRGBA?.length!==4||
    !Array.from(color.linearRGBA).every(x=>Number.isFinite(x)&&Math.fround(x)===x)||
    color.linearRGBA.slice(0,3).some(x=>Math.abs(x)>4)||
    !(color.linearRGBA[3]>=0&&color.linearRGBA[3]<=1)||
    (color.headroom!==null&&(!Number.isFinite(color.headroom)||Math.fround(color.headroom)!==color.headroom||color.headroom<0||color.headroom>4))))
  throw RangeError("Resolved HDR color outside qualified inactive domain");
 const graph=nativeStaticTintGraph({style,scheme,opacity:color===null?null:color.linearRGBA[3]});
 return Object.freeze({...graph,matrixHalf:graph.tintMatrix===null?null:Object.freeze(graph.tintMatrix.map(binary16Bits)),
  color:color===null?null:Object.freeze({linearRGBA:Object.freeze(Array.from(color.linearRGBA)),headroom:color.headroom}),
  scope:"host-confirmed inactive qualified capsule, opaque half-float center; pre-tint face supplied"});
}
export function validateInactiveTintBackground(background){
 if(background?.length!==4||!Array.from(background).every(w=>Number.isInteger(w)&&w>=0&&w<=65535&&(w&0x7c00)!==0x7c00)||
    background[3]!==0x3c00||Array.from(background).slice(0,3).some(w=>{const x=decodeBinary16(w);return x<-.75||x>1;}))
  throw RangeError("Opaque finite half face in [-.75,1] required");
}
export function nativeInactiveTintHalf(options){
 const plan=nativeInactiveTintPlan(options),d=Array.from(options.background);
 validateInactiveTintBackground(d);
 const m=plan.matrixHalf;
 if(m===null||!(m[18]&0x7fff))return d;
 const H=x=>decodeBinary16(binary16Bits(x)),a=decodeBinary16(m[18]),inv=H(1-a),rgb=d.slice(0,3).map(decodeBinary16);
 const out=rgb.map((x,i)=>{
  const row=m.slice(i*5,i*5+5).map(decodeBinary16);
  // In this bounded domain, the exact dyadic product plus addend fits
  // binary64; round once to half, including cancellation near zero.
  let v=row[4];
  for(const j of [1,0,2])v=H(v+row[j]*rgb[j]);
  const src=H(v*a);
  return binary16Bits(src+inv*x);
 });
 return [...out,0x3c00];
}

// Source words are opaque encoded sRGB on the qualified 1/32 lattice.
export function validateInactiveUniformTintSource(size,source){
 if(size?.length!==2||size[0]!==128||size[1]!==84||source?.length!==4||source[3]!==0x3c00||
    Array.from(source).slice(0,3).some(w=>!Number.isInteger(w)||w<0||w>0x3c00||!Number.isInteger(decodeBinary16(w)*32)))
  throw RangeError("Expected qualified opaque encoded sRGB lattice source");
}

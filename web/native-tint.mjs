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

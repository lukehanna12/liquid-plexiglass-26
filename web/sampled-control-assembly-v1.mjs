// Bounded identity-scale hidden SwiftUI control geometry plan, not private
// vertex payload, full texture generation, or active optical uniform selection.
import {nativeMaterialScalars} from "./public-scalars.mjs";
import {resolveNativeMaterialBackgroundBindingV1} from "./native-filter.mjs";
const grid=v=>Number.isFinite(v)&&Number.isSafeInteger(v*2)&&Math.abs(v)<=32768;
export function planSampledControlAssemblyV1({rect,radius,style,scheme}={}){
 if(!Array.isArray(rect)||rect.length!==4||!rect.every(grid)||rect[2]<=0||rect[3]<=0||rect[2]>380||rect[3]>380||
 !Number.isFinite(radius)||radius<0||!["regular","clear"].includes(style)||!["light","dark"].includes(scheme))throw RangeError("Resolved half-point rectangle and hidden control context required");
 const [x,y,w,h]=rect,extent=[Math.ceil(x+w)-Math.floor(x),Math.ceil(y+h)-Math.floor(y)];
 const textureSize=[64*Math.ceil((extent[0]+20)/64),64*Math.ceil((extent[1]+28)/64)];
 const d=Math.min(w,h),r=Math.min(radius,d/2),cornerExtent=r*1.528665,whole=cornerExtent>=Math.max(w,h)/2;
 return Object.freeze({rect:Object.freeze([...rect]),integerExtent:Object.freeze(extent),textureSize:Object.freeze(textureSize),radius:r,cornerExtent,route:whole?"whole":"split",draws:Object.freeze(whole?[Object.freeze({program:"Iscd",indexCount:6})]:[Object.freeze({program:"Iscd",indexCount:24}),Object.freeze({program:"Irsd",indexCount:30})]),material:nativeMaterialScalars(style,scheme,"inactive",d,d,2)});
}
// Resolve the known inactive scalar producer into an explicit existing
// base224 binding. All remaining Context/face/offset/opaque inputs are supplied.
export function resolveSampledControlBackgroundBindingV1(binding,inputs,geometry){
 if(binding?.layout!=="base224"||inputs?.layout!=="base224")throw RangeError("Explicit base224 sampled binding required");
 const p=planSampledControlAssemblyV1(geometry),d=Math.min(p.rect[2],p.rect[3]);
 return resolveNativeMaterialBackgroundBindingV1(binding,inputs,{style:geometry.style,scheme:geometry.scheme,profile:"inactive",minDimension:d,maxDimension:d,displayScale:2});
}

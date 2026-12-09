// Finite axis-aligned hidden-control resource extent candidate.
// Neither directional origin is claimed: their extent is identical when
// 8*scaleY is integral. Never use the candidate as the native mesh origin.
import {planHiddenControlMaterialV1} from "./hidden-control-material-v1.mjs";
const lattice=(v,n)=>Number.isFinite(v)&&Number.isSafeInteger(v*n)&&Math.abs(v)<=32768;
export function planSampledControlAssemblyV2(q={}){
 const {rect,localSize,axisScale,radius,style,scheme,displayScale,profile}=q;
 if(profile!=="settled-hidden-swiftui"||displayScale!==2||
 !Array.isArray(rect)||rect.length!==4||!rect.every(v=>lattice(v,32))||
 !Array.isArray(localSize)||localSize.length!==2||!localSize.every(v=>lattice(v,2)&&v>0&&v<=380)||
 !Array.isArray(axisScale)||axisScale.length!==2||!axisScale.every(v=>lattice(v,8)&&v>=.375&&v<=3.125)||
 !Number.isFinite(radius)||radius<0||!["regular","clear"].includes(style)||!["light","dark"].includes(scheme)||
 rect[2]!==localSize[0]*axisScale[0]||rect[3]!==localSize[1]*axisScale[1])
  throw RangeError("Resolved dyadic axis-aligned hidden control required");
 const [x,y,w,h]=rect,[sx,sy]=axisScale;
 const extent=[Math.ceil(x+w+9*sx)-Math.floor(x-9*sx)+2,Math.ceil(y+h+17*sy)-Math.floor(y-9*sy)+2];
 const textureSize=extent.map(v=>64*Math.ceil(v/64));
 const r=Math.min(radius,Math.min(...localSize)/2),cornerExtent=r*1.528665,whole=cornerExtent>=Math.max(...localSize)/2;
 return Object.freeze({textureSize:Object.freeze(textureSize),expandedIntegerExtent:Object.freeze(extent),route:whole?"whole":"split",radius:r,cornerExtent,draws:Object.freeze(whole?[Object.freeze({program:"Iscd",indexCount:6})]:[Object.freeze({program:"Iscd",indexCount:24}),Object.freeze({program:"Irsd",indexCount:30})]),appearance:planHiddenControlMaterialV1({style,scheme,localSize,displayScale,profile})});
}

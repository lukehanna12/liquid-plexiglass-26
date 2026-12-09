// Hidden, non-key SwiftUI static profile; not an active adaptive appearance selector.
import {nativeMaterialScalars} from "./public-scalars.mjs";
import {unpackNativeBindingV1,resolveNativeBackgroundBindingV1,resolveNativeMaterialBackgroundBindingV1} from "./native-filter.mjs";
const f=Math.fround;
const matrix=(white,black,saturation,alpha,whiteFill=false)=>{
 const a=f(alpha),c=whiteFill?a:0;
 return Object.freeze({white:f(white),black:f(black),saturation:f(saturation),premultipliedFill:Object.freeze([c,c,c,a])});
};
export function planHiddenControlMaterialV1({style,scheme,localSize,displayScale,profile}={}){
 if(profile!=="settled-hidden-swiftui"||!["regular","clear"].includes(style)||!["light","dark"].includes(scheme)||!Array.isArray(localSize)||localSize.length!==2||!localSize.every(x=>Number.isFinite(x)&&x>0&&x<=380))throw RangeError("Explicit hidden SwiftUI material context required");
 const d=Math.min(...localSize),small=d<=64,dark=scheme==="dark",clear=style==="clear";
 const material=nativeMaterialScalars(style,scheme,"inactive",d,d,displayScale);
 const face=clear?(dark?matrix(.8,.05,1,.05,true):matrix(.95,.2,1,.1,true)):dark?(small?matrix(.5,.1,1,.25):matrix(.6,.2,1,.35)):(small?matrix(.97,.8,1,.25,true):matrix(.95,.5,1,.35,true));
 const bleed=clear?matrix(1,.75,1.2,0):dark?matrix(.5,0,1,0):matrix(1,.9,1.2,0);
 const shadow=clear?matrix(1,0,1.2,.1):dark?matrix(.5,0,1,0):matrix(1,0,1.8,small?.05:.12);
 return Object.freeze({material,face,bleed,shadow,bleedDarken:clear||!dark,modelShadowOffset:Object.freeze([0,8]),modelClamp:1});
}
function seed(shadowFaceOpacity){
 if(!Number.isFinite(shadowFaceOpacity)||shadowFaceOpacity<0||shadowFaceOpacity>1)throw RangeError("Explicit resolved shadow face opacity required");
 const bytes=new Uint8Array(224);new DataView(bytes.buffer).setFloat32(156,shadowFaceOpacity,true);return unpackNativeBindingV1(bytes,"base224");
}
// All consumed semantic lanes constructed; opaque padding deliberately zero.
// The Context and actual source/normalized shadow offset remain explicit.
export function constructResolvedSampledBackgroundV1(inputs,scalars,shadowFaceOpacity){
 if(inputs?.layout!=="base224"||inputs.transformScale!==1||inputs.selectedSurfaceScale!==.25)throw RangeError("Qualified diagonal base224 context required");
 return resolveNativeBackgroundBindingV1(seed(shadowFaceOpacity),inputs,scalars);
}
export function constructHiddenSampledControlBindingV1(context,geometry){
 const p=planHiddenControlMaterialV1(geometry),d=Math.min(...geometry.localSize);
 if(context?.transformScale!==1||context.selectedSurfaceScale!==.25)throw RangeError("Explicit qualified diagonal source context required");
 const {shadowFaceOpacity,...input}=context;
 return resolveNativeMaterialBackgroundBindingV1(seed(shadowFaceOpacity),{...input,layout:"base224",face:p.face,bleed:p.bleed,shadow:p.shadow,bleedDarken:p.bleedDarken,clamp:p.modelClamp,resolvedAuxiliaryBlurWords:[0,0]},{style:geometry.style,scheme:geometry.scheme,profile:"inactive",minDimension:d,maxDimension:d,displayScale:geometry.displayScale});
}

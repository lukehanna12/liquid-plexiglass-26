import {halfDiamond,nativeFixedMipChain} from "./native-diamond.mjs";
import {unormByte} from "./bgra8-sampler.mjs";
import {query,pointReference,createEvaluator,renderTile,WebGPUUnavailableError} from "./gpu-evaluator.mjs";
import {precisionPlan,renderCPU,validateViewport} from "./precision.mjs";
export {precisionPlan,validateViewport,MAX_OUTPUT_PIXELS,MAX_FINAL_SAMPLES} from "./precision.mjs";
export {decodeSRGB,encodeSRGB,standaloneDisplayConversion,encodeFixedOutput,encodeFixedAttachment,createFixedAttachmentEncoder,OUTPUT_FORMATS} from "./output-color.mjs";
import {resolveNativeFilter,resolveNativeAppKitBindingV2,decodeNativeBindingV1,unpackNativeBindingV1,resolveNativeBackgroundBindingV1} from "./native-filter.mjs";
import {binary16Bits,decodeBinary16} from "./binary16.mjs";
import {decodeSRGB,encodeSRGB} from "./output-color.mjs";
export {resolveNativeFilter,resolveNativeAppKitBindingV2};
export {nativeBindingLayoutV1,unpackNativeBindingV1,packNativeBindingV1,nativeBindingProgramV1,decodeNativeBindingV1,resolveNativeBackgroundBindingV1,resolveNativeMaterialBackgroundBindingV1,nativeBindingDisplacementV1,nativeEnvelopeHalfV1} from "./native-filter.mjs";
export {decodeAirNoBleedUniforms} from "./air-uniforms.mjs";
import {AirMipSource,gpuTransport} from "./air-mip-source.mjs";
import {evaluateAirForeground} from "./air-foreground.mjs";
import {nativeFiniteBlend} from "./compositor.mjs";
import {vibrantColorMatrix,keyFillHighlight} from "./native-appearance.mjs";
import {createNativeAppearanceEvaluator} from "./native-appearance-gpu.mjs";
import {createNativeCompositorEvaluator,finiteCaptureMipSource} from "./native-compositor-gpu.mjs";
import {evaluateAirBackground,validateAirBleed} from "./air-optics.mjs";
export {evaluateAirBackground,validateAirBleed};
export {decodeAirBackgroundUniforms} from "./air-uniforms.mjs";
export {evaluateAirForeground,validateAirForeground,decodeAirForegroundUniforms} from "./air-foreground.mjs";
export {AirMipSource};
import {createAirOpticsEvaluator} from "./air-optics-gpu.mjs";
import {controlExecution,controlOpticalField,controlAirRows,controlAirSidecar,controlAirDiscardScale,controlOpticalOutside,controlOpticalGrid,controlOpticalDistance,prepareControlOpticalAxes,controlAirPaintRows,controlAirPaintPlan,controlExactKey,controlAirMemo} from "./control-execution.mjs";
export {createAirOpticsEvaluator};
import {evaluateAirNoBleed,validateAirUniforms} from "./air-optics.mjs";
export {evaluateAirNoBleed,validateAirUniforms};
export {airCoverage,sampledSdfCoverageWordV1,explicitSdfFieldWordV1,explicitSdfGradientWordV1,continuousAirLOD} from "./air-optics.mjs";
export {createHalfSamplerEvaluator} from "./half-sampler-gpu.mjs";
export {nativePublicBlitHalfDownsample,nativeHalfBlendBits,nativeHalfTrilinearBits,nativeHalfMipWeights,nativeHalfAxis,NativeHalfTexture,NativeHalfMipTexture} from "./half-sampler.mjs";
export {nativeHalfDownsample} from "./native-diamond.mjs";
export {nativeCaptureScale,nativeCaptureDescriptor,nativeCaptureGridRect,nativeCaptureSurfaceDescriptor,nativeBlurCaller,nativeMipCaptureBounds,nativeMipSurfaceFlags,nativeReadbackTransformScale,nativeResolvedBlur} from "./public-scalars.mjs";
import {nativeContainerTintMatrix,nativeContainerTintCurve,nativeContainerTintWeight,projectContainerTint,nativeInactiveTintHalf,nativeInactiveTintPlan,nativeInactiveTintBytes,nativeInactiveUniformTintGeometry,validateInactiveUniformTintSource} from "./native-tint.mjs";
export {nativeInactiveTintPlan,nativeInactiveTintHalf,nativeInactiveTintBytes,nativeStaticTintGraph,nativeContainerTintMatrix,nativeContainerTintCurve,nativeContainerTintWeight} from "./native-tint.mjs";
export {fixedMipScenes,fixedMipField} from "./native-mip-scenes.mjs";
export {parsePath,parseIconSVG} from "./svg-ingestion.mjs";
export {prepareStrokeUnion,strokeImplicit,strokeDistance} from "./stroke-union.mjs";
import {ContinuousScene} from "./sampling.mjs";
import {resolveGlassSurface,projectFiniteNativeClearGlass,glassSpring} from "./dashboard-glass-model.js";
import {resolveRegularMaterial,resolveClearFace,decodeFaceHalfRows} from "./dashboard-glass-material.js";
import {nativePublicBlurRadius,observedBlurWord,airTextureMipLOD,publicFilterScalars,nativeMipSelection,nativeBlurContext,nativeBlurAlpha,nativeComplexRefraction,nativeResolvedBlur} from "./public-scalars.mjs";
import {mode4Field,mode5Field,decodeNativeSdfPrefix,nativeSdfAirPoint,half} from "./native-field.mjs";
import {roundedBoxField} from "./reference.mjs";
import {prepareVectorPath,contourField} from "./vector-field.mjs";
export {airLPHFace,airLPHComposite,airLPHBackground,AIR_LPH_EPSILON} from "./air-material.mjs";
export {ContinuousScene,createEvaluator,renderTile,WebGPUUnavailableError,prepareVectorPath,contourField,nativePublicBlurRadius,observedBlurWord,airTextureMipLOD,publicFilterScalars,nativeMipSelection,nativeBlurContext,nativeBlurAlpha,nativeComplexRefraction};
import {nativeAffineMatrix} from "./native-affine.mjs";
export {nativeAffineMatrix};
// Target-observed QuartzCore affine YCC constructor. The caller supplies the
// resolved scalar parameters and premultiplied fill, not an automatic recipe.
const faceF32=Math.fround;
const faceBits=new DataView(new ArrayBuffer(4));
function faceWord(x){faceBits.setFloat32(0,x,true);return faceBits.getUint32(0,true);}
function faceHalfWord(x){
 const bits=faceWord(x),sign=(bits>>>16)&0x8000,e=((bits>>>23)&255)-127,m=bits&0x7fffff;
 if(e>15)return sign|0x7c00;
 if(e< -25)return sign;
 const shift=e< -14?-e-1:13,n=e< -14?m+0x800000:m,step=2**shift;
 let k=Math.floor(n/step);const rest=n-k*step;
 if(rest>step/2||(rest===step/2&&(k&1)))k++;
 return sign|((e< -14?0:(e+15)<<10)+k);
}
export function nativeFaceMatrix({white,black,saturation,premultipliedFill}){
 if(![white,black,saturation].every(Number.isFinite)||white<0||white>1||black<0||black>1||saturation<0||saturation>2||
 !Array.isArray(premultipliedFill)||premultipliedFill.length!==4||!premultipliedFill.every(x=>Number.isFinite(x)&&x>=0&&x<=1)||
 premultipliedFill.slice(0,3).some(x=>x>premultipliedFill[3]))throw RangeError("Finite unit endpoints and premultiplied fill; saturation in [0,2] required");
 [white,black,saturation]=[white,black,saturation].map(faceF32);
 const fill=premultipliedFill.map(faceF32),scale=faceF32(1-fill[3]);
 const matrix=nativeAffineMatrix(white,black,saturation).map(x=>faceF32(x*scale));
 for(let i=0;i<3;i++)matrix[5*i+4]=faceF32(matrix[5*i+4]+fill[i]);
 matrix[18]=faceF32(matrix[18]+fill[3]);
 const hex=[];
 for(let i=0;i<3;i++)for(const j of [0,1,2,4]){
  const w=faceHalfWord(matrix[5*i+j]);hex.push((w&255).toString(16).padStart(2,"0"),(w>>>8).toString(16).padStart(2,"0"));
 }
 return Object.freeze({matrix:Object.freeze(matrix),nativeFaceBinding:hex.join(""),scope:"Native CPU constructor transcription; explicit resolved input, finite target evidence, no automatic selection claim"});
}

// Bounded settled 320x64 static untinted Regular capsule selector.
// Explicit lattice brightness, not automatic native backdrop reduction.
export function nativeRegularCapsuleLatticeBinding(level,scheme){
 if(!Number.isInteger(level)||level<0||level>32||!["dark","light"].includes(scheme))throw RangeError("Expected integer luminance level 0..32 and explicit appearance");
 const q=level/32,light=level>=(scheme==="dark"?29:7);
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const black=clamp(faceF32(q-faceF32(light?.2:.1)),faceF32(.1),faceF32(.8));
 const white=clamp(faceF32(q+faceF32(light?.4:.5)),faceF32(.5),faceF32(light?.97:.9));
 const alpha=faceF32(clamp(light?.75-.5*q:.25+q*5/14,.25,light?.6:.5));
 return nativeFaceMatrix({white,black,saturation:1,premultipliedFill:[light?alpha:0,light?alpha:0,light?alpha:0,alpha]}).nativeFaceBinding;
}

// Native notification quantizer: f32 multiply by 64, FRINTA, multiply by 1/64.
// Explicit resolved unit luminance, not a source-pixel or backdrop reducer.
export function nativeLumaNotification(value){
 if(typeof value!=="number"||!Number.isFinite(value)||value<0||value>1)throw RangeError("Expected resolved unit luminance");
 return faceF32(Math.round(faceF32(faceF32(value)*64))/64);
}
// Bounded settled Regular capsule handoff from a supplied native 1/64 notification.
// The 1/32 material mapping is independently observed, not an unrestricted producer law.
export function nativeRegularCapsuleNotificationBinding(notification,scheme){
 if(!Number.isFinite(notification)||notification<0||notification>1||!Number.isInteger(notification*64))throw RangeError("Expected resolved native 1/64 luminance notification");
 return nativeRegularCapsuleLatticeBinding(Math.round(notification*32),scheme);
}

// Measured realized capsule boundary, not a native layout snapping or luma reduction law.
// The 32..65 point geometry extension uses 25 retained controls and the resolved notification.
export function nativeRegularCapsuleResolvedBinding(size,notification,scheme){
 if(!Array.isArray(size)||size.length!==2||!size.every(x=>Number.isFinite(x)&&x>=32&&x<=320)||!["light","dark"].includes(scheme))throw RangeError("Unqualified realized capsule geometry");
 const d=Math.min(...size);
 if(d>65||d>64&&d<64.5)throw RangeError("Unqualified realized capsule boundary");
 const adaptive=nativeRegularCapsuleNotificationBinding(notification,scheme);
 if(d<=64)return adaptive;
 return nativeStaticRegularFaceBinding(scheme);
}
function nativeStaticRegularFaceBinding(scheme){
 const light=scheme==="light",a=Math.fround(.35),rgb=light?a:0;
 return nativeFaceMatrix({white:light?.95:.6,black:light?.5:.2,saturation:1,premultipliedFill:[rgb,rgb,rgb,a]}).nativeFaceBinding;
}
// Directly render the strongest bounded material profile without the authored rim.
export function nativeRegularCapsuleEffect(options,notification){
 if(!options||options.glass?.style!=="regular"||options.glass.isInteractive||options.glass.hasTint||!Array.isArray(options.rect)||options.rect.length!==4)throw RangeError("Static untinted Regular capsule required");
 return glassEffect({...options,shape:"capsule",projection:"air-background",nativeFaceBinding:nativeRegularCapsuleResolvedBinding(options.rect.slice(2),notification,options.glass.scheme)});
}

// Exact finite native uniform-grayscale source domain. ContinuousScene uses
// linear RGB, as in the canvas output transfer. Accept only exact decoded
// lattice values or their f32 storage projection; never round an unobserved input.
// Observed source-state selectors only; the optical field is never sampled or cached.
const observedOffgridLevels={
 light:[
  [0.00390625,0],
  [0.0078125,1],
  [0.01171875,1],
  [0.015625,1],
  [0.046875,2],
  [0.06640625,2],
  [0.0703125,3],
  [0.07421875,3],
  [0.1,3],
  [0.109375,4],
  [0.171875,6],
  [0.19140625,6],
  [0.1953125,7],
  [0.19921875,7],
  [0.2,7],
  [0.203125,7],
  [0.234375,8],
  [0.265625,9],
  [0.3,10],
  [0.31640625,10],
  [0.3203125,10],
  [0.32421875,11],
  [0.359375,12],
  [0.4,13],
  [0.47265625,15],
  [0.4765625,16],
  [0.48046875,16],
  [0.484375,16],
  [0.515625,17],
  [0.6,19],
  [0.640625,21],
  [0.69140625,22],
  [0.6953125,23],
  [0.69921875,23],
  [0.734375,24],
  [0.8,26],
  [0.859375,28],
  [0.87890625,28],
  [0.8828125,28],
  [0.88671875,29],
  [0.890625,29],
  [0.9,29],
  [0.921875,30],
  [0.94140625,30],
  [0.9453125,31],
  [0.94921875,31],
  [0.95,31],
  [0.97265625,31],
  [0.9765625,32],
  [0.98046875,32],
  [0.984375,32]
 ],
 dark:[
  [0.015625,1],
  [0.046875,2],
  [0.1,3],
  [0.109375,4],
  [0.171875,6],
  [0.2,7],
  [0.203125,7],
  [0.234375,8],
  [0.265625,9],
  [0.3,10],
  [0.359375,12],
  [0.4,13],
  [0.484375,16],
  [0.515625,17],
  [0.6,19],
  [0.640625,21],
  [0.734375,24],
  [0.8,26],
  [0.859375,28],
  [0.890625,29],
  [0.9,29],
  [0.90625,29],
  [0.921875,30],
  [0.95,31],
  [0.984375,32]
 ]
};
function decodedGrayMatches(v,d){
 if(v===d||v===Math.fround(d))return true;
 const bits=new DataView(new ArrayBuffer(8));
 bits.setFloat64(0,v);const a=bits.getBigUint64(0);bits.setFloat64(0,d);const b=bits.getBigUint64(0);
 return (a>b?a-b:b-a)<=2n;
}
function observedOffgridLevel(v,scheme){
 if(v===null)return null;
 const rows=observedOffgridLevels[scheme];
 let lo=0,hi=rows.length;
 while(lo<hi){
  const mid=(lo+hi)>>1,[encoded,k]=rows[mid],decoded=decodeSRGB(encoded);
  if(decodedGrayMatches(v,decoded))return k;
  if(v<decoded)hi=mid;else lo=mid+1;
 }
 return null;
}
function uniformLatticeLevel(scene){
 const v=scene.uniformGray;
 if(v===null)return null;
 const k=Math.round(32*encodeSRGB(v)),d=decodeSRGB(k/32);
 return decodedGrayMatches(v,d)?k:null;
}
// Fresh-process 25F80/M2 settled colored sources; both schemes agree on
// these observed lattice indices. Never infer a general luma reducer.
const observedColoredLevels=Object.freeze([
 [[1,0,0],11],[[0,1,0],27],[[0,0,1],2],[[1,1,0],31],
 [[0,1,1],28],[[1,0,1],13],[[.25,.5,.75],15],[[.75,.25,.5],13]
].map(([rgb,k])=>Object.freeze([Object.freeze(rgb.map(decodeSRGB)),k,Object.freeze(rgb.map(x=>Math.round(x*255)))])));
function observedColoredState(scene){
 const rgb=scene.uniformRGB;
 if(!rgb||rgb[0]===rgb[1]&&rgb[1]===rgb[2])return null;
 return observedColoredLevels.find(([linear])=>linear.every((d,i)=>decodedGrayMatches(rgb[i],d)))??null;
}
// Two direct native SwiftUI/CARenderer source captures across every
// already qualified grayscale stimulus. Encoded source byte operands,
// not an inferred arbitrary-color quantizer or sampled optical field.
const observedGraySourceCodes=Object.freeze([
 [0.0,0],[0.00390625,1],[0.0078125,2],[0.01171875,3],[0.015625,4],[0.03125,8],[0.046875,12],
 [0.0625,16],[0.06640625,17],[0.0703125,18],[0.07421875,19],[0.09375,24],[0.1,25],[0.109375,28],
 [0.125,32],[0.15625,40],[0.171875,44],[0.1875,48],[0.19140625,49],[0.1953125,50],[0.19921875,51],
 [0.2,51],[0.203125,52],[0.21875,56],[0.234375,60],[0.25,64],[0.265625,68],[0.28125,72],
 [0.3,77],[0.3125,80],[0.31640625,81],[0.3203125,82],[0.32421875,83],[0.34375,88],[0.359375,92],
 [0.375,96],[0.4,102],[0.40625,104],[0.4375,112],[0.46875,120],[0.47265625,121],[0.4765625,122],
 [0.48046875,123],[0.484375,124],[0.5,128],[0.515625,131],[0.53125,135],[0.5625,143],[0.59375,151],
 [0.6,153],[0.625,159],[0.640625,163],[0.65625,167],[0.6875,175],[0.69140625,176],[0.6953125,177],
 [0.69921875,178],[0.71875,183],[0.734375,187],[0.75,191],[0.78125,199],[0.8,204],[0.8125,207],
 [0.84375,215],[0.859375,219],[0.875,223],[0.87890625,224],[0.8828125,225],[0.88671875,226],[0.890625,227],
 [0.9,229],[0.90625,231],[0.921875,235],[0.9375,239],[0.94140625,240],[0.9453125,241],[0.94921875,242],
 [0.95,242],[0.96875,247],[0.97265625,248],[0.9765625,249],[0.98046875,250],[0.984375,251],[1.0,255]
].map(([v,c])=>Object.freeze([decodeSRGB(v),c])));
function observedGraySourceCode(v){
 if(v===null)return null;
 let lo=0,hi=observedGraySourceCodes.length;
 while(lo<hi){
  const mid=(lo+hi)>>1,[linear,code]=observedGraySourceCodes[mid];
  if(decodedGrayMatches(v,linear))return code;
  if(v<linear)hi=mid;else lo=mid+1;
 }
 return null;
}
function observedCapsuleGeometry(w,h,k,scheme){
 if(w===320&&h===64)return true; // complete 33-level lattice, both appearances
 if(k!==(scheme==="light"?12:20))return false;
 return (w===128&&(h===64||h===32&&scheme==="light"))||(w===32&&h===128)||(w===320&&(h===64.5||scheme==="light"&&(h===63.5||h===65)))||(h===320&&(w===64||w===64.5||w===65&&scheme==="light"))||(w===h&&(w===48||w===64&&scheme==="light"));
}
// Exact decoded byte operands, not nearest-color selection. Both Float64
// and the exact Float32 transport of each observed byte are admissible.
function nativeByteRGB(rgb){
 if(!rgb)return null;
 const codes=rgb.map(v=>Math.round(255*encodeSRGB(v)));
 return codes.every((c,i)=>c>=0&&c<=255&&decodedGrayMatches(rgb[i],decodeSRGB(c/255)))?codes:null;
}
function observedClearGeometry(surface){
 const [,,w,h]=surface.rect;
 // Exact realized controls from the original half-face and geometry-frontier studies.
 if(surface.shape==="capsule")return w===220&&[32,64,95,128].includes(h)||w===48&&[20,160].includes(h)||w===80&&h===48||w===32&&h===32||
  w===49&&h===20||w===320&&[64,95].includes(h)||w===h&&[24,64].includes(w)||[160,240].includes(w)&&h===48||(w===100&&h===36)||(w===180&&h===60)||(w===300&&h===80)||(w===128&&h===84);
 if(surface.shape==="rectangle")return w===120&&h===64||w===64&&h===32||w===180&&h===60;
 if(surface.shape==="circle")return w===h&&[48,64,80].includes(w);
 return surface.shape==="rounded-rectangle"&&(w===120&&h===64||w===240&&h===48||w===64&&h===32||w===180&&h===60)&&surface.radii.every(v=>v===12);
}
function observedStaticRegularGeometry(surface){
 const [,,w,h]=surface.rect;
 if(surface.shape==="capsule")return w===128&&[84,128].includes(h)||[220,320].includes(w)&&h===95||w===180&&h===80||w===240&&h===120||w===80&&h===180;
 if(surface.shape==="circle")return w===h&&[80,96].includes(w);
 if(surface.shape==="rectangle")return w===120&&h===96||w===180&&h===80;
 return surface.shape==="rounded-rectangle"&&(w===240&&h===96||w===180&&h===80)&&surface.radii.every(v=>v===12);
}
const uniformHalf=v=>decodeBinary16(binary16Bits(v));
function uniformFaceChannel(row,c,hc){
 // Native half sample conversion, ordered half FMA accumulation, then
 // separately rounded half bias addition. Finite oversized explicit
 // bindings retain the old arithmetic if half accumulation overflows.
 let a=0;
 for(let i=0;i<3;i++)a=uniformHalf(a+row[i]*hc[i]);
 a=uniformHalf(a+row[3]);
 return Number.isFinite(a)?a:row[0]*c[0]+row[1]*c[1]+row[2]*c[2]+row[3];
}
// Explicit owned inactive uniform source-to-face-to-tint handoff.
// One effective uniform half diamond accounts for the observed pre-face
// word changes, including cancellation. BGRA8 stores preserve byte operands.
function inactiveUniformFace(options,byte){
 nativeInactiveTintPlan(options);
 validateInactiveUniformTintSource(options,options.source,byte);
 const c=Array.from(options.source).slice(0,3).map(w=>byte?uniformHalf(w/255):(()=>{const x=decodeBinary16(w),eps=decodeBinary16(0x068e);if(options.style==="regular"&&x<eps)return 0;const y=halfDiamond(()=>x);return options.style==="clear"&&y<eps?0:y;})());
 const resolved=options.resolvedFace;
 if(resolved!==undefined&&(byte||options.shape!==undefined&&options.shape!=="capsule"||options.size[0]!==128||options.size[1]!==84))throw RangeError("Resolved animated face requires qualified 128x84 half capsule");
 const rows=resolved!==undefined?decodeFaceHalfRows(nativeFaceMatrix(resolved).nativeFaceBinding):
  options.style==="regular"?decodeFaceHalfRows(nativeStaticRegularFaceBinding(options.scheme)):resolveClearFace(options.scheme);
 return [0,1,2].map(i=>Math.max(-.75,Math.min(1,uniformFaceChannel(rows.slice(i*4,i*4+4),c,c))));
}
export function nativeInactiveUniformTintHalf(options){
 const face=inactiveUniformFace(options,false);
 return nativeInactiveTintHalf({...options,background:[...face.map(binary16Bits),0x3c00]});
}
export function nativeInactiveUniformTintBytes(options){
 const face=inactiveUniformFace(options,true);
 return nativeInactiveTintBytes({...options,background:[...face.map(unormByte),255]});
}
// Exact offscreen zero-alpha optical identity at 128x84. Retain the
// explicitly present tint descriptor; only the selected optical layer is inert.
function observedTransparentTint(surface){
 return surface.glass.hasTint&&surface.glass.rgba[3]===0&&!surface.glass.isInteractive&&
  surface.shape==="capsule"&&surface.rect[2]===128&&surface.rect[3]===84&&
  !surface.path&&!surface.blurContext&&surface.union===null;
}
const sceneMaterials=new WeakMap();
const inactiveInteriorBindings=new WeakMap();
function resolveInactiveInterior(surface,scene){
 // No state inference: the public host explicitly establishes inactivity.
 if(surface.windowActive!==false||!surface.glass.hasTint||surface.glass.rgba[3]<=0||
    surface.glass.isInteractive||surface.path||surface.blurContext||surface.union!==null||
    surface.projection!=="presentation"||surface.nativeFaceBinding!==undefined||
    !nativeInactiveUniformTintGeometry(surface.glass.style,surface.shape,surface.rect.slice(2),surface.radii))return null;
 const codes=nativeByteRGB(scene.uniformRGB);
 if(codes===null)return null;
 // Public Glass tint metadata is retained. In the observed inactive graph
 // only alpha enters the neutral matrix; RGB conversion remains explicit.
 const color={linearRGBA:surface.glass.rgba.map(Math.fround),headroom:null};
 const options={style:surface.glass.style,scheme:surface.glass.scheme,active:false,
  size:surface.rect.slice(2),shape:surface.shape,radii:surface.radii,color,source:[...codes,255]};
 const rgb=nativeInactiveUniformTintBytes(options).slice(0,3).map(v=>decodeSRGB(v/255));
 return Object.freeze({rgb:Object.freeze(rgb),radius:surface.geometry.radius,codes:Object.freeze(codes)});
}

// Default single-effect route selects the strongest applicable retained face.
// Host-confirmed inactive positive tint uses the qualified uniform-byte interior.
// Explicit bindings, unknown activity/sources, interaction and merged groups
// retain their existing routes. No general native luma producer.
export function resolveSceneMaterial(surface,scene){
 if(!(scene instanceof ContinuousScene)||!(surface?.glass instanceof Glass))throw TypeError("Glass surface and fixed source required");
 const bound=inactiveInteriorBindings.get(surface);
 if(bound){
  const codes=nativeByteRGB(scene.uniformRGB);
  if(codes===null||!codes.every((v,i)=>v===bound.codes[i])){
   // Re-resolve from descriptor on source mutation; never retain stale colors.
   surface=glassEffect({...surface});
  }else{return surface;}
 }
 if(surface.nativeUniformSRGB!==undefined){
  const rgb=scene.uniformRGB;
  if(!rgb||!rgb.every((v,i)=>Math.abs(255*encodeSRGB(v)-surface.nativeUniformSRGB[i])<=.50001))throw RangeError("Resolved native uniform source does not match scene");
  return surface;
 }
 let cache=sceneMaterials.get(scene);if(!cache){cache=new WeakMap();sceneMaterials.set(scene,cache);}
 if(cache.has(surface))return cache.get(surface);
 const interior=resolveInactiveInterior(surface,scene);
 if(interior){
  const result=glassEffect({...surface});
  inactiveInteriorBindings.set(result,interior);cache.set(surface,result);return result;
 }
 if(surface.nativeFaceBinding!==undefined||surface.projection!=="presentation"||surface.glass.style==="identity"||surface.glass.hasTint&&!observedTransparentTint(surface)||surface.glass.isInteractive||(surface.glass.style==="regular"&&surface.shape!=="capsule"&&!observedStaticRegularGeometry(surface))||surface.path||surface.blurContext||surface.union!==null)return surface;
 const [, ,w,h]=surface.rect;
 const colored=observedColoredState(scene);
 let result=surface;
 if(surface.glass.style==="clear"){
  // Static Clear matrix remains invariant over the observed shapes/sizes
  // and full byte-channel sweeps; no inferred adaptive brightness reducer.
  if(observedClearGeometry(surface)){
   const gray=observedGraySourceCode(scene.uniformGray);
   const codes=observedTransparentTint(surface)?nativeByteRGB(scene.uniformRGB):nativeByteRGB(scene.uniformRGB)??(gray===null?null:[gray,gray,gray])??colored?.[2];
   if(codes)result=glassEffect({...surface,projection:"air-background",nativeUniformSRGB:codes});
  }
 }else if(observedStaticRegularGeometry(surface)){
  // Fixed native scheme matrix verified across twelve new owned Regular grids.
  const gray=observedGraySourceCode(scene.uniformGray);
  const codes=observedTransparentTint(surface)?nativeByteRGB(scene.uniformRGB):nativeByteRGB(scene.uniformRGB)??(gray===null?null:[gray,gray,gray])??colored?.[2];
  if(codes)result=glassEffect({...surface,projection:"air-background",nativeFaceBinding:nativeStaticRegularFaceBinding(surface.glass.scheme),nativeUniformSRGB:codes});
 }else if(w===320&&h===64&&colored){
  result=glassEffect({...nativeRegularCapsuleEffect(surface,colored[1]/32),nativeUniformSRGB:colored[2]});
 }else{
  const k=uniformLatticeLevel(scene)??(w===320&&h===64?observedOffgridLevel(scene.uniformGray,surface.glass.scheme):null);
  if(k!==null&&observedCapsuleGeometry(w,h,k,surface.glass.scheme)){
   const code=observedGraySourceCode(scene.uniformGray);
   result=code===null?nativeRegularCapsuleEffect(surface,k/32):glassEffect({...nativeRegularCapsuleEffect(surface,k/32),nativeUniformSRGB:[code,code,code]});
  }
 }
 cache.set(surface,result);return result;
}

export const TARGET="macOS 26.5.1 / 25F80 / M2 / G14G";
export const SCOPE="finite native geometry and blur evidence; browser optical projection; not native pixel equivalence";
const finite=(a)=>Array.isArray(a)&&a.every(Number.isFinite);
const unit=x=>Number.isFinite(x)&&x>=0&&x<=1;
const key=v=>typeof v==="string"&&v.length>0||typeof v==="number"&&Number.isFinite(v)||typeof v==="bigint"||typeof v==="boolean"||typeof v==="symbol";
const optionalKey=v=>v===null||key(v);
const materials=new WeakMap();
const rawFrameBinding=Symbol("resolved native frame binding");
// Only exact binary16 EDR transport belongs to the LPH ABI. Preserve the
// original continuous host path for nonrepresentable resolved EDR values.
function frameBinding(bytes,layout,edr,bleedPositive){
 const edrWord=binary16Bits(edr);
 return decodeBinary16(edrWord)===edr?{bytes,route:{layout,edrWord,bleedPositive}}:null;
}
const freezeData=value=>{
 if(value&&typeof value==="object"&&!Object.isFrozen(value)&&!ArrayBuffer.isView(value)){
  for(const child of Object.values(value))freezeData(child);
  Object.freeze(value);
 }
 return value;
};
const sameMaterial=(a,b)=>a.glass.style===b.glass.style&&a.glass.scheme===b.glass.scheme&&
 a.glass.isInteractive===b.glass.isInteractive&&a.glass.hasTint===b.glass.hasTint&&a.glass.rgba.every((v,i)=>v===b.glass.rgba[i])&&
 a.nativeFaceBinding===b.nativeFaceBinding&&a.windowActive===b.windowActive&&a.projection===b.projection&&String(a.nativeUniformSRGB)===String(b.nativeUniformSRGB)&&["helperWidth","helperHeight","otherRadius","transformScale","globalMipGate","preMipmapScale","surfaceFlags"].every(k=>a.blurContext?.[k]===b.blurContext?.[k])&&
 (a.blurContext?.readbackAffine??[]).length===(b.blurContext?.readbackAffine??[]).length&&(a.blurContext?.readbackAffine??[]).every((v,i)=>v===b.blurContext?.readbackAffine?.[i]);
export class Glass {
 constructor({style="regular",tint=null,interactive=false,scheme="dark"}={}){
  if(!["regular","clear","identity"].includes(style)||tint!==null&&(!finite(tint)||tint.length!==4||!tint.every(unit))||typeof interactive!=="boolean"||!["dark","light"].includes(scheme))throw RangeError("Invalid glass state");
  this.style=style;this.hasTint=tint!==null;this.rgba=Object.freeze(tint===null?[0,0,0,0]:tint.slice());this.isInteractive=interactive;this.scheme=scheme;Object.freeze(this);
 }
 static get regular(){return new Glass();}
 static get clear(){return new Glass({style:"clear"});}
 static get identity(){return new Glass({style:"identity"});}
 tint(rgba){if(rgba===null)return this;return new Glass({style:this.style,tint:rgba,interactive:this.isInteractive,scheme:this.scheme});}
 equals(other){return other instanceof Glass&&this.style===other.style&&this.scheme===other.scheme&&this.isInteractive===other.isInteractive&&this.hasTint===other.hasTint&&this.rgba.every((v,i)=>v===other.rgba[i]);}
 interactive(enabled=true){return new Glass({style:this.style,tint:this.hasTint?this.rgba:null,interactive:enabled,scheme:this.scheme});}
 appearance(scheme){return new Glass({style:this.style,tint:this.hasTint?this.rgba:null,interactive:this.isInteractive,scheme});}
}
export function glassEffect({id=null,rect,glass=Glass.regular,shape="rounded-rectangle",radii=[12,12,12,12],path=null,union=null,namespace="default",unionNamespace=null,blurContext=null,projection="presentation",nativeFaceBinding=null,nativeUniformSRGB=null,windowActive=null}){
 if(!optionalKey(id)||!finite(rect)||rect.length!==4||rect[2]<=0||rect[3]<=0||!(glass instanceof Glass)||!key(namespace)||!optionalKey(union)||!optionalKey(unionNamespace))throw RangeError("Invalid surface");
 // SwiftUI Circle is centered in its rectangular layout proposal.
 if(shape==="circle"){const [x,y,w,h]=rect,d=Math.min(w,h);rect=[x+(w-d)/2,y+(h-d)/2,d,d];}
 if((shape==="path"&&!path)||(path&&(!path.curves||!Object.isFrozen(path)||shape!=="path")))throw RangeError("Use a prepared vector path with shape=path");
 const geometry=resolveGlassSurface({width:rect[2],height:rect[3],shape:shape==="path"?"rectangle":shape,radii,material:glass.style==="regular"?"regular":"clear"});
 if(windowActive!==null&&typeof windowActive!=="boolean")throw RangeError("Explicit window activity must be boolean or null");
 if(!["presentation","air-background"].includes(projection))throw RangeError("Unknown material projection");
 const transparent=nativeUniformSRGB!==null&&observedTransparentTint({glass,shape,rect,path,blurContext,union});
 if(projection==="air-background"&&(glass.isInteractive||glass.hasTint&&!transparent))throw RangeError("AIR background route is static, untinted; foreground and dynamic producers remain unqualified");
 // Explicit host-supplied half rows, not a recovered automatic adaptive producer.
 if(nativeUniformSRGB!==null&&(!Array.isArray(nativeUniformSRGB)||nativeUniformSRGB.length!==3||!nativeUniformSRGB.every(v=>Number.isInteger(v)&&v>=0&&v<=255)||projection!=="air-background"||glass.style==="identity"))throw RangeError("Resolved native sRGB source codes require static AIR background");
 if(nativeFaceBinding!==null){
  if(glass.style!=="regular"||glass.isInteractive||glass.hasTint&&!transparent)throw RangeError("Native face binding requires static untinted Regular");
  decodeFaceHalfRows(nativeFaceBinding);
 }
 let context=null;
 if(blurContext!==null){
  if("readbackAffine" in blurContext){
   if(["helperWidth","helperHeight","otherRadius","transformScale","globalMipGate"].some(k=>k in blurContext))throw RangeError("Ambiguous blur context");
   nativeResolvedBlur(0,blurContext);
   context=Object.freeze({readbackAffine:Object.freeze(blurContext.readbackAffine.slice()),preMipmapScale:blurContext.preMipmapScale,surfaceFlags:blurContext.surfaceFlags});
  }else{
   if("preMipmapScale" in blurContext||"surfaceFlags" in blurContext)throw RangeError("Resolved blur context requires read-back affine");
   context=Object.freeze({helperWidth:blurContext.helperWidth,helperHeight:blurContext.helperHeight,otherRadius:blurContext.otherRadius,transformScale:blurContext.transformScale??1,globalMipGate:blurContext.globalMipGate??0});
   if(glass.style!=="identity")nativeBlurContext(glass.style,rect[2],rect[3],context);
  }
 }
 return Object.freeze({id,rect:Object.freeze(rect.slice()),glass,shape,radii:Object.freeze(radii.slice()),geometry,path,union,namespace,unionNamespace,blurContext:context,projection,...(windowActive===null?{}:{windowActive}),...(nativeFaceBinding===null?{}:{nativeFaceBinding}),...(nativeUniformSRGB===null?{}:{nativeUniformSRGB:Object.freeze(nativeUniformSRGB.slice())})});
}
// Explicit native-default shape counterpart; keep the existing browser constructor stable.
export function defaultGlassEffect(options){return glassEffect({...options,shape:options?.shape??"capsule"});}
export const DefaultGlassEffectShape=Object.freeze({
 role:"fill",layoutDirectionBehavior:"fixed",
 sizeThatFits(proposal=[null,null]){
  if(!Array.isArray(proposal)||proposal.length!==2||!proposal.every(v=>v===null||Number.isFinite(v)&&v>=0))throw RangeError("Invalid layout proposal");
  return Object.freeze(proposal.map(v=>v??10));
 },
 path(rect){return defaultGlassEffect({rect,glass:Glass.identity});}
});
export const GlassEffectTransition=Object.freeze({matchedGeometry:"matchedGeometry",materialize:"materialize",identity:"identity"});
// AppKit-shaped host descriptors. Content is deliberately opaque to the renderer.
export function glassEffectView({rect,style="regular",cornerRadius=8,tintColor=null,contentView=null,id=null,namespace="default",effectIsInteractive=false}){
 if(!["regular","clear"].includes(style)||!Number.isFinite(cornerRadius)||cornerRadius<0)throw RangeError("Invalid AppKit glass view");
 const glass=new Glass({style,tint:tintColor,interactive:effectIsInteractive});
 return Object.freeze({contentView,style,cornerRadius,tintColor:glass.hasTint?glass.rgba:null,effectIsInteractive,surface:glassEffect({id,namespace,rect,glass,radii:Array(4).fill(cornerRadius)})});
}
export function material(surface){
 if(materials.has(surface))return materials.get(surface);
 const {glass,rect}=surface;const [, ,w,h]=rect;
 if(glass.style==="identity")return null;
 const m=glass.style==="regular"?resolveRegularMaterial({width:w,height:h,scheme:glass.scheme}):projectFiniteNativeClearGlass(w,h);
 const selected=surface.blurContext?("readbackAffine" in surface.blurContext?nativeResolvedBlur(nativePublicBlurRadius(glass.style,w,h),surface.blurContext):nativeBlurContext(glass.style,w,h,surface.blurContext)):null;
 const filter=publicFilterScalars(glass.style,w,h,selected??{});
 // Continuous footprint extension of the retained diamond weights. The
 // selected Surface operand, unlike initial backdrop scale, is .25 on the
 // finite public offscreen route. The general producer remains open.
 const pitch=Math.max(.125,2**airTextureMipLOD(filter.blurWord,1)/4);
 const rows=surface.nativeFaceBinding===undefined?m.faceRows??resolveClearFace(glass.scheme):decodeFaceHalfRows(surface.nativeFaceBinding);
 // The measured opaque uniform BGRA8 source is encoded sRGB. Evaluate the
 // preserved native matrix on those code operands and transport the result
 // back to the renderer's linear working space. Constant affine rows are
 // exact for this uniform-source domain and do not depend on raster size.
 let renderRows=rows;
 if(surface.nativeUniformSRGB!==undefined){
  const c=surface.nativeUniformSRGB.map(v=>v/255),hc=c.map(uniformHalf);
  renderRows=[0,1,2].flatMap(i=>{
   const encoded=Math.max(0,Math.min(1,uniformFaceChannel(rows.slice(4*i,4*i+4),c,hc)));
   return [0,0,0,decodeSRGB(encoded)];
  });
 }
 const resolved=freezeData({amount:filter.innerAmount,depth:filter.innerHeight,regular:glass.style==="regular",useFaceMatrix:true,airBackground:surface.projection==="air-background",rows,renderRows,face:glass.style==="clear"?[0,1]:[m.faceBlack,m.faceWhite],film:1,pitch,filter,
  faceScope:surface.nativeFaceBinding!==undefined?"Explicit host-resolved native half rows; selection and material dynamics are host responsibility":m.faceScope??"measured Clear half4 rows at 220x95; constant scheme-specific extension outside observed size",
  scope:SCOPE});
 if(Object.isFrozen(surface))materials.set(surface,resolved);
 return resolved;
}
export function field(surface,x,y,{tolerance=surface.path?.tolerance}={}){
 const [left,top,w,h]=surface.rect,px=x-left-w/2,py=y-top-h/2,g=surface.geometry;
 if(surface.path){const q=contourField(surface.path.contours,[px,py],{fillRule:surface.path.fillRule,tolerance:Math.min(surface.path.tolerance,tolerance)});if(q.distance===null||!q.converged)throw Error("Unresolved vector boundary");return q;}
 if(g.renderMode===6||g.radius===0&&g.nativeMode===4)return roundedBoxField(px,py,w,h,g.radius);
 return g.nativeMode===4?mode4Field(px,py,w,h,g.radius):mode5Field(px,py,w,h,g.cornerLanes);
}
export function makeQuery(surface,x,y,{pointer=[0,0,0,0],hover=0,press=0}={}){
 const m=material(surface);if(!m)throw RangeError("Identity has no optical query");
 if(!finite(pointer)||pointer.length!==4||!unit(hover)||!unit(press))throw RangeError("Invalid interaction");
 const [left,top,w,h]=surface.rect,g=surface.geometry,px=x-left-w/2,py=y-top-h/2;
 const inactiveInterior=inactiveInteriorBindings.get(surface);
 return query({x:px,y:py,w,h,r:g.radius,mode:surface.path?7:g.renderMode===6||g.radius===0&&g.nativeMode===4?6:g.nativeMode,radii:g.cornerLanes,amount:m.amount,depth:m.depth,sceneX:x,sceneY:y,blur:[m.pitch,m.pitch],diamondStep:[m.pitch,m.pitch],regular:m.useFaceMatrix,airBackground:m.airBackground,inactiveInterior,face:m.face,tint:surface.glass.rgba,film:m.film,rows:m.renderRows,pointer:[pointer[0]-left-w/2,pointer[1]-top-h/2,pointer[2],pointer[3]],hover:surface.glass.isInteractive?hover:0,press:surface.glass.isInteractive?press:0});
}
export function sample(surface,scene,x,y,state){
 if(!(scene instanceof ContinuousScene)||![x,y].every(Number.isFinite))throw RangeError("Finite logical point and fixed source required");
 if(surface.glass.style==="identity")return [0,0,0,0];
 surface=resolveSceneMaterial(surface,scene);
 const q=makeQuery(surface,x,y,state);
 const g=field(surface,x,y,{tolerance:state?.fieldTolerance});
 if(g.distance>0)return [0,0,0,0];
 const a=pointReference(q,scene,{kernel:"diamond",field:g,precision:"logical"});return a[11]===0?[0,0,0,0]:a.slice(8,12);
}
// Remove a common world anchor before generating final samples.
export function rebaseFrame(surface,scene,viewport,state={}, {anchor=viewport?.origin??[0,0],originOffset=[0,0]}={}){
 if(!(scene instanceof ContinuousScene)||!finite(anchor)||anchor.length!==2||!finite(originOffset)||originOffset.length!==2)throw RangeError("Invalid frame anchor");
 const view=validateViewport(viewport),relative=p=>p.map((v,i)=>v-anchor[i]);
 const rect=[...relative(surface.rect.slice(0,2)),...surface.rect.slice(2)];
 const origin=relative(view.origin).map((v,i)=>v+originOffset[i]),sourceOrigin=relative(scene.origin);
 const p=state.pointer??[0,0,0,0];
 if(!finite(p)||p.length!==4)throw RangeError("Invalid interaction pointer");
 const active=surface.glass.isInteractive&&((state.hover??0)!==0||(state.press??0)!==0);
 const pointer=active?[...relative(p.slice(0,2)),...p.slice(2)]:[...origin,...p.slice(2)];
 if(![...rect,...origin,...sourceOrigin,...pointer].every(Number.isFinite))throw RangeError("Local coordinates overflow");
 const localized=glassEffect({...surface,rect,radii:surface.radii});
 const source=scene.withOrigin(sourceOrigin);
 const localView={width:view.width,height:view.height,origin:Object.freeze(origin),density:view.density,magnification:view.magnification,samples:view.samples};
 return Object.freeze({surface:localized,scene:source,viewport:Object.freeze(localView),state:Object.freeze({...state,pointer:Object.freeze(pointer)})});
}
export function renderRebasedReference(surface,scene,viewport,state,options){
 const frame=rebaseFrame(surface,scene,{samples:4,...viewport},state,options);
 return renderReference(frame.surface,frame.scene,frame.viewport,frame.state);
}
export async function renderRebased(surface,scene,viewport,state,options){
 const frame=rebaseFrame(surface,scene,{samples:4,...viewport},state,options);
 return render(frame.surface,frame.scene,frame.viewport,frame.state,{backend:options?.backend??"auto"});
}
export function renderReference(surface,scene,viewport,state){
 if(!(scene instanceof ContinuousScene)||!(surface?.glass instanceof Glass))throw TypeError("Glass surface and fixed source required");
 surface=resolveSceneMaterial(surface,scene);
 const options={samples:4,...viewport},plan=precisionPlan(surface,scene,options);
 return renderCPU(surface,scene,options,state,sample,{...plan,route:plan.route==="unsupported"?"unsupported":"cpu"});
}
// Host backend routing; never mask shader, validation or device-loss errors.
function requireBackend(backend){if(!["auto","cpu","gpu"].includes(backend))throw RangeError("Invalid rendering backend");}
export async function render(surface,scene,viewport,state,{backend="auto",nativeCapture=null}={}){
 requireBackend(backend);
 if(nativeCapture!==null){
  if(!(scene instanceof AirMipSource)||!(surface?.glass instanceof Glass)||surface.path||surface.glass.isInteractive||surface.glass.hasTint||surface.windowActive!==false||state&&Object.keys(state).length)throw RangeError("Native analytic capture requires a settled untinted inactive surface and explicit mip source");
  const {sourceRect,capturedSdf,...inputs}=nativeCapture;
  return (await renderResolvedFilterFrame(surface,scene,null,inputs,viewport,{sourceRect,capturedSdf,backend})).rgba;
 }
 if(!(scene instanceof ContinuousScene)||!(surface?.glass instanceof Glass))throw TypeError("Glass surface and fixed source required");
 surface=resolveSceneMaterial(surface,scene);
 const options={samples:4,...viewport};const plan=precisionPlan(surface,scene,options);
 if(plan.route==="unsupported")throw RangeError("Coordinate precision exhausted; rebase or use higher precision");
 if(surface.glass.style==="identity")return new Float32Array(options.width*options.height*4);
 const cpu=()=>renderCPU(surface,scene,options,state,sample,{...plan,route:"cpu"});
 if(backend==="cpu"||backend==="auto"&&(plan.route==="cpu"||!globalThis.navigator?.gpu))return cpu();
 if(plan.route!=="gpu")throw RangeError("GPU coordinate precision exhausted");
 let gpu;
 try{
  // The standalone f32 vector diagnostic bounds distance, not angular
  // error. Resolve original curves in f64 at each final sample and send
  // just that sample's analytic field to the ordinary optical kernel.
  gpu=await createEvaluator(scene,{kernel:"diamond",integrator:"direct"});
  return await renderTile(gpu,{...options,makeQuery:(x,y)=>{
   const q=makeQuery(surface,x,y,state);
   if(surface.path){const f=field(surface,x,y,{tolerance:plan.budget});q[5]=8;q.set([f.distance,...f.opticalNormal,1],48);}
   return q;
  }});
 }
 catch(e){if(backend==="auto"&&(e instanceof WebGPUUnavailableError||surface.path&&String(e.message).includes("Unresolved vector path sample")))return cpu();throw e;}
 finally{gpu?.dispose();}
}
// Public semantic counterparts. Union planning and transition interpolation are
// portable authored behavior, not native morph/merge equations.
// Native backdrop batching is distinct from proximity groups. Standard
// presentation geometry with no material/context override is qualified.
// Tint/interaction layers remain a separate portable presentation projection.
const nativeContainerEligible=s=>!s.path&&!s.blurContext&&s.projection==="presentation"&&s.nativeFaceBinding===undefined&&["capsule","circle","rounded-rectangle","rectangle"].includes(s.shape);
const shortDimension=s=>Math.min(s.rect[2],s.rect[3]);
function containerCarrier(group){return group.every(nativeContainerEligible)?group.reduce((a,b)=>shortDimension(b)>shortDimension(a)?b:a):group[0];}
// On-screen native CAFilter operands, not a selected offscreen Surface scale.
export function nativeContainerFilterScalars(style,minDimension,maxDimension=minDimension,scheme="dark"){
 if(!["regular","clear"].includes(style)||!["dark","light"].includes(scheme)||![minDimension,maxDimension].every(Number.isFinite)||minDimension<=0||maxDimension<minDimension)throw RangeError("Invalid container filter dimensions");
 const regular=style==="regular",lo=minDimension,hi=maxDimension,t=Math.max(0,Math.min(1,(hi-48)/112)),bleed=Math.max(0,Math.min(1,(hi-64)/96));
 return Object.freeze({minDimension:lo,maxDimension:hi,blurRadius:regular?4/3+(8/3)*t:1,innerAmount:Math.max(-60,(regular?-.8:-1)*lo),innerHeight:Math.min(20,(regular?.25:.36)*lo),outerAmount:.2*hi,outerHeight:.125*hi,bleedAmount:regular?.35*hi:0,bleedHeight:regular?.35*hi:0,bleedBlurRadius:regular&&hi>64?.7*hi:0,bleedOpacity:regular?(scheme==="light"?.5:.8)*bleed:0,shadowAmount:Math.min(75,.625*hi),shadowHeight:.4*hi,shadowRadius:regular?24:0,shadowBlurRadius:regular&&hi>64?40:0,shadowOpacity:regular?(scheme==="light"?.5-.25*t:.4-.15*t):0,shadowVibrancyContribution:regular?bleed:0,sdrShadowOpacity:.08+.16*t,blurDistance0:-.5*lo,blurDistance4:regular?.2*hi:0});
}
// Bounded non-key mounted descriptor profile, not a native activation selector.
// Dimensions are explicit material operands, independent of animated geometry.
export function nativeInactiveContainerFilterScalars(style,minDimension,maxDimension=minDimension,scheme="dark"){
 if(minDimension<1||maxDimension>200)throw RangeError("Outside measured inactive container dimensions");
 const f=nativeContainerFilterScalars(style,minDimension,maxDimension,scheme),regular=style==="regular";
 return Object.freeze({...f,blurRadius:regular?2+2*Math.max(0,Math.min(1,(maxDimension-48)/112)):5+5*Math.max(0,Math.min(1,(maxDimension-48)/72)),
 outerAmount:0,outerHeight:0,bleedBlurRadius:0,bleedOpacity:0,shadowRadius:0,shadowBlurRadius:0,shadowOpacity:0,shadowVibrancyContribution:0,sdrShadowOpacity:0,blurDistance0:0,blurDistance4:0});
}
// Envelope of already realized logical element rects; empty native identity
// placeholders have zero bounds. No layout rounding or source crop inference.
function resolvedContainerGeometry(rects){
 let x=Infinity,y=Infinity,lo=Infinity,hi=0,w=0,h=0;
 for(const r of rects){
  if(!Array.isArray(r)||r.length!==4||!finite(r)||r[2]<=0||r[3]<=0)throw RangeError("Invalid realized container rect");
  x=Math.min(x,r[0]);y=Math.min(y,r[1]);const d=Math.min(r[2],r[3]);lo=Math.min(lo,d);hi=Math.max(hi,d);
 }
 if(rects.length===0)return {bounds:[0,0,0,0],geometryDimensions:null};
 for(const r of rects){w=Math.max(w,r[0]-x+r[2]);h=Math.max(h,r[1]-y+r[3]);}
 if(!Number.isFinite(w)||!Number.isFinite(h))throw RangeError("Container bounds overflow");
 return {bounds:[x,y,w,h],geometryDimensions:[lo,hi]};
}
// Explicit mounted geometry-source ownership. Tokens are supplied by the
// host, not inferred native object lifetimes or actual capture resources.
export function nativeResolvedContainerGroup({groupId,sourceId,spacing,elements,material=null}){
 if(!key(groupId)||!key(sourceId)||!Number.isFinite(spacing)||spacing<0||!Array.isArray(elements))throw RangeError("Invalid resolved container group");
 const ids=new Set(),owned=elements.map(e=>{
  if(!e||!key(e.id)||ids.has(e.id))throw RangeError("Invalid or duplicate resolved element identity");
  ids.add(e.id);if(!Array.isArray(e.rect))throw RangeError("Invalid realized container rect");
  return {id:e.id,rect:e.rect.slice()};
 });
 const geometry=resolvedContainerGeometry(owned.map(e=>e.rect));
 let filter=null,materialState=null;
 if(material!==null){
  if(!owned.length||!["active","inactive"].includes(material.profile)||!["dark","light"].includes(material.scheme))throw RangeError("Invalid resolved container material");
  const fn=material.profile==="active"?nativeContainerFilterScalars:nativeInactiveContainerFilterScalars;
  if(!Number.isFinite(material.maxDimension))throw RangeError("Explicit material dimensions required");
  const progress=material.progress??1;
  if(!unit(progress)||(material.profile==="active"&&progress!==1))throw RangeError("Invalid or unqualified resolved material phase");
  const base=fn(material.style,material.minDimension,material.maxDimension,material.scheme);
  filter=progress===1?base:Object.freeze(Object.fromEntries(Object.entries(base).map(([k,v])=>[k,k==="minDimension"||k==="maxDimension"?v:v*progress])));
  materialState={style:material.style,scheme:material.scheme,profile:material.profile,minDimension:material.minDimension,maxDimension:material.maxDimension,progress};
 }
 return freezeData({groupId,sourceId,spacing,elements:owned,...geometry,material:materialState,filter});
}
// Reconcile two explicitly resolved model-layer snapshots. No temporal
// matching by geometry, inferred pointer lifetime or hidden source resource.
export function nativeResolvedContainerOwnership(previous,current){
 const flatten=groups=>{
  if(!Array.isArray(groups))throw RangeError("Invalid container ownership frame");
  const g=new Map(),e=new Map();
  groups.forEach((a,index)=>{
   if(!a||!key(a.groupId)||!key(a.sourceId)||g.has(a.groupId)||!Array.isArray(a.elements))throw RangeError("Invalid or duplicate group identity");
   g.set(a.groupId,{sourceId:a.sourceId,index});
   a.elements.forEach((b,i)=>{
    if(!b||!key(b.id)||e.has(b.id))throw RangeError("Invalid or duplicate element ownership");
    e.set(b.id,{groupId:a.groupId,sourceId:a.sourceId,index:i});
   });
  });
  return [g,e];
 };
 const [pg,pe]=flatten(previous),[cg,ce]=flatten(current);
 const changes=(a,b)=>[...b.keys(),...Array.from(a.keys()).filter(k=>!b.has(k))].map(id=>({id,previous:a.get(id)??null,current:b.get(id)??null}));
 return freezeData({groups:changes(pg,cg),elements:changes(pe,ce)});
}
// The inactive material's low short side and the short side of the
// greatest-area ordered member are distinct selectors. First wins exact
// area ties in the admitted ordered rounded-rectangle domain.
export function nativeInactiveContainerMaterialDimensions(rects){
 if(!Array.isArray(rects)||!rects.length)throw RangeError("Invalid inactive material rectangles");
 let lo=Infinity,hi=0,area=-1;
 for(const r of rects){
  if(!Array.isArray(r)||r.length!==4||!finite(r)||r[2]<1||r[3]<1||!Number.isFinite(r[2]*r[3]))throw RangeError("Invalid inactive material rectangle");
  const d=Math.min(r[2],r[3]),a=r[2]*r[3];lo=Math.min(lo,d);
  if(a>area){area=a;hi=d;}
 }
 return Object.freeze([lo,hi]);
}
// Independent Float32 narrowing of the full-precision phase and complement.
export function nativeInactiveContainerBlurAlphas(phase){
 if(!unit(phase))throw RangeError("Invalid inactive blur phase");
 const f=Math.fround,p=f(phase),c=f(1-phase);
 const a=x=>f(p*f(p+f(f(x)*c)));
 return Object.freeze([p,a(.2),a(.2),a(.4)]);
}
// Bounded per-style/per-parent logical registration, not physical layer IDs.
// Retain view+effect+namespace identity; append fresh registrations in
// declarative order. Same effect under a replacement view is still new.
export function nativeResolvedContainerRegistrations(previous,current){
 const validate=xs=>{
  if(!Array.isArray(xs))throw RangeError("Invalid container registrations");
  const views=new Set(),effects=new Map();
  for(const x of xs){
   if(!x||![x.viewId,x.effectId,x.namespace].every(key)||views.has(x.viewId))throw RangeError("Invalid or duplicate view registration");
   views.add(x.viewId);
   if(!effects.has(x.namespace))effects.set(x.namespace,new Set());
   const e=effects.get(x.namespace);if(e.has(x.effectId))throw RangeError("Ambiguous effect registration");e.add(x.effectId);
  }
 };
 validate(previous);validate(current);
 const same=(a,b)=>a.viewId===b.viewId&&a.effectId===b.effectId&&a.namespace===b.namespace;
 const currByView=new Map(current.map((x,i)=>[x.viewId,i])),prevByView=new Map(previous.map((x,i)=>[x.viewId,i]));
 const oldByEffect=new Map();previous.forEach((x,i)=>{if(!oldByEffect.has(x.namespace))oldByEffect.set(x.namespace,new Map());oldByEffect.get(x.namespace).set(x.effectId,i);});
 const retained=[],added=[],removed=[];
 previous.forEach((x,i)=>{const j=currByView.get(x.viewId);if(j!==undefined&&same(x,current[j]))retained.push({currentIndex:j,priorIndex:i,kind:"retained"});else removed.push(i);});
 current.forEach((x,i)=>{const j=prevByView.get(x.viewId);if(j!==undefined&&same(previous[j],x))return;
  const k=oldByEffect.get(x.namespace)?.get(x.effectId);
  added.push({currentIndex:i,priorIndex:k??null,kind:k===undefined?"new":"replacement"});
 });
 return freezeData({ordered:[...retained,...added],removed});
}
// Stable non-key Regular rounded rectangles; explicit native half-point
// geometry grid. No wall-clock inference, no captured geometry input.
// For interrupted animations the older solver continues to advance while
// the newer animation interpolates from its current unrounded position.
export function nativeResolvedContainerMorph({owner,previous,target,scheme,spacing,edgeScale}){
 if(!owner||![owner.parentId,owner.groupId,owner.sourceId].every(key)||!Number.isSafeInteger(owner.index)||owner.index<0||
    !["light","dark"].includes(scheme)||!Number.isFinite(spacing)||spacing<0||edgeScale!==2)
  throw RangeError("Invalid stable container morph");
 const reg=nativeResolvedContainerRegistrations(previous,target);
 if(!reg.ordered.length||reg.removed.length||reg.ordered.some(x=>x.kind!=="retained"))throw RangeError("Unresolved changing morph registrations");
 const valid=r=>Array.isArray(r)&&r.length===4&&finite(r)&&r[0]>=0&&r[1]>=0&&r[2]>=14&&r[3]>=14;
 const lerp=(a,b,p)=>a.map((x,i)=>x+(b[i]-x)*p);
 const q=x=>Math.floor(2*x+.5)/2;
 const ids=new Set();
 const members=reg.ordered.map(x=>{
  const a=previous[x.priorIndex],b=target[x.currentIndex];
  if(!valid(a.rect)||!valid(b.rect)||!key(b.elementId)||ids.has(b.elementId)||!unit(b.phase)||
     !valid(b.priorTarget)||!unit(b.priorPhase)||a.cornerRadius!==7||b.cornerRadius!==7)throw RangeError("Invalid stable morph member");
  ids.add(b.elementId);
  const [l,t,w,h]=lerp(lerp(a.rect,b.priorTarget,b.priorPhase),b.rect,b.phase);
  if(!finite([l,t,w,h,l+w,t+h])||![l,t,l+w,t+h].every(x=>Number.isSafeInteger(Math.floor(2*x+.5))))throw RangeError("Unqualified native edge grid extent");
  const rect=[q(l),q(t),q(l+w)-q(l),q(t+h)-q(t)];
  return {id:b.elementId,logicalId:b.viewId,rect,cornerRadius:7};
 });
 const [lo,hi]=nativeInactiveContainerMaterialDimensions(members.map(x=>x.rect));
 const group=nativeResolvedContainerGroup({groupId:owner.groupId,sourceId:owner.sourceId,spacing,elements:members,material:{style:"regular",scheme,profile:"inactive",minDimension:lo,maxDimension:hi,progress:1}});
 return freezeData({parentId:owner.parentId,index:owner.index,role:"stable",phase:1,faceOpacity:1,refractionDistances:[-1,-.5],bleedDistances:[1,0],group,members});
}
// Bounded full-group transfer between separate mounted containers. Phase is
// a resolved solver output, not wall time or the narrowed face-opacity word.
// Owner identities are explicitly supplied by the host at this frame.
export function nativeResolvedContainerTransfer({from,to,members,style,scheme,spacing,phase,targetOrder=null}){
 if(!from||!to||![from.parentId,from.groupId,from.sourceId,to.parentId,to.groupId,to.sourceId].every(key)||
    from.parentId===to.parentId||from.groupId===to.groupId||from.sourceId===to.sourceId||
    ![from.index,to.index].every(i=>Number.isSafeInteger(i)&&i>=0)||from.index===to.index||
    !["regular","clear"].includes(style)||!["dark","light"].includes(scheme)||!unit(phase)||
    !Number.isFinite(spacing)||spacing<0||!Array.isArray(members)||!members.length)throw RangeError("Invalid resolved container transfer");
 const logical=new Set(),generations=new Set();
 for(const m of members){
  if(!m||![m.id,m.fromId,m.toId].every(key)||logical.has(m.id)||generations.has(m.fromId)||generations.has(m.toId)||m.fromId===m.toId||
     !Array.isArray(m.rect)||m.rect.length!==4||!finite(m.rect)||Math.min(...m.rect.slice(2))<1||
     !Number.isFinite(m.cornerRadius)||m.cornerRadius<0||m.cornerRadius>Math.min(...m.rect.slice(2))/2)throw RangeError("Invalid resolved transfer member");
  logical.add(m.id);generations.add(m.fromId);generations.add(m.toId);
 }
 const byId=new Map(members.map(m=>[m.id,m]));
 if(targetOrder!==null&&(!Array.isArray(targetOrder)||targetOrder.length!==members.length||new Set(targetOrder).size!==members.length||targetOrder.some(id=>!byId.has(id))))throw RangeError("Invalid target transfer order");
 const targetMembers=targetOrder===null?members:targetOrder.map(id=>byId.get(id));
 const branch=(owner,progress,role)=>{
  const expanded=(role==="incoming"?targetMembers:members).map(m=>{
   const [x,y,w,h]=m.rect,dx=(1-progress)*Math.min(8,.1*w),dy=(1-progress)*Math.min(8,.1*h);
   return {id:role==="outgoing"?m.fromId:m.toId,logicalId:m.id,rect:[x-dx,y-dy,w+2*dx,h+2*dy],cornerRadius:m.cornerRadius};
  });
  const extrema=nativeInactiveContainerMaterialDimensions(expanded.map(m=>m.rect));
  const group=nativeResolvedContainerGroup({groupId:owner.groupId,sourceId:owner.sourceId,spacing,elements:expanded,
   material:{style,scheme,profile:"inactive",minDimension:extrema[0],maxDimension:extrema[1],progress}});
  return {parentId:owner.parentId,index:owner.index,role,phase:progress,faceOpacity:Math.fround(progress),
   refractionDistances:[Math.fround(-progress),Math.fround(-.5*progress)],bleedDistances:[Math.fround(progress),0],group,members:expanded};
 };
 const branches=[];
 if(phase<1)branches.push(branch(from,1-phase,"outgoing"));
 if(phase>0)branches.push(branch(to,phase,"incoming"));
 return freezeData(branches.sort((a,b)=>a.index-b.index));
}
// Bind the admitted inactive transfer scalars to the existing LPH layout.
 // Exact blur alpha producer, current color matrices, Context, and capture
 // remain explicit inputs. This is not an observed native raw binding join.
export function resolveNativeContainerTransferBinding(branch,binding,inputs,blurAlphas=nativeInactiveContainerBlurAlphas(branch?.phase)){
 const p=branch?.group?.filter,m=branch?.group?.material;
 if(!p||m?.profile!=="inactive"||branch.phase!==m.progress||!(branch.phase>0&&branch.phase<=1)||
    !Array.isArray(blurAlphas)||blurAlphas.length!==4||!blurAlphas.every(unit)||
    blurAlphas[0]!==branch.faceOpacity||blurAlphas[1]!==blurAlphas[2]||blurAlphas[1]>blurAlphas[3]||blurAlphas[3]>blurAlphas[0]||
    Math.fround(branch.phase)!==branch.faceOpacity)throw RangeError("Invalid inactive transfer binding operands");
 const normalized=resolveNativeBackgroundBindingV1(binding,{...inputs,blurRadius:p.blurRadius,bleedOpacity:p.bleedOpacity,bleedBlurRadius:p.bleedBlurRadius,shadowOpacity:p.shadowOpacity,shadowBlurRadius:p.shadowBlurRadius,holdingToneEnabled:false},{
  innerAmount:p.innerAmount,innerHeight:p.innerHeight,outerAmount:p.outerAmount,outerHeight:p.outerHeight,
  thresholds:branch.refractionDistances,bleedAmount:p.bleedAmount,bleedHeight:p.bleedHeight,shadowAmount:p.shadowAmount,shadowHeight:p.shadowHeight,shadowRadius:p.shadowRadius,
  shadowContribution:p.shadowVibrancyContribution,blurAlphas:Array(4).fill(blurAlphas[0]),blurDistances:[-8,-4,-1,2],bleedDistances:branch.bleedDistances,faceOpacity:branch.faceOpacity,
  shadowDistanceOffset:0,refractionOpacity:0,holdingDistances:[0,0],holdingWhite:1,preserveHue:false
 });
 // Native direct zero-distance controls match the constant-first route.
 // Preserve the independently supplied raw alpha words and zero distances;
 // normalized dead ramp lanes are a separate owned execution projection.
 const rawBytes=Uint8Array.from(normalized.bytes),d=new DataView(rawBytes.buffer,binding.layout==="base224"?0:48),a=blurAlphas.map(Math.fround);
 for(let i=0;i<4;i++){d.setUint16(160+2*i,binary16Bits(i===0?a[0]:Math.fround(a[i-1]-a[i])),true);d.setUint16(168+2*i,0,true);}
 return Object.freeze({rawBytes,normalized});
}
const sameContainerDescriptorIdentity=(a,b)=>{
 if(a.unionIdentity!==null||b.unionIdentity!==null)return a.unionIdentity!==null&&b.unionIdentity!==null&&a.unionIdentity.id===b.unionIdentity.id&&a.unionIdentity.namespace===b.unionIdentity.namespace;
 const x=a.materialOwner,y=b.materialOwner;
 return x.id!==null&&x.id===y.id&&x.namespace===y.namespace;
};
// Bounded retained-order replay: surviving named elements retain their
// order; new ones append. Replacement with simultaneous addition/removal
// and surviving peers needs explicit resolved order, not a guess.
function retainContainerDescriptorOrder(elements,previous,replacement){
 if(!previous?.length)return elements;
 if([...elements,...previous].some(e=>e.unionIdentity===null&&e.materialOwner.id===null))throw RangeError("Stateful order requires named element identities");
 if(previous.some((p,i)=>previous.slice(0,i).some(q=>sameContainerDescriptorIdentity(p,q))))throw RangeError("Duplicate prior container element identity");
 const retained=previous.map(p=>elements.find(e=>sameContainerDescriptorIdentity(p,e))).filter(Boolean);
 const added=elements.filter(e=>!retained.includes(e));
 if(replacement!=="remove-append"&&retained.length&&added.length&&retained.length!==previous.length)throw RangeError("Unresolved simultaneous container identity replacement");
 return [...retained,...added];
}
function collapseContainerUnion(group){
 if(group.length===1)return group[0];
 const a=group[0];let x=Infinity,y=Infinity,w=0,h=0;
 for(const s of group){x=Math.min(x,s.rect[0]);y=Math.min(y,s.rect[1]);}
 for(const s of group){w=Math.max(w,s.rect[0]-x+s.rect[2]);h=Math.max(h,s.rect[1]-y+s.rect[3]);}
 return glassEffect({...a,rect:[x,y,w,h]});
}
export class GlassEffectContainer {
 constructor({spacing=8}={}){spacing=spacing??8;if(!Number.isFinite(spacing)||spacing<0)throw RangeError("Invalid spacing");this.spacing=spacing;this.surfaces=[];}
 add(surface){if(!surface||!(surface.glass instanceof Glass))throw TypeError("Glass surface required");if(surface.id!==null&&this.surfaces.some(s=>s.id===surface.id&&s.namespace===surface.namespace))throw Error("Duplicate glass identity");this.surfaces.push(surface);return this;}
 groups(){
  const groups=[];const active=this.surfaces.filter(s=>s.glass.style!=="identity");
  const distance=(a,b)=>{const A=a.rect,B=b.rect;return Math.hypot(Math.max(0,A[0]-B[0]-B[2],B[0]-A[0]-A[2]),Math.max(0,A[1]-B[1]-B[3],B[1]-A[1]-A[3]));};
  for(const s of active){const same=g=>g.some(t=>sameMaterial(t,s)&&((s.union!==null&&s.union===t.union&&(s.unionNamespace??s.namespace)===(t.unionNamespace??t.namespace))||(s.union===null&&t.union===null&&this.spacing>0&&distance(s,t)<=this.spacing)));const matches=groups.filter(same);if(!matches.length){groups.push([s]);continue;}matches[0].push(s);for(const g of matches.slice(1)){matches[0].push(...g);groups.splice(groups.indexOf(g),1);}}return groups;
 }
 // Static eligible group membership with logical identity and original owners.
 // The style/scheme pair is local to this container, not a native object token.
 backdropDescriptors(previous=[],{replacement="reject"}={}){
  if(!["reject","remove-append"].includes(replacement))throw RangeError("Invalid resolved replacement order");
  if(!Array.isArray(previous)||previous.some((p,i)=>!p||!Array.isArray(p.elements)||previous.slice(0,i).some(q=>p.style===q.style&&p.scheme===q.scheme)))throw RangeError("Invalid or duplicate prior container descriptors");
  const groups=[];
  for(let index=0;index<this.surfaces.length;index++){
   const s=this.surfaces[index];if(s.glass.style==="identity")continue;
   if(!nativeContainerEligible(s))throw RangeError("Outside measured container descriptor geometry");
   let g=groups.find(g=>g.style===s.glass.style&&g.scheme===s.glass.scheme);
   if(!g){g={style:s.glass.style,scheme:s.glass.scheme,parts:[]};groups.push(g);}
   const ns=s.unionNamespace??s.namespace;
   let e=s.union===null?null:g.parts.find(e=>e.unionIdentity!==null&&e.unionIdentity.id===s.union&&e.unionIdentity.namespace===ns);
   if(!e){e={unionIdentity:s.union===null?null:{id:s.union,namespace:ns},members:[],surfaces:[]};g.parts.push(e);}
   e.members.push({index,id:s.id,namespace:s.namespace});e.surfaces.push(s);
  }
  return freezeData(groups.map(g=>{
   const parts=g.parts.map(e=>({unionIdentity:e.unionIdentity,members:e.members,materialOwner:e.members[0],surface:collapseContainerUnion(e.surfaces)}));
   const prior=previous.find(p=>p.style===g.style&&p.scheme===g.scheme);
   const elements=retainContainerDescriptorOrder(parts,prior?.elements,replacement);
   const geometry=resolvedContainerGeometry(elements.map(e=>e.surface.rect));
   return {style:g.style,scheme:g.scheme,spacing:this.spacing,elements,...geometry};
  }));
 }
 // Native backdrop topology, including distinct tint and interaction descriptors.
 backdropBatches(){
  const active=this.surfaces.filter(s=>s.glass.style!=="identity"),batches=[];
  const fallback=this.groups().filter(g=>!g.every(nativeContainerEligible)),excluded=new Set(fallback.flat());
  for(const s of active){
   if(excluded.has(s))continue;
   let b=batches.find(g=>g[0].glass.style===s.glass.style&&g[0].glass.scheme===s.glass.scheme);
   if(!b){b=[];batches.push(b);}b.push(s);
  }
  const planned=batches.map(b=>{
   const elements=[];
   for(const s of b){
    let u=s.union===null?null:elements.find(g=>g[0].union===s.union&&(g[0].unionNamespace??g[0].namespace)===(s.unionNamespace??s.namespace));
    if(u)u.push(s);else elements.push([s]);
   }
   return {order:active.indexOf(b[0]),group:elements.map(collapseContainerUnion)};
  });
  for(const g of fallback)planned.push({order:active.indexOf(g[0]),group:g});
  return planned.sort((a,b)=>a.order-b.order).map(r=>r.group);
 }
 // The portable presentation route cannot yet composite different tints and
 // interactions on one native backdrop. Preserve the geometry unions, then
 // split only the appearance projection. The explicit AIR route below uses
 // the complete backdrop geometry, with caller-resolved optical state.
 batches(){
  return this.backdropBatches().flatMap(group=>{
   if(!group.every(nativeContainerEligible))return [group];
   const result=[];
   for(const s of group){const g=result.find(g=>sameMaterial(g[0],s));if(g)g.push(s);else result.push([s]);}
   return result;
  });
 }
}
export function glassEffectID(surface,id,namespace=surface.namespace){return glassEffect({...surface,id,namespace,radii:surface.radii});}
export function glassEffectUnion(surface,union,namespace=surface.namespace){return glassEffect({...surface,union,unionNamespace:namespace,radii:surface.radii});}
// Mounted native insertion/removal: progress is the host animation value,
// not wall time. Restrict the geometry law to the measured rounded rects.
export function nativeMaterializationPose(surface,progress,geometryProgress=progress){
 if(!unit(progress)||!unit(geometryProgress)||!nativeContainerEligible(surface)||surface.glass.style==="identity"||surface.glass.hasTint||surface.glass.isInteractive||surface.shape!=="rounded-rectangle")throw RangeError("Unqualified materialization geometry");
 const [x,y,w,h]=surface.rect,dx=(1-geometryProgress)*Math.min(8,.1*w),dy=(1-geometryProgress)*Math.min(8,.1*h);
 const expanded=geometryProgress===1?surface:glassEffect({...surface,rect:[x-dx,y-dy,w+2*dx,h+2*dy],radii:surface.geometry.radii});
 const d=shortDimension(expanded),q=nativeContainerFilterScalars(surface.glass.style,d,d,surface.glass.scheme);
 const b=progress*(.2+.3*progress);
 const scalars=Object.fromEntries(Object.entries(q).map(([k,v])=>[k,k==="minDimension"||k==="maxDimension"?v:v*progress]));
 return freezeData({surface:expanded,opacity:progress,contentBlurRadius:10*(1-geometryProgress),foreground:{aberrationAmount:-5*(1-progress),aberrationAngle:Math.PI/2*(1-progress),refractionHeight:16*(1-progress),refractionOffset:-3.3*(1-progress),edgeOpacityEnd:1-progress},scalars:{...scalars,faceOpacity:progress,outerOpacity:surface.glass.style==="regular"?.3*progress:0,outerStart:-progress,outerEnd:-.5*progress,bleedStart:progress,holdingWhite:1-.03*progress,blurOpacities:[progress,b,b,2*b,2*b],blurDistances:[scalars.blurDistance0,-progress,0,0,scalars.blurDistance4]}});
}
// Presence is distinct from a stable layout animation. Matched geometry
// without a counterpart uses materialization; identity commits immediately.
export function glassEffectPresence(surface,t,{appearing=true,style="matchedGeometry"}={}){
 if(!unit(t)||typeof appearing!=="boolean"||!["matchedGeometry","materialize","identity"].includes(style))throw RangeError("Invalid presence transition");
 const p=appearing?t:1-t;
 if(style==="identity")return {surface,opacity:t===0?Number(!appearing):Number(appearing)};
 if(nativeContainerEligible(surface)&&surface.shape==="rounded-rectangle"&&surface.glass.style!=="identity"&&!surface.glass.hasTint&&!surface.glass.isInteractive){const q=nativeMaterializationPose(surface,p);return {surface:q.surface,opacity:q.opacity};}
 return {surface,opacity:p};
}
export function glassEffectTransition(from,to,t,style="matchedGeometry"){
 if(!unit(t)||!["matchedGeometry","materialize","identity"].includes(style))throw RangeError("Invalid transition");
 if(style==="identity")return {surface:t===0?from:to,opacity:1};
 if(style==="materialize"){
  if(nativeContainerEligible(to)&&to.shape==="rounded-rectangle"&&to.glass.style!=="identity"&&!to.glass.hasTint&&!to.glass.isInteractive){const p=nativeMaterializationPose(to,t);return {surface:p.surface,opacity:p.opacity};}
  return {surface:to,opacity:t};
 }
 if(from.id===null||from.id!==to.id||from.namespace!==to.namespace)throw Error("Matched geometry requires matching identity");
 if(t===0)return {surface:from,opacity:1};
 if(t===1)return {surface:to,opacity:1};
 if(from.shape!==to.shape||!sameMaterial(from,to)||(from.union!==to.union||from.unionNamespace!==to.unionNamespace))throw Error("Matched geometry requires matching shape and material; use a host crossfade or materialize transition");
 const mix=(a,b)=>a+(b-a)*t;
 let path=to.path;
 if(from.path||to.path){
  const a=from.path,b=to.path;
  if(!a||!b||a.fillRule!==b.fillRule||a.contours.length!==b.contours.length||a.contours.some((c,i)=>c.length!==b.contours[i].length||c.some((s,j)=>s.length!==b.contours[i][j].length)))throw Error("Vector transition requires corresponding Bezier controls");
  if(a!==b)path=prepareVectorPath(a.contours.map((c,i)=>c.map((s,j)=>s.map((p,k)=>p.map((v,l)=>mix(v,b.contours[i][j][k][l]))))),{fillRule:a.fillRule,tolerance:Math.min(a.tolerance,b.tolerance)});
 }
 return {surface:glassEffect({...to,path,rect:from.rect.map((v,i)=>mix(v,to.rect[i])),radii:from.geometry.radii.map((v,i)=>mix(v,to.geometry.radii[i]))}),opacity:1};
}
export function glassButtonStyle(prominent=false,tint=null){if(prominent instanceof Glass)return prominent.interactive();if(typeof prominent!=="boolean")throw TypeError("Prominent flag or Glass required");return Glass.regular.tint(prominent&&tint===null?[.15,.4,.9,.75]:tint).interactive();}
export const glassProminentButtonStyle=(tint=null)=>glassButtonStyle(true,tint);
export function stepInteraction(value,velocity,target,dt,rate=26){if(![value,velocity,target,dt,rate].every(Number.isFinite)||rate<=0)throw RangeError("Invalid spring");return glassSpring(value,velocity,target,dt,rate);}


// Real-arithmetic counterpart of QuartzCore SW SDFUnion on 25F80.
// The native packed blend computes k = spacing * saturate((1-dot(nA,nB))/2).
// Keep the unnormalized blended normal through the fold, as the native
// pair operator does. Native textured glass_background consumes it directly.
export function nativeSDFUnionPair(a,b,spacing){
 if(![a?.distance,b?.distance,spacing,...(a?.opticalNormal??[]),...(b?.opticalNormal??[])].every(Number.isFinite)||spacing<0||a?.opticalNormal?.length!==2||b?.opticalNormal?.length!==2)throw RangeError("Invalid SDF union operands");
 const na=a.opticalNormal,nb=b.opticalNormal;
 const k=spacing*Math.max(0,Math.min(1,.5-.5*(na[0]*nb[0]+na[1]*nb[1])));
 if(k===0)return b.distance<a.distance?b:a;
 const h=Math.max(0,Math.min(1,.5+.5*(a.distance-b.distance)/k));
 if(h===0)return a;if(h===1)return b;
 return {distance:a.distance+(b.distance-a.distance)*h-k*h*(1-h),opticalNormal:na.map((v,i)=>v+(nb[i]-v)*h)};
}
export function unionField(group,x,y,spacing=0,tolerance){
 if(!Array.isArray(group)||!group.length||!Number.isFinite(spacing)||spacing<0)throw RangeError("Invalid union");
 const get=s=>{const g=field(s,x,y,{tolerance});return {distance:g.distance,opticalNormal:g.opticalNormal??g.gradient??[0,0]};};
 let a=get(group[0]);
 for(let i=1;i<group.length;i++)a=nativeSDFUnionPair(a,get(group[i]),spacing);
 return a;
}
function groupQuery(group,x,y,spacing,state,computed,nativeBatch=false){
 if(!Array.isArray(group)||!group.length||group.some(s=>!sameMaterial(s,group[0])||s.glass.style==="identity"))throw Error("Union requires nonidentity matching materials");
 const qualified=nativeBatch&&group.every(nativeContainerEligible),carrier=qualified?containerCarrier(group):group[0];
 const q=makeQuery(carrier,x,y,state),f=computed??unionField(group,x,y,spacing,state?.fieldTolerance);
 if(qualified){const lo=group.reduce((a,b)=>Math.min(a,shortDimension(b)),Infinity),p=nativeContainerFilterScalars(carrier.glass.style,lo,shortDimension(carrier),carrier.glass.scheme);q[6]=q.logical.lanes[6]=p.innerAmount;q[7]=q.logical.lanes[7]=p.innerHeight;}
 q[5]=8;q.set([f.distance,...f.opticalNormal,1],48);return q;
}
export function sampleUnion(group,scene,x,y,{spacing=0,state={},nativeBatch=false}={}){
 if(group?.length===1&&group[0]?.glass?.style!=="identity"&&Number.isFinite(spacing)&&spacing>=0){const s=resolveSceneMaterial(group[0],scene);if(s!==group[0])return sample(s,scene,x,y,state);}
 const f=unionField(group,x,y,spacing,state?.fieldTolerance),q=groupQuery(group,x,y,spacing,state,f,nativeBatch);if(f.distance>0)return [0,0,0,0];const a=pointReference(q,scene,{kernel:"diamond",field:f,precision:"logical"});return a[11]===0?[0,0,0,0]:a.slice(8,12);
}
export async function renderUnion(group,scene,viewport,{spacing=0,state={},backend="auto",nativeBatch=false}={}){
 requireBackend(backend);
 if(!Array.isArray(group)||!group.length||group.some(s=>!(s?.glass instanceof Glass)))throw RangeError("Invalid union");
 if(!(scene instanceof ContinuousScene))throw TypeError("Fixed source required");
 if(group.length===1&&group[0].glass.style!=="identity"&&Number.isFinite(spacing)&&spacing>=0){const s=resolveSceneMaterial(group[0],scene);if(s!==group[0])return render(s,scene,viewport,state,{backend});}
 const options={samples:4,...viewport};
 const plans=group.map(s=>precisionPlan(s,scene,options));
 if(plans.some(p=>p.route==="unsupported"))throw RangeError("Coordinate precision exhausted");
 const budget=Math.min(...plans.map(p=>p.budget)),fieldState={...state,fieldTolerance:budget};
 const cpu=()=>renderCPU(group[0],scene,options,state,(_s,b,x,y,options)=>sampleUnion(group,b,x,y,{spacing,state:options,nativeBatch}),{...plans[0],route:"cpu",budget});
 if(backend==="cpu"||backend==="auto"&&(plans.some(p=>p.route==="cpu")||!globalThis.navigator?.gpu))return cpu();
 if(plans.some(p=>p.route!=="gpu"))throw RangeError("Union GPU precision exhausted");
 let gpu;
 try{gpu=await createEvaluator(scene,{kernel:"diamond",integrator:"direct"});return await renderTile(gpu,{...options,makeQuery:(x,y)=>groupQuery(group,x,y,spacing,fieldState,undefined,nativeBatch)});}
 catch(e){if(backend==="auto"&&e instanceof WebGPUUnavailableError)return cpu();throw e;}
 finally{gpu?.dispose();}
}

// Bind the current resolved filter state on every frame, including during
// interaction. The supplied native template is authoritative for other lanes.
export async function renderResolvedFilterFrame(surface,source,template,inputs,viewport,options){
 if(template===null){
  if(!(source instanceof AirMipSource)||source.sampling!=="native-bgra8"||!options?.capturedSdf||!(surface?.glass instanceof Glass)||surface.windowActive!==false||surface.path||surface.union!==null||surface.blurContext||surface.nativeFaceBinding!==undefined||surface.glass.isInteractive)throw RangeError("Resolved analytic source, compatible geometry and mapping required");
  const radius=surface.shape==="rectangle"?0:surface.shape==="rounded-rectangle"&&surface.radii.every(r=>r===surface.radii[0])?surface.radii[0]:null;
  if(radius===null||inputs?.cornerRadius!==undefined&&inputs.cornerRadius!==radius)throw RangeError("Resolved analytic radius does not match surface");
  const a=resolveNativeAppKitBindingV2({...inputs,style:surface.glass.style,scheme:surface.glass.scheme,rect:surface.rect,cornerRadius:radius,sourceDimensions:[source.width,source.height]});
  return renderAirFrame(surface,source,a.uniforms,viewport,{...options,capturedSdf:{...options.capturedSdf,prefix:decodeNativeSdfPrefix(a.bytes)},bleed:a.bleed,shadowOffset:a.uniforms.shadowOffset,[rawFrameBinding]:frameBinding(a.bytes,"sdf264",a.uniforms.edr,false)});
 }
 const {uniforms,bleed,bytes}=resolveNativeFilter(template,inputs);
 if(source?.width!==inputs.sourceDimensions[0]||source?.height!==inputs.sourceDimensions[1])throw RangeError("Resolved filter source dimensions mismatch");
 const mapping=options?.capturedSdf;
 const capturedSdf=mapping===undefined?undefined:{...mapping,prefix:decodeNativeSdfPrefix(bytes)};
 return renderAirFrame(surface,source,uniforms,viewport,{...options,capturedSdf,bleed,shadowOffset:uniforms.shadowOffset,[rawFrameBinding]:frameBinding(bytes,inputs.layout,inputs.edr,inputs.bleedOpacity>0)});
}

/** Resolve observed container geometry operands onto a host-supplied LPH template.
 * The producer of the SDF, adaptive color, Context, shadow coverage and
 * selected source scale remains external. This is not a native byte oracle.
 */
export function resolveContainerBatchFilter(group,template,inputs){
 if(!Array.isArray(group)||!group.length||!group.every(s=>nativeContainerEligible(s)&&s.glass.style!=="identity"&&s.glass.style===group[0].glass.style&&s.glass.scheme===group[0].glass.scheme))throw RangeError("Expected a compatible native backdrop batch");
 const dims=group.map(shortDimension),lo=Math.min(...dims),hi=Math.max(...dims);
 if(lo<8||hi>200)throw RangeError("Outside measured container filter dimensions");
 const p=nativeContainerFilterScalars(group[0].glass.style,lo,hi,group[0].glass.scheme);
 const bytes=Uint8Array.from(template),size={base224:224,sdf264:264,sdf272:272}[inputs?.layout];
 if(!(template instanceof Uint8Array)||!size||bytes.length!==size)throw RangeError("Invalid container filter template");
 const d=new DataView(bytes.buffer,inputs.layout==="base224"?0:48);
 for(const [off,v] of [[16,p.innerAmount],[20,1/p.innerHeight],[24,p.outerAmount],[28,1/p.outerHeight],[32,-1],[36,-.5],[48,p.bleedAmount],[52,p.bleedHeight===0?0:1/p.bleedHeight],[56,p.shadowAmount],[60,1/p.shadowHeight]])d.setFloat32(off,v,true);
 // Four weights in the observed terminal ramp; distance4 is not an LPH lane.
 for(const [i,v] of [1,.5,0,-.5,p.blurDistance0,-1,0,0].entries())d.setUint16(160+2*i,binary16Bits(Math.fround(v)),true);
 for(const [i,v] of [[176,1],[178,0],[182,1],[188,0],[192,group[0].glass.style==="regular"?.3:0],[196,-1],[198,-.5],[202,0],[204,.97],[208,1]])d.setUint16(i,binary16Bits(Math.fround(v)),true);
 return resolveNativeFilter(bytes,{...inputs,blurRadius:p.blurRadius,bleedOpacity:p.bleedOpacity,bleedBlurRadius:p.bleedBlurRadius,shadowOpacity:p.shadowOpacity,shadowBlurRadius:p.shadowBlurRadius,holdingToneEnabled:true,bleedDarken:group[0].glass.style==="clear"||group[0].glass.scheme==="light"});
}
export function resolveMaterializationFilter(surface,progress,template,inputs,geometryProgress=progress){
 const pose=nativeMaterializationPose(surface,progress,geometryProgress),p=pose.scalars;
 if(progress===0)throw RangeError("Zero-opacity materialization has no optical binding");
 const bytes=Uint8Array.from(template),size={base224:224,sdf264:264,sdf272:272}[inputs?.layout];
 if(!(template instanceof Uint8Array)||!size||bytes.length!==size)throw RangeError("Invalid materialization template");
 const d=new DataView(bytes.buffer,inputs.layout==="base224"?0:48);
 for(const [off,v] of [[16,p.innerAmount],[20,1/p.innerHeight],[24,p.outerAmount],[28,1/p.outerHeight],[32,p.outerStart],[36,p.outerEnd],[48,p.bleedAmount],[52,p.bleedHeight===0?0:1/p.bleedHeight],[56,p.shadowAmount],[60,1/p.shadowHeight]]){if(!Number.isFinite(Math.fround(v)))throw RangeError("Materialization f32 exhausted");d.setFloat32(off,v,true);}
 const b=p.blurOpacities[1];
 for(const [i,v] of [progress,progress-b,0,-b,p.blurDistance0,-progress,0,0].entries())d.setUint16(160+2*i,binary16Bits(Math.fround(v)),true);
 for(const [i,v] of [[176,p.bleedStart],[178,0],[182,p.faceOpacity],[188,0],[192,p.outerOpacity],[196,p.outerStart],[198,p.outerEnd],[202,0],[204,p.holdingWhite],[208,1]])d.setUint16(i,binary16Bits(Math.fround(v)),true);
 return {pose,binding:resolveNativeFilter(bytes,{...inputs,blurRadius:p.blurRadius,bleedOpacity:p.bleedOpacity,bleedBlurRadius:p.bleedBlurRadius,shadowOpacity:p.shadowOpacity,shadowBlurRadius:p.shadowBlurRadius,holdingToneEnabled:true,bleedDarken:surface.glass.scheme==="light"})};
}
export async function renderResolvedContainerBatchFrame(group,spacing,source,template,inputs,viewport,options){
 if(source?.width!==inputs.sourceDimensions[0]||source?.height!==inputs.sourceDimensions[1])throw RangeError("Resolved filter source dimensions mismatch");
 const a=resolveContainerBatchFilter(group,template,inputs);
 // Select from the actual container scalar producer, before half narrowing.
 const dims=group.map(shortDimension),p=nativeContainerFilterScalars(group[0].glass.style,Math.min(...dims),Math.max(...dims),group[0].glass.scheme);
 return renderAirUnionFrame(group,spacing,source,a.uniforms,viewport,{...options,bleed:a.bleed,shadowOffset:a.uniforms.shadowOffset,[rawFrameBinding]:frameBinding(a.bytes,inputs.layout,inputs.edr,p.bleedOpacity>0)});
}
/** Static native appearance layer plan over an already collapsed backdrop batch.
 * Each gradient retains the batch geometry and hides elements of other tints.
 * Unknown color matrices are explicitly unresolved, never approximated here.
 */
export function nativeContainerAppearancePlan(group){
 if(!Array.isArray(group)||!group.length||!group.every(s=>nativeContainerEligible(s)&&s.glass.style!=="identity"&&s.glass.style===group[0].glass.style&&s.glass.scheme===group[0].glass.scheme))throw RangeError("Expected native backdrop batch");
 const tints=[];
 for(let i=0;i<group.length;i++){
  const g=group[i].glass;if(!g.hasTint)continue;
  let t=tints.find(t=>t.rgba.every((v,j)=>v===g.rgba[j]));
  if(!t){t={rgba:g.rgba,visible:Array(group.length).fill(false),matrix:nativeContainerTintMatrix(g.scheme,g.rgba)};tints.push(t);}
  t.visible[i]=true;
 }
 return freezeData({tints,gradientDistances:[-1,0,10],gradientAlpha:[1,1,0],gradientCurve:nativeContainerTintCurve,premultiplied:true,clip:tints.length?"destIn":null,
  highlight:{curvature:.7,keyAmount:.5,fillAmount:.5,keyAngle:-Math.PI/4,fillAngle:3*Math.PI/4,keyHeight:1,fillHeight:1,keySpread:Math.PI/2,fillSpread:Math.PI/2,global:false}});
}
// Explicit host mapping. No inference of native capture coordinates or uniforms.
// Coverage is final-pixel quadrature, not an emulation of native fwidth.
// Native finite straight-mode4 field for the independently qualified owned
// strip. Only the final raster sample/quad state is finite; the supplied
// mapping is in logical coordinates and is not a cached field texture.
function finiteStripDistance(d){
 const f=Math.fround,k=f(4*1.5286649465560913);
 const n=Math.max(0,f(f(d+k)/k)),q=Math.max(0,f(f(n*1.5286649465560913)-.5286650061607361));
 const z=half(f(f(f(q*.6541655659675598)+.3458344340324402)-1));
 return half(half(Math.min(0,f(d+4)))+half(f(k*z)));
}
function finiteSpatialScissor(scissor,view){
 const a=scissor??[0,0,view.width,view.height];
 if(!Array.isArray(a)||a.length!==4||!a.every(Number.isSafeInteger)||a[0]<0||a[1]<0||a[2]<=0||a[3]<=0||a[0]+a[2]>view.width||a[1]+a[3]>view.height)throw RangeError("Invalid finite spatial scissor");
 return [...a];
}
function finiteStripMapping(mapping,view,shadow=[0,0]){
 if(!mapping||!finite(mapping.rect)||mapping.rect.length!==4||mapping.rect.slice(2).some(v=>v<=0)||!finite(mapping.sdfRect)||mapping.sdfRect.length!==4)throw RangeError("Invalid finite spatial mapping");
 const [lx,ly,lw,lh]=mapping.rect,[x0,y0,x1,y1]=mapping.sdfRect,f=Math.fround;
 const position=(x,y)=>[x0+(x1-x0)*(x-lx)/lw,y0+(y1-y0)*(y-ly)/lh];
 const corners=[position(...view.origin),position(view.origin[0]+view.span[0],view.origin[1]+view.span[1])];
 if(x1<=x0||y1<=y0||corners.some(([x,y])=>x<8||x>28||y<4||y>12||x+shadow[0]<4||x+shadow[0]>32||y+shadow[1]<0||y+shadow[1]>16))throw RangeError("Outside qualified positive straight strip");
 const raw=x=>{
  const v=position(view.origin[0]+(x+.5)/view.rate,view.origin[1])[0]-24;
  if(f(v)!==v)throw RangeError("Finite strip vertex interpolation not exact");
  return v;
 };
 const distance=x=>finiteStripDistance(raw(x));
 return {distance,shadowDistance:x=>finiteStripDistance(f(raw(x)+shadow[0])),fwidth:x=>f(Math.abs(distance(x^1)-distance(x)))};
}
const finiteStripCoverage=(distance,fw)=>half(Math.max(0,Math.min(1,Math.fround(.5+half(-distance/Math.max(half(fw),decodeBinary16(0x068e)))))));
function prepareFiniteStrip(stage,view,sourceRect,resources){
 const {bytes,edrWord,bleedPositive,sourceIndex=0,mapping,captureCurrent}=stage;
 const layout=bytes?.length===272?"sdf272":bytes?.length===128?"sdf128":null;
 if(!layout||!(bytes instanceof Uint8Array)||!Number.isInteger(sourceIndex)||!resources[sourceIndex]||
    (captureCurrent!==undefined&&(stage.sourceIndex!==undefined||!captureCurrent||!Array.isArray(captureCurrent.base)||captureCurrent.base.length!==2||!captureCurrent.base.every(v=>Number.isSafeInteger(v)&&v>=-32768&&v<=32767))))throw RangeError("Invalid finite spatial stage");
 const route={layout,edrWord,bleedPositive,...(layout==="sdf128"?{nativeFiniteForeground:true}:{nativeFiniteBackground:true})};
 const bound=decodeNativeBindingV1(unpackNativeBindingV1(bytes,layout),route),d=new DataView(bound.bytes.buffer,bound.bytes.byteOffset,bound.bytes.byteLength);
 const a=Array.from({length:12},(_,i)=>d.getFloat32(i*4,true)),f=Math.fround;
 if(a[0]!==24||a[1]!==32||Math.abs(a[2])!==4||a[3]!==0||a[5]!==0||a[7]!==1||a[8]!==1||a[9]!==1||a[10]!==4||a[11]!==0||![a[4],a[6]].every(v=>Number.isFinite(v)&&half(v)===v&&Math.abs(v)<=1))throw RangeError("Outside qualified finite straight SDF prefix");
 const shadow=layout==="sdf272"?[d.getFloat32(112,true),d.getFloat32(116,true)]:[0,0],field=finiteStripMapping(mapping,view,shadow);
 const [sl,st,sw,sh]=sourceRect;
 const point=(x,y)=>{
  const distance=field.distance(x),fw=field.fwidth(x);
  const uv=[(view.origin[0]+(x+.5)/view.rate-sl)/sw,(view.origin[1]+(y+.5)/view.rate-st)/sh];
  if(!uv.every(v=>Number.isFinite(v)&&f(v)===v))throw RangeError("Finite strip UV not exact");
  const normal=[a[4],a[6]];
  if(layout==="sdf128")return {uv,normal,distance,fwidth:fw,fieldOpacity:1};
  return {uv,normal:a[2]<0?[0,0]:normal,distance:a[2]<0?0:distance,coverage:a[2]<0?0:finiteStripCoverage(distance,fw),shadowDistance:field.shadowDistance(x),shadowShapeOpacity:1};
 };
 return {kind:"optical",bound,route,sourceIndex,base:captureCurrent?[...captureCurrent.base]:null,scissor:finiteSpatialScissor(stage.scissor,view),point,foreground:layout==="sdf128"};
}
function prepareFiniteAppearance(stage,view){
 const kind=stage.kind,scissor=finiteSpatialScissor(stage.scissor,view),f=Math.fround;
 const cov=stage.coverage??1;
 if(!unit(cov)||half(cov)!==cov)throw RangeError("Finite spatial appearance coverage");
 if(kind==="mask"){
  const field=finiteStripMapping(stage.mapping,view);
  return {kind,scissor,mask:x=>binary16Bits(half(finiteStripCoverage(field.distance(x),field.fwidth(x))*cov))};
 }
 if(!["vibrant","backdrop","highlight"].includes(kind)||!(stage.uniform instanceof Uint16Array)||stage.uniform.length!==128||!stage.uniform.every(v=>(v&0x7c00)!==0x7c00))throw RangeError("Invalid finite spatial appearance binding");
 const u=Array.from(stage.uniform,decodeBinary16);
 if(kind!=="highlight"){
  const matrix=Array.from({length:20},(_,i)=>u[48+4*(i%5)+Math.floor(i/5)]);
  return {kind,scissor,query:(dst,original)=>({kind:"vibrant",sourceAlpha:cov,sampled:kind==="backdrop"?original:dst,destination:dst,matrix,clampLimit:u[68],preserveHue:u[69]>0,nativeFiniteAppearance:true})};
 }
 if(!finite(stage.normal)||stage.normal.length!==2||stage.normal.some(v=>half(v)!==v||Math.abs(v)>1)||stage.normal.every(v=>v===0))throw RangeError("Invalid finite spatial highlight normal");
 const normal=[...stage.normal],field=finiteStripMapping(stage.mapping,view),key=u.slice(104,108),fill=u.slice(108,112),shaping=u.slice(112,116),keyColor=u.slice(116,120),fillColor=u.slice(120,124);
 const inv=half(1/Math.sqrt(half(half(normal[0]*normal[0])+half(normal[1]*normal[1]))));
 const nd=x=>f(-half(field.distance(x)+shaping[3])*inv);
 return {kind,scissor,query:x=>({kind:"highlight",field:[field.distance(x),...normal,0],key,fill,shaping,keyColor,fillColor,fwidth:f(Math.abs(nd(x^1)-nd(x))),nativeFiniteAppearance:true,quadNormalConstant:true})};
}
async function renderFiniteSpatialFrame(surface,source,viewport,options){
 const {sourceRect,backend="auto",finiteSpatial}=options;
 if(!(surface?.glass instanceof Glass)||surface.glass.style==="identity"||surface.glass.isInteractive||surface.path||surface.union!==null||
    !finite(sourceRect)||sourceRect.length!==4||sourceRect[2]<=0||sourceRect[3]<=0||!["auto","cpu","gpu"].includes(backend))throw RangeError("Invalid finite spatial frame");
 const view=validateViewport(viewport);
 if(view.samples!==1||view.width%2||view.height%2||view.width>4096||view.height>4096||view.width*view.height>65536)throw RangeError("Finite spatial route requires explicit even final-pixel quads");
 if(!finiteSpatial||!Array.isArray(finiteSpatial.sources??[]))throw RangeError("Invalid finite spatial sources");
 const resources=[source,...(finiteSpatial.sources??[])];
 // Pass 34: explicitly premultiplied nonnegative extended-linear source (up to 2x alpha).
 const validOriginal=words=>words.every((v,i)=>{const a=words[i-i%4+3];return a<=0x3c00&&v<=(i%4===3?a:binary16Bits(2*decodeBinary16(a)));});
 if(resources.length>16||!resources.every(s=>s instanceof AirMipSource&&s.sampling==="native-half"&&s.count===1&&s.width===32&&s.height===32&&validOriginal(s[gpuTransport]().words)))throw RangeError("Finite spatial original premultiplied source required");
 const initial=finiteSpatial.initial;
 if(!(initial instanceof Uint16Array)||initial.length!==view.width*view.height*4||!validOriginal(initial))throw RangeError("Invalid initial half attachment");
 if(!Array.isArray(finiteSpatial.stages)||!finiteSpatial.stages.length||finiteSpatial.stages.length>32||typeof(finiteSpatial.retainStages??false)!=="boolean")throw RangeError("Invalid spatial pass count");
 const extent={origin:sourceRect.slice(0,2),step:sourceRect.slice(2)},plan=precisionPlan(surface,extent,view);
 if(plan.route==="unsupported"||backend==="gpu"&&plan.route!=="gpu")throw RangeError("Finite spatial precision exhausted");
 const stages=finiteSpatial.stages.map(s=>s?.kind&&s.kind!=="optical"?prepareFiniteAppearance(s,view):prepareFiniteStrip(s,view,sourceRect,resources));
 // Snapshot raw operands/initial attachment before asynchronous dispatch.
 const original=new Uint16Array(initial),output=new Uint16Array(original),mips=new Map(),evaluators=new Map(),stageWords=finiteSpatial.retainStages?[]:null;
 let gpu=null,appearanceGPU=null;
 try{
  if(backend!=="cpu"&&plan.route==="gpu"&&globalThis.navigator?.gpu)try{gpu=await createNativeCompositorEvaluator();}catch(e){if(backend!=="auto"||!(e instanceof WebGPUUnavailableError))throw e;}
  if(backend==="gpu"&&!gpu)throw new WebGPUUnavailableError();
  async function capture(resource,base){
   if(gpu)return gpu[finiteCaptureMipSource](resource,base);
   const {words}=resource[gpuTransport](),w=resource.width,h=resource.height;
   if(!words.every(v=>(v&0x7fff)<=0x4400))throw RangeError("Finite capture source magnitude");
   const levels=nativeFixedMipChain(Array.from(words,decodeBinary16),w,h,{base,limits:[0,0,w-1,h-1],baseSize:[32,32],mipSize:[16,16],noBaseMip:false,unorm:false,levelCount:3});
   return AirMipSource.fromHalfWords(levels.map(l=>({width:l.width,height:l.height,words:Array.from(l.values,binary16Bits)})));
  }
  for(const s of stages){
   const [sx,sy,w,h]=s.scissor,indices=[],points=[];
   for(let y=sy;y<sy+h;y++)for(let x=sx;x<sx+w;x++){indices.push(4*(y*view.width+x));points.push(s.kind==="optical"?s.point(x,y):x);}
   if(s.kind!=="optical"){
    if(gpu&&s.kind!=="mask"&&!appearanceGPU)appearanceGPU=await createNativeAppearanceEvaluator();
    for(let i=0;i<indices.length;i+=4096){
     const idx=indices.slice(i,i+4096),pts=points.slice(i,i+4096),dest=idx.map(k=>Array.from(output.subarray(k,k+4)));
     let queries;
     if(s.kind==="mask"){
      queries=pts.map((x,j)=>({kind:"blendIn",source:[0,0,0,s.mask(x)],destination:dest[j],destination1:[0,0,0,0],covered:true}));
     }else{
      const q=pts.map((x,j)=>s.kind==="highlight"?s.query(x):s.query(dest[j].map(decodeBinary16),Array.from(original.subarray(idx[j],idx[j]+4),decodeBinary16)));
      const v=appearanceGPU?await appearanceGPU.evaluate(q):q.map(t=>t.kind==="highlight"?keyFillHighlight(t):{rgba:vibrantColorMatrix(t),discarded:false});
      if(s.kind!=="highlight"){
       v.forEach((r,j)=>output.set(r.rgba.map(binary16Bits),idx[j]));continue;
      }
      queries=v.map((r,j)=>({kind:"blendOver",source:r.rgba.map(binary16Bits),destination:dest[j],destination1:[0,0,0,0],covered:!r.discarded}));
     }
     const result=gpu?await gpu.evaluate(queries):queries.map(q=>nativeFiniteBlend(q.kind==="blendIn"?"in":"over",q.source,q.destination,q.destination1,q.covered));
     result.forEach((r,j)=>output.set(r.color0,idx[j]));
    }
   }else{
    const resource=resources[s.sourceIndex];
    let mip=s.base?await capture(AirMipSource.fromHalfWords([{width:view.width,height:view.height,words:output}]),s.base):mips.get(resource);
    if(!mip){mip=await capture(resource,[0,0]);mips.set(resource,mip);}
    let optics=s.base?null:evaluators.get(resource);
    if(gpu&&!optics){optics=await createAirOpticsEvaluator(mip);if(!s.base)evaluators.set(resource,optics);}
    try{
     for(let i=0;i<points.length;i+=4096){
      const pts=points.slice(i,i+4096);
      const colors=optics?(await optics.evaluateBinding(pts,s.bound.bytes,s.route)).map(r=>r.rgba):pts.map(p=>s.foreground?evaluateAirForeground(p,s.bound.foreground,(uv,lod)=>mip.sample(uv,lod)):evaluateAirBackground(p,s.bound.uniforms,(uv,lod)=>mip.sample(uv,lod),s.bound.bleed,s.bound.finiteRefraction).rgba);
      const queries=colors.map((c,j)=>({kind:"blendOver",source:c.map(binary16Bits),destination:Array.from(output.subarray(indices[i+j],indices[i+j]+4)),destination1:[0,0,0,0],covered:true}));
      const result=gpu?await gpu.evaluate(queries):queries.map(q=>nativeFiniteBlend("over",q.source,q.destination,q.destination1));
      result.forEach((r,j)=>output.set(r.color0,indices[i+j]));
     }
    }finally{if(s.base)optics?.dispose();}
   }
   if(stageWords)stageWords.push(new Uint16Array(output));
  }
  return {rgba:Float32Array.from(output,decodeBinary16),backend:gpu?"gpu":"cpu",precision:plan,...(stageWords?{stageWords}:{})};
 }finally{for(const e of evaluators.values())e.dispose();appearanceGPU?.dispose();gpu?.dispose();}
}
export function renderAirFrame(surface,source,uniforms,viewport,options){
 if(options?.finiteSpatial!==undefined){
  if(uniforms!==null||options.capturedSdf!==undefined||options.tintProjection||options.bleed!==undefined||options.shadowOffset!==undefined)throw RangeError("Finite spatial stages own their explicit binding and mapping");
  return renderFiniteSpatialFrame(surface,source,viewport,options);
 }
 return renderAirUnionFrame([surface],0,source,uniforms,viewport,options);
}
export async function renderAirUnionFrame(group,spacing,source,uniforms,viewport,{sourceRect,backend="auto",shadowOffset=uniforms?.shadowOffset??[0,0],bleed=null,tintProjection=false,capturedSdf=undefined,[rawFrameBinding]:rawBinding=null,[controlExecution]:execution=null,[controlAirSidecar]:sidecar=null,[controlAirPaintPlan]:paint=null,[controlAirMemo]:memoAllowed=false}={}){
 if(!Array.isArray(group)||!group.length||!Number.isFinite(spacing)||spacing<0||group.some(s=>!(s?.glass instanceof Glass)||s.glass.style==="identity"))throw RangeError("Invalid AIR union geometry");
 if(!(source instanceof AirMipSource)||!finite(sourceRect)||sourceRect.length!==4||sourceRect[2]<=0||sourceRect[3]<=0||!finite(shadowOffset)||shadowOffset.length!==2||!["auto","cpu","gpu"].includes(backend))throw RangeError("Invalid explicit AIR frame");
 if(typeof tintProjection!=="boolean")throw RangeError("Invalid tint projection");
 const tintLayers=tintProjection?nativeContainerAppearancePlan(group).tints.map(t=>{
  if(!t.matrix)throw RangeError("Unqualified container tint matrix");
  return {members:group.filter((_,i)=>t.visible[i]),matrix:t.matrix};
 }):[];
 validateAirUniforms(uniforms);if(bleed!==null)validateAirBleed(bleed);
 const view=validateViewport(viewport),{width,height,origin,rate,samples}=view;
 const extent={origin:sourceRect.slice(0,2),step:sourceRect.slice(2)};
 let mapping=null,bounds=group,shift=shadowOffset;
 if(capturedSdf!==undefined){
  const {prefix,center,unitsPerPoint,ySign,fwidth}=capturedSdf;
  if(group.length!==1||tintProjection||!prefix||!finite(center)||center.length!==2||!Number.isFinite(unitsPerPoint)||unitsPerPoint<=0||![1,-1].includes(ySign)||!Number.isFinite(fwidth)||fwidth<0)throw RangeError("Invalid captured SDF frame mapping");
  const [hw,hh]=prefix.halfExtents.map(v=>v/unitsPerPoint),rect=[center[0]-hw,center[1]-hh,2*hw,2*hh];
  if(!finite(rect)||hw<=0||hh<=0)throw RangeError("Invalid captured SDF extents");
  bounds=[{rect}];shift=[shadowOffset[0]/unitsPerPoint,shadowOffset[1]/(unitsPerPoint*ySign)];
  mapping={prefix,center:[...center],unitsPerPoint,ySign,fwidth};
 }
 const shifted={...view,origin:view.origin.map((v,i)=>v+shift[i])};
 const plans=bounds.flatMap(s=>[precisionPlan(s,extent,view),precisionPlan(s,extent,shifted)]);
 const plan=plans.find(p=>p.route==="unsupported")??plans.find(p=>p.route==="cpu")??plans[0];
 if(plan.route==="unsupported"||backend==="gpu"&&plan.route!=="gpu")throw RangeError("AIR coordinate precision exhausted");
 const useGPU=backend!=="cpu"&&plan.route==="gpu"&&Boolean(globalThis.navigator?.gpu);
 if(backend==="gpu"&&!useGPU)throw new WebGPUUnavailableError();
 const out=new Float32Array(width*height*4),count=samples*samples;
 let gpu=null;
 if(useGPU)try{gpu=await (execution?execution.get("air",source,()=>createAirOpticsEvaluator(source,{reuse:true})):createAirOpticsEvaluator(source));}catch(e){if(backend!=="auto"||!(e instanceof WebGPUUnavailableError))throw e;}

 const sidecarJob=sidecar&&execution?Promise.resolve().then(()=>sidecar(gpu)).then(value=>({value}),error=>({error})):null;
 const sidecarResult=async()=>{if(!sidecarJob)return {};const r=await sidecarJob;if("error" in r)throw r.error;return {sidecar:r.value};};
 const [left,top,w,h]=sourceRect,geometry=(x,y)=>group.length===1?execution&&!group[0].path?controlOpticalField(group[0],x,y,field):field(group[0],x,y,{tolerance:plan.budget}):unionField(group,x,y,spacing,plan.budget);
 const appearance=(c,p,x,y)=>{
  if(!p.coverage||!tintLayers.length)return c;
  for(const t of tintLayers)c=projectContainerTint(c,unionField(t.members,x,y,spacing,plan.budget).distance,t.matrix);
  return c;
 };
 let batch=[],indices=[],positions=[];
 const accumulate=(i,c)=>{if(!c.every(Number.isFinite))throw Error("Nonfinite AIR frame");for(let k=0;k<4;k++)out[4*i+k]+=c[k]/count;};
 const flush=async()=>{if(!batch.length)return;const results=rawBinding===null?await gpu.evaluate(batch,uniforms,bleed):await gpu.evaluateBinding(batch,rawBinding.bytes,rawBinding.route);results.forEach((r,i)=>accumulate(indices[i],appearance(r.rgba,batch[i],...positions[i])));batch=[];indices=[];positions=[];};
 try{
  // Mounted generated controls consume only normalized RGBA. The canonical
  // coordinates and binary64 field are unchanged; pack point lanes directly.
  if(execution&&gpu&&typeof gpu[controlAirRows]==="function"&&group.length===1&&!group[0].path&&!mapping&&!tintLayers.length&&rawBinding===null&&samples===1){
   const size=width*height,surface=group[0];
   if(paint&&typeof gpu[controlAirPaintRows]==="function"&&size<=16384){
    const rows=new Float32Array(size*20),xs=Float64Array.from({length:width},(_,i)=>origin[0]+(i+.5)/rate),ys=Float64Array.from({length:height},(_,i)=>origin[1]+(i+.5)/rate);
    const axes=prepareControlOpticalAxes(surface,xs,ys,field),offsetAxes=shadowOffset[0]===0&&shadowOffset[1]===0?axes:prepareControlOpticalAxes(surface,xs.map(x=>x+shadowOffset[0]),ys.map(y=>y+shadowOffset[1]),field);
    const fill=paint.prepare(xs,ys);
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
     const i=y*width+x,px=xs[x],py=ys[y],off=i*20;
     let d;
     if(axes)d=axes.write(x,y,rows,off+2);
     else{const g=geometry(px,py),normal=g.opticalNormal??g.gradient??[0,0];d=g.distance;rows[off+2]=normal[0];rows[off+3]=normal[1];}
     const sd=shadowOffset[0]===0&&shadowOffset[1]===0?d:offsetAxes?offsetAxes.distance(x,y):controlOpticalDistance(surface,px+shadowOffset[0],py+shadowOffset[1],field);
     rows[off]=(px-left)/w;rows[off+1]=(py-top)/h;rows[off+4]=d;rows[off+5]=sd;rows[off+6]=Number(d<=0);rows[off+7]=1;
     fill(i,x,y,px,py,rows,off+8);
    }
    const rgba=await gpu[controlAirPaintRows](rows,uniforms,bleed,paint.templates);
    return {rgba,backend:"gpu",precision:plan,painted:true,...await sidecarResult()};
   }
   const computePlane=async(overlap=null)=>{
   const discardScale=gpu[controlAirDiscardScale]?.(uniforms,bleed)??0;
   const threshold=discardScale?2.25/discardScale:Infinity;
   const face=discardScale?controlOpticalGrid(surface,view):null,shadow=discardScale?controlOpticalGrid(surface,view,threshold,shadowOffset):null;
   // Both coordinate axes are monotone, so finite Float32 endpoint UVs
   // admit every intermediate coordinate, including omitted positive zeros.
   for(const u of [(origin[0]+.5/rate-left)/w,(origin[0]+(width-.5)/rate-left)/w,(origin[1]+.5/rate-top)/h,(origin[1]+(height-.5)/rate-top)/h])if(!Number.isFinite(Math.fround(u)))throw RangeError("AIR f32 transport domain");
   const capacity=Math.min(size,32768),rows=new Float32Array(capacity*8),indices=new Uint32Array(capacity);
   let used=0;
   const flushPacked=async()=>{
    if(!used)return;
    const rgba=await gpu[controlAirRows](rows.subarray(0,used*8),uniforms,bleed);
    for(let j=0;j<used;j++)for(let c=0;c<4;c++)out[indices[j]*4+c]+=rgba[j*4+c];
    used=0;
   };
   const bounded=face&&shadow;
   const xs=Float64Array.from({length:width},(_,i)=>origin[0]+(i+.5)/rate),ys=Float64Array.from({length:height},(_,i)=>origin[1]+(i+.5)/rate);
   const axes=prepareControlOpticalAxes(surface,xs,ys,field);
   const offsetAxes=shadowOffset[0]===0&&shadowOffset[1]===0?axes:prepareControlOpticalAxes(surface,xs.map(x=>x+shadowOffset[0]),ys.map(y=>y+shadowOffset[1]),field);
   const y0=bounded?Math.min(face[1],shadow[1]):0,y1=bounded?Math.max(face[3],shadow[3]):height;
   for(let y=y0;y<y1;y++){
    const fy=bounded&&y>=face[1]&&y<face[3],sy=bounded&&y>=shadow[1]&&y<shadow[3];
    if(bounded&&!fy&&!sy)continue;
    const x0=bounded?Math.min(fy?face[0]:width,sy?shadow[0]:width):0,x1=bounded?Math.max(fy?face[2]:0,sy?shadow[2]:0):width;
    const py=ys[y],v=(py-top)/h;
    for(let x=x0;x<x1;x++){
     if(overlap&&y>=overlap[1]&&y<overlap[3]&&x>=overlap[0]&&x<overlap[2])continue;
     if(bounded&&!(fy&&x>=face[0]&&x<face[2])&&!(sy&&x>=shadow[0]&&x<shadow[2]))continue;
     const i=y*width+x,px=xs[x],u=(px-left)/w;
     if(!bounded&&discardScale&&controlOpticalOutside(surface,px,py)&&controlOpticalOutside(surface,px+shadowOffset[0],py+shadowOffset[1],threshold))continue;
     const off=used*8;let d;
     if(axes)d=axes.write(x,y,rows,off+2);
     else{const g=geometry(px,py),normal=g.opticalNormal??g.gradient??[0,0];d=g.distance;rows[off+2]=normal[0];rows[off+3]=normal[1];}
     const sd=shadowOffset[0]===0&&shadowOffset[1]===0?d:offsetAxes?offsetAxes.distance(x,y):controlOpticalDistance(surface,px+shadowOffset[0],py+shadowOffset[1],field);
     rows[off]=u;rows[off+1]=v;rows[off+4]=d;rows[off+5]=sd;rows[off+6]=Number(d<=0);rows[off+7]=1;indices[used++]=i;
     if(used===capacity)await flushPacked();
    }
   }
   await flushPacked();
   return out;
   };
   const key=memoAllowed&&surface.geometry.nativeMode===4&&surface.geometry.renderMode!==6?controlExactKey([surface.rect,surface.geometry,sourceRect,shadowOffset,uniforms,bleed]):null;
   const rgba=key===null?await computePlane():await execution.memoOpticalPlane(gpu,key,view,out,computePlane);
   return {rgba,backend:"gpu",precision:plan,...await sidecarResult()};
  }
  for(let y=0;y<height;y++)for(let x=0;x<width;x++)for(let sy=0;sy<samples;sy++)for(let sx=0;sx<samples;sx++){
   const px=origin[0]+(x+(sx+.5)/samples)/rate,py=origin[1]+(y+(sy+.5)/samples)/rate,uv=[(px-left)/w,(py-top)/h];
   let p;
   if(mapping){
    const {prefix,center,unitsPerPoint,ySign,fwidth}=mapping;
    p=nativeSdfAirPoint(prefix,{position:[(px-center[0])*unitsPerPoint,(py-center[1])*unitsPerPoint*ySign],uv,fwidth,shadowOffset});
   }else{
    const g=geometry(px,py),sd=shadowOffset[0]===0&&shadowOffset[1]===0?g.distance:geometry(px+shadowOffset[0],py+shadowOffset[1]).distance;
    p={uv,normal:g.opticalNormal??g.gradient??[0,0],distance:g.distance,shadowDistance:sd,coverage:Number(g.distance<=0),shadowShapeOpacity:1};
   }
   const i=y*width+x;
   if(gpu){batch.push(p);indices.push(i);positions.push([px,py]);if(batch.length===4096)await flush();}
   else accumulate(i,appearance(evaluateAirBackground(p,uniforms,(uv,lod)=>source.sample(uv,lod),bleed).rgba,p,px,py));
  }
  if(gpu)await flush();
  return {rgba:out,backend:gpu?"gpu":"cpu",precision:plan,...await sidecarResult()};
 }finally{if(sidecarJob)await sidecarJob;if(!execution)gpu?.dispose();}
}

/** Portable source-over composition at each final subsample, not native z-order inference. */
function compositeGroups(groups,scene,x,y,spacing,state){
 let rgb=[0,0,0],alpha=0;
 for(const group of groups){
  const c=group.length===1?sample(group[0],scene,x,y,state):sampleUnion(group,scene,x,y,{spacing,state,nativeBatch:true});
  rgb=rgb.map((v,i)=>c[i]*c[3]+v*(1-c[3]));alpha=c[3]+alpha*(1-c[3]);
 }
 return alpha?[...rgb.map(v=>v/alpha),alpha]:[0,0,0,0];
}
export function sampleContainer(container,scene,x,y,state={}){
 if(!(container instanceof GlassEffectContainer))throw TypeError("Glass container required");
 return compositeGroups(container.batches(),scene,x,y,container.spacing,state);
}
export function renderContainerReference(container,scene,viewport,state={}){
 if(!(container instanceof GlassEffectContainer)||!(scene instanceof ContinuousScene))throw TypeError("Glass container and scene required");
 const groups=container.batches(),options={samples:4,...viewport},view=validateViewport(options);
 if(!groups.length)return new Float32Array(view.width*view.height*4);
 const plans=groups.flat().map(s=>precisionPlan(s,scene,options));
 if(plans.some(p=>p.route==="unsupported"))throw RangeError("Coordinate precision exhausted");
 return renderCPU(groups[0][0],scene,options,state,(_s,b,x,y,o)=>compositeGroups(groups,b,x,y,container.spacing,o),{...plans[0],route:"cpu",budget:Math.min(...plans.map(p=>p.budget))});
}
// GPU evaluates each group's original field at each final subsample. Composite
// before downsampling; averaging layers separately would corrupt overlap coverage.
export async function renderContainer(container,scene,viewport,state={}, {backend="auto"}={}){
 if(!(container instanceof GlassEffectContainer)||!(scene instanceof ContinuousScene)||!["auto","cpu","gpu"].includes(backend))throw TypeError("Invalid container frame");
 const options={samples:4,...viewport},view=validateViewport(options),groups=container.batches();
 if(!groups.length)return new Float32Array(view.width*view.height*4);
 const plans=groups.flat().map(s=>precisionPlan(s,scene,options));
 if(plans.some(p=>p.route==="unsupported"))throw RangeError("Coordinate precision exhausted");
 const subPlans=groups.flat().map(s=>precisionPlan(s,scene,{...options,width:1,height:1,density:view.density*view.samples,samples:1}));
 if(backend==="cpu"||backend==="auto"&&(!globalThis.navigator?.gpu||plans.some(p=>p.route!=="gpu")||subPlans.some(p=>p.route!=="gpu")))return renderContainerReference(container,scene,options,state);
 if(plans.some(p=>p.route!=="gpu")||subPlans.some(p=>p.route!=="gpu"))throw RangeError("Container GPU precision exhausted");
 const n=view.samples,sw=view.width*n,sh=view.height*n;
 // Bounded strips of actual final samples, never an optical field cache.
 const output=new Float32Array(view.width*view.height*4),strip=Math.max(n,Math.floor(262144/sw/n)*n);
 try{for(let y=0;y<sh;y+=strip){
  const h=Math.min(strip,sh-y),sub={width:sw,height:h,origin:[view.origin[0],view.origin[1]+y/(view.rate*n)],density:view.density*n,magnification:view.magnification,samples:1};
  const stripPlans=groups.flat().map(s=>precisionPlan(s,scene,sub));
  if(stripPlans.some(p=>p.route==="unsupported"))throw RangeError("Coordinate precision exhausted");
  if(stripPlans.some(p=>p.route!=="gpu")){
   if(backend==="auto")return renderContainerReference(container,scene,options,state);
   throw RangeError("Container GPU precision exhausted");
  }
  const accum=new Float32Array(sw*h*4);
  for(const group of groups){
   const v=group.length===1?await render(group[0],scene,sub,state,{backend:"gpu"}):await renderUnion(group,scene,sub,{spacing:container.spacing,state,backend:"gpu",nativeBatch:true});
   for(let k=0;k<v.length;k+=4){const inv=1-v[k+3];for(let c=0;c<4;c++)accum[k+c]=v[k+c]+accum[k+c]*inv;}
  }
  for(let j=0;j<h;j++)for(let i=0;i<sw;i++){
   const a=(j*sw+i)*4,b=(Math.floor((j+y)/n)*view.width+Math.floor(i/n))*4;
   for(let c=0;c<4;c++)output[b+c]+=accum[a+c]/(n*n);
  }
 }
 }catch(e){if(backend==="auto"&&(e instanceof WebGPUUnavailableError||String(e.message).includes("Unresolved vector path sample")))return renderContainerReference(container,scene,options,state);throw e;}
 return output;
}
export class GlassEffectContainerView extends GlassEffectContainer {
 constructor({spacing=0,contentView=null}={}){if(spacing===null)throw RangeError("Invalid AppKit spacing");super({spacing});this.contentView=contentView;}
 addView(view){if(!view?.surface)throw TypeError("Glass view descriptor required");return this.add(view.surface);}
}
export function rebaseContainer(container,scene,viewport,state={},options={}){
 if(!(container instanceof GlassEffectContainer))throw TypeError("Glass container required");
 const local=new GlassEffectContainer({spacing:container.spacing});let frame=null,activeState=null;
 for(const surface of container.surfaces){frame=rebaseFrame(surface,scene,viewport,state,options);local.add(frame.surface);if(surface.glass.isInteractive)activeState=frame.state;}
 if(!frame){const anchor=options.anchor??viewport.origin??[0,0],offset=options.originOffset??[0,0];const relative=(p)=>p.map((v,i)=>v-anchor[i]);return {container:local,scene:scene.withOrigin(relative(scene.origin)),viewport:{...viewport,origin:relative(viewport.origin??[0,0]).map((v,i)=>v+offset[i])},state};}
 return Object.freeze({container:local,scene:frame.scene,viewport:frame.viewport,state:activeState??frame.state});
}

export {nativeFirstSuccessor,nativeSecondSuccessor,nativeFiniteBlend} from "./compositor.mjs";

export {nativeButtonAppearance,nativeButtonState} from "./native-interaction.mjs";
export {vibrantColorMatrix,buttonVibrantLayer,tintVibrantLayer,keyFillHighlight} from "./native-appearance.mjs";
export {createNativeAppearanceEvaluator} from "./native-appearance-gpu.mjs";
export {createNativeCompositorEvaluator} from "./native-compositor-gpu.mjs";



export {nativePublicBlitBGRA8Downsample,nativePublicBlitBGRA8SRGBDownsample,nativePublicBlitXRDownsample,NativeEncodedMipTexture} from "./bgra8-sampler.mjs";

export {nativeMaterialScalars,nativeAppKitInactiveMaterial,nativeMaterialBlurChain,nativeBindMaterialBlurWord} from "./public-scalars.mjs";

export {createNativeBindingEvaluatorV1} from "./native-compositor-gpu.mjs";

export {normalizeOwnedEDRTarget,nativeReferenceWhiteToneMap,createReferenceWhiteToneMapEvaluator} from "./native-display-edr.mjs";

export {evaluateSampledSdfBackgroundV1} from "./sampled-sdf-background-v1.mjs";

export {evaluateSampledSdfForegroundV1} from "./sampled-sdf-foreground-v1.mjs";

export {createExplicitSdfImageEvaluatorV1} from "./sampled-sdf-image-gpu-v1.mjs";

export {planSampledControlAssemblyV1,resolveSampledControlBackgroundBindingV1} from "./sampled-control-assembly-v1.mjs";
export {planHiddenControlMaterialV1,constructResolvedSampledBackgroundV1,constructHiddenSampledControlBindingV1} from "./hidden-control-material-v1.mjs";
export {planSampledControlAssemblyV2} from "./sampled-control-allocation-v2.mjs";
export {planSampledControlMeshV1} from "./sampled-control-mesh-v1.mjs";
export {createSampledControlMeshEvaluatorV1} from "./sampled-control-mesh-gpu-v1.mjs";
export {explicitHalfStorageTruncationV1} from "./explicit-storage-truncation-v1.mjs";
export {tryConstantHalfStorageBlockV1} from "./constant-half-storage-block-v1.mjs";

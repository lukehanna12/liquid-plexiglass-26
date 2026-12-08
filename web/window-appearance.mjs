// Target 25F80/M2 owned-window observations; see docs/INACTIVE_WINDOW.md.
// Native endpoints are distinct from portable source mapping and host scheduling.
import {Glass,nativeFaceMatrix,renderAirFrame} from "./api-core.mjs";
import {decodeFaceHalfRows} from "./dashboard-glass-material.js";
import {nativePublicBlurRadius,observedBlurWord,publicFilterScalars,nativeMaterialScalars} from "./public-scalars.mjs";
import {validateAirUniforms,validateAirBleed} from "./air-optics.mjs";
import {validateViewport,MAX_FINAL_SAMPLES,MAX_OUTPUT_PIXELS} from "./precision.mjs";
import {decodeAirBackgroundUniforms} from "./air-uniforms.mjs";
import {vibrantColorMatrix} from "./native-appearance.mjs";
import {nativeStaticTintGraph} from "./native-tint.mjs";
import {nativeBackdropFace,resolvedMaterialColor} from "./backdrop-feedback.mjs";
import {resolveWindowMaterialBinding,windowAppearanceBytes} from "./native-filter.mjs";
const unit=x=>Number.isFinite(x)&&x>=0&&x<=1;
const vec=(x,n)=>Array.isArray(x)&&x.length===n&&x.every(Number.isFinite);
const freeze=o=>Object.freeze(o);
const copy=u=>freeze({...u,...Object.fromEntries(Object.entries(u).filter(([,v])=>Array.isArray(v)).map(([k,v])=>[k,freeze(v.slice())]))});
const validateStyle=(style,scheme,size)=>{
 if(!["regular","clear"].includes(style)||!["dark","light"].includes(scheme)||!vec(size,2)||size.some(v=>v<=0))throw RangeError("Invalid window glass material");
};
// Exact observed CAFilter endpoint scalar profiles. Selection outside the
// measured backdrop/geometry controls is a portable default, not native feedback.
export function inactiveWindowProfile({style,scheme,size,face=null}={}){
 validateStyle(style,scheme,size);
 const dark=scheme==="dark",regular=style==="regular",compact=Math.min(...size)<64.5;
 let black,white,alpha,fill;
 if(!regular){[black,white,alpha]=dark?[.05,.8,.05]:[.2,.95,.1];fill=alpha;}
 else if(compact){[black,white,alpha]=dark?[.3999999761581421,.9,.4285714328289032]:[.3,.9,.5];fill=dark?0:alpha;}
 else{[black,white,alpha]=dark?[.2,.6,.35]:[.5,.95,.35];fill=dark?0:alpha;}
 const operands=face??{white:Math.fround(white),black:Math.fround(black),saturation:1,premultipliedFill:[fill,fill,fill,alpha].map(Math.fround)};
 const rows=decodeFaceHalfRows(nativeFaceMatrix(operands).nativeFaceBinding);
 return freeze({style,scheme,blurRadius:nativePublicBlurRadius(style,...size),face:copy(operands),faceRows:freeze(rows.slice()),vibrancyOpacity:0,
  scope:face===null?"Measured endpoint profiles; geometry/backdrop selection outside witnesses is portable":"Explicit host-resolved face; native constructor, no adaptive selection inferred"});
}
function sourceExtent(rect){
 if(!vec(rect,4)||rect[2]<=0||rect[3]<=0||![1/rect[2],1/rect[3]].every(x=>Number.isFinite(x)&&x>0))throw RangeError("Invalid logical source extent");
 return rect;
}
// Existing public inner geometry, native inactive optical switches, and explicit
// host-resolved face/ABI override. No output density enters material selection.
export function inactiveWindowUniforms(surface,{sourceRect,active=null,face=null,selectedSurfaceScale=.25,transformScale=1,edr=active?.edr??1,complex=true}={}){
 if(!surface?.glass||!vec(surface.rect,4))throw RangeError("Invalid window glass geometry");
 const {style,scheme}=surface.glass,size=surface.rect.slice(2),r=sourceExtent(sourceRect),profile=inactiveWindowProfile({style,scheme,size,face});
 if(!Number.isFinite(selectedSurfaceScale)||selectedSurfaceScale<=0||selectedSurfaceScale>1||!Number.isFinite(transformScale)||transformScale<=0||typeof complex!=="boolean"||!Number.isFinite(edr)||edr<0)throw RangeError("Invalid resolved window optical context");
 if(active!==null)validateAirUniforms(active);
 const f=publicFilterScalars(style,...size,{selectedSurfaceScale,transformScale});
 // ASSUMED: standalone host map and extension of the observed complex branch; a supplied resolved
 // active binding retains its displacement/inner geometry unless host overrides.
 // Disabled lanes are finite neutral operands, not measured private ABI words.
 const u={displacementMatrix:active?.displacementMatrix??[1/r[2],0,0,-1/r[3]],innerAmount:active?.innerAmount??Math.fround(f.innerAmount),innerHeight:active?.innerHeight??1/Math.fround(1/f.innerHeight),
  outerAmount:0,outerHeight:1,outerStart:0,outerEnd:0,blurWord:observedBlurWord(profile.blurRadius,transformScale,selectedSurfaceScale),
  shadowAmount:0,shadowHeight:1,shadowOffset:[0,0],shadowBlurWord:0,shadowCoverageScale:0,faceRows:profile.faceRows,shadowRows:Array(12).fill(0),shadowFaceOpacity:0,shadowBaseAlpha:0,
  blurWeights:[1,0,0,0],blurDistances:[0,0,0,0],faceOpacity:1,shadowDistanceOffset:0,shadowOpacity:0,outerOpacity:0,
  holdingOpacity:0,holdingStart:0,holdingEnd:0,holdingWhite:1,clampLimit:1,preserveHue:false,complex,edr};
 return copy(validateAirUniforms(u));
}
// Native graph state switches after owned host event delivery. Host tells us
// when its appearance transaction commits; no guessed milliseconds or easing.
export function windowActivationState(active=true){
 if(typeof active!=="boolean")throw RangeError("Invalid window activation");
 return freeze({requestedActive:active,committedActive:active,revision:0});
}
function activation(s){
 if(!s||typeof s.requestedActive!=="boolean"||typeof s.committedActive!=="boolean"||!Number.isSafeInteger(s.revision)||s.revision<0)throw RangeError("Invalid window activation state");
 return s;
}
export function requestWindowActivation(state,active){
 const s=activation(state);
 if(typeof active!=="boolean")throw RangeError("Invalid window activation");
 if(s.requestedActive===active)return freeze({...s});
 if(s.revision===Number.MAX_SAFE_INTEGER)throw RangeError("Window revision exhausted");
 return freeze({...s,requestedActive:active,revision:s.revision+1});
}
export function commitWindowActivation(state,revision){
 const s=activation(state);
 if(!Number.isSafeInteger(revision)||revision<0||revision>s.revision)throw RangeError("Invalid window commit revision");
 return freeze({...s,committedActive:revision===s.revision?s.requestedActive:s.committedActive});
}
// Optional authored interpolation, not a recovered WindowServer animation.
// Continuous premultiplied endpoint mixture, evaluated on the same final samples.
export function windowAppearanceWeight(fromActive,toActive,progress){
 if(typeof fromActive!=="boolean"||typeof toActive!=="boolean"||!unit(progress))throw RangeError("Invalid window appearance progress");
 const a=Number(!fromActive),b=Number(!toActive);return a+(b-a)*progress;
}
// Exact observed base vibrancy matrix and visibility; tint fallback uses the
// existing measured static graph. Arbitrary tint hue/masks/order are host inputs.
export function windowGlassForeground({style,scheme,active,tintOpacity=null,tintMatrix=null,surface=null}={}){
 if(typeof active!=="boolean")throw RangeError("Invalid window foreground activation");
 if(surface!==null){
  // A host-confirmed inactive public descriptor can supply its own tint alpha.
  // Do not silently select the neutral inactive graph for an active hue.
  if(active||style!==undefined||scheme!==undefined||tintOpacity!==null||tintMatrix!==null||
    !(surface?.glass instanceof Glass)||surface.glass.isInteractive||surface.shape!=="capsule"||
    surface.rect[2]!==128||surface.rect[3]!==84||surface.path||surface.blurContext||surface.union!==null)
   throw RangeError("Unqualified inactive foreground descriptor");
  ({style,scheme}=surface.glass);
  tintOpacity=surface.glass.hasTint?surface.glass.rgba[3]:null;
 }
 const graph=nativeStaticTintGraph({style,scheme,opacity:tintOpacity});
 if(tintMatrix!==null&&(!vec(tintMatrix,20)||tintOpacity===null))throw RangeError("Invalid resolved tint matrix");
 return freeze({vibrancy:graph.vibrancy,vibrancyOpacity:Number(active),tintMatrix:tintMatrix===null?graph.tintMatrix:freeze(tintMatrix.slice()),
  scope:surface===null?"Observed base vibrancy visibility and static graph; active/adaptive tint and actual masks/order are host-resolved":"Observed inactive 128x84 capsule descriptor-to-matrix selection; sampled backdrop, coverage and executed composition remain host-resolved"});
}
export async function renderInactiveWindowFrame(surface,source,viewport,options){
 const {sourceRect,backend="auto",inactive=null,inactiveBleed=null}=options??{};
 sourceExtent(sourceRect);
 const u=inactive===null?inactiveWindowUniforms(surface,options):copy(validateAirUniforms(inactive));
 const b=inactiveBleed===null?null:copy(validateAirBleed(inactiveBleed));
 return renderAirFrame(surface,source,u,validateViewport(viewport),{sourceRect:sourceRect.slice(),backend,bleed:b});
}
export async function renderWindowGlassFrame(surface,source,viewport,options){
 const {sourceRect,backend="auto",active,inactive=null,activeBleed=null,inactiveBleed=null,inactiveWeight=0}=options??{};
 if(!unit(inactiveWeight))throw RangeError("Invalid inactive weight");
 // Snapshot both validated bindings before asynchronous work. Fully resolved
 // native endpoints may be passed verbatim, bypassing all portable defaults.
 const a=copy(validateAirUniforms(active)),b=inactive===null?inactiveWindowUniforms(surface,{...options,active:a}):copy(validateAirUniforms(inactive));
 sourceExtent(sourceRect);
 const ab=activeBleed===null?null:copy(validateAirBleed(activeBleed)),ib=inactiveBleed===null?null:copy(validateAirBleed(inactiveBleed));
 const rect=sourceRect.slice(),view=validateViewport(viewport);
 const run=(u,bleed,route=backend)=>renderAirFrame(surface,source,u,view,{sourceRect:rect,backend:route,bleed});
 if(inactiveWeight===0)return run(a,ab);
 if(inactiveWeight===1)return run(b,ib);
 // Linear premultiplied mixing commutes with final sample integration; never
 // reuses, scales or interpolates a pre-rendered optical raster. Two fresh passes
 // are bounded by the same aggregate sample ceiling as a single ordinary frame.
 const v=validateViewport(viewport);
 if(v.width*v.height*2>MAX_OUTPUT_PIXELS||v.width*v.height*v.samples*v.samples*2>MAX_FINAL_SAMPLES)throw RangeError("Window transition sample budget exceeded");
 const first=await run(a,ab),second=await run(b,ib,first.backend);
 for(let i=0;i<first.rgba.length;i++)first.rgba[i]=first.rgba[i]*(1-inactiveWeight)+second.rgba[i]*inactiveWeight;
 return first;
}

// Exact central 264-byte binding captures, independently retained in evidence.
const WINDOW_CAPTURE=freeze({
 "clear-dark-false":"0000f0420000c04100000000000000000000803f00000000000000000000803f000000000000803f0000c041000000000000003b0000000000000000000080bb000040c27b096d3d000000000000807f000080bf000000bf0000004000000000000000000000807f0000f0415555553d00000000000000c1000000000000807f323b70b15fa43d2e76aa3e3a65a43d2e78aa6fb1763b3d2efc3b70b962ac003a76b22a3864ac003a77b26fb9873c003a2b3c1fb09da20000e6a89c3baba20000e8a81eb0453c000000000000cdcccc3d003c0000000000000000000000000000003c00000000003c003c0000000000000000000000000000003c0000003c0000003c000000000000",
 "clear-dark-true":"0000f0420000c04100000000000000000000803f00000000000000000000803f000000000000803f0000c041000000000000803b0000000000000000000000bc000040c27b096d3d9a991941abaa2a3e000080bf000000bfcdcc4c3f00000000000000000000807f0000f0415555553d00000000000000c1000000000000807f413c7421c214cd2c8b1a483c5714cd2c6b1a85213f3ccd2cfc3b70b962ac003a76b22a3864ac003a77b26fb9873c003a983b83af06a2000076a8ef3a13a2000078a881afc73b000000000000ec51383e003c0038000000b800ce00bc00000000003c00000000003c003c0000000000000000003c00bc00b8a03c0000c33b0000003c000000000000",
 "clear-light-false":"0000f0420000c04100000000000000000000803f00000000000000000000803f000000000000803f0000c041000000000000003b0000000000000000000080bb000040c27b096d3d000000000000807f000080bf000000bf0000004000000000000000000000807f0000f0415555553d00000000000000c1000000000000807fd13a27b124a47b341faaea392aa47b3421aa26b1123b7b34fc3b70b962ac003a76b22a3864ac003a77b26fb9873c003a2b3c1fb09da20000e6a89c3baba20000e8a81eb0453c000000000000cdcccc3d003c0000000000000000000000000000003c00000000003c003c0000000000000000000000000000003c0000003c0000003c000000000000",
 "clear-light-true":"0000f0420000c04100000000000000000000803f00000000000000000000803f000000000000803f0000c041000000000000803b0000000000000000000000bc000040c27b096d3d9a991941abaa2a3e000080bf000000bfcdcc4c3f00000000000000000000807f0000f0415555553d00000000000000c1000000000000807f413c7421c214cd2c8b1a483c5714cd2c6b1a85213f3ccd2cfc3b70b962ac003a76b22a3864ac003a77b26fb9873c003a983b83af06a2000076a8ef3a13a2000078a881afc73b000000000000ec51383e003c0038000000b800ce00bc00000000003c00000000003c003c0000000000000000003c00bc00b8a03c0000c33b0000003c000000000000",
 "regular-dark-false":"0000f0420000c04100000000000000000000803f00000000000000000000803f000000000000803f0000c041000000000000003b0000000000000000000080bb9a9919c2abaaaa3d000000000000807f000080bf000000bfcdcc4c3f00000000666686413dcf733d0000f0415555553d00000000000000c1000000000000807f3c3926b527a8cd2c1faeda3629a8cd2c20ae26b5bd39cd2c263bb9b59ca80000ceae2439a0a80000ceaeb9b5b63b0000263bb9b59ca80000ceae2439a0a80000ceaeb9b5b63b00000000000000000000003c0000000000000000000000000000003c00000000003c00bc003c000000000000000000000000003c0000003c0000003c000000000000",
 "regular-dark-true":"0000f0420000c04100000000000000000000803f00000000000000000000803f000000000000803f0000c041000000000000003b0000000000000000000080bb9a9919c2abaaaa3d9a991941abaa2a3e000080bf000000bf8988083f00000000666686413dcf733d0000f0415555553d00000000000000c100000000abaa2a3d2c3994b580a8cd2ca2ae6c3682a8cd2ca3ae94b5b839cd2c263bb9b59ca80000ceae2439a0a80000ceaeb9b5b63b0000943a44b53ea8000042aeba3841a8000043ae43b5183b0000000000000ad7a33d003c0038000000b800ce00bc00000000003c00000000003c00bc003c00006636cd34003c00bc00b8003c0000c33b0000003c000000000000",
 "regular-light-false":"0000f0420000c04100000000000000000000803f00000000000000000000803f000000000000803f0000c041000000000000003b0000000000000000000080bb9a9919c2abaaaa3d000000000000807f000080bf000000bfcdcc4c3f00000000666686413dcf733d0000f0415555553d00000000000000c1000000000000807f523794b060a3333971a9b63566a3333972a994b0c5373339bb3b4bba14ad333b7cb39d3616ad333b7cb34bba7b3c333bb53c9cb653a90000dbaf173b57a90000ddaf9bb6083d000000000000d96d8e3e003c0000000000000000000000000000003c00000000003c003c0000000000000000000000000000003c0000003c0000003c000000000000",
 "regular-light-true":"0000f0420000c04100000000000000000000803f00000000000000000000803f000000000000803f0000c041000000000000003b0000000000000000000080bb9a9919c2abaaaa3d9a991941abaa2a3e000080bf000000bf8988083f00000000666686413dcf733d0000f0415555553d00000000000000c100000000abaa2a3d523794b060a3663971a9b63566a3663972a994b0c5376639bb3b4bba14ad333b7cb39d3616ad333b7cb34bba7b3c333b2f3ce0b5bca80000fcae4e3ac0a80000fdaee0b5793c0000000000009c63b73e003c0038000000b800ce00bc00000000003c00000000003c003c000000000038cd34003c00bc00b8003c0000c33b0000003c000000000000",
});
/** Original captured operands; optional host logical remap is explicitly portable. */
export function nativeWindowCapturedBinding({style,scheme,active,sourceRect=null,edr=1}={}){
 validateStyle(style,scheme,[240,48]);
 if(typeof active!=="boolean")throw RangeError("Invalid captured window state");
 const hex=WINDOW_CAPTURE[style+"-"+scheme+"-"+active],raw=()=>Uint8Array.from(hex.match(/../g),v=>parseInt(v,16));
 const bytes=raw(),d=new DataView(bytes.buffer,48);
 if(d.getUint16(180,true)===0&&!Number.isFinite(d.getFloat32(52,true)))d.setFloat32(52,1,true);
 if(d.getUint16(190,true)===0&&!Number.isFinite(d.getFloat32(76,true)))d.setFloat32(76,0,true);
 const binding=decodeAirBackgroundUniforms(bytes,{layout:"sdf264",edr});
 const r=sourceRect===null?null:sourceExtent(sourceRect);
 const u=r===null?binding.uniforms:copy({...binding.uniforms,displacementMatrix:[1/r[2],0,0,-1/r[3]]});
 return freeze({get bytes(){return raw();},uniforms:u,bleed:binding.bleed,size:freeze([240,48]),style,scheme,active,scope:"Exact owned native central binding; only dead singular lanes normalized; optional host source remapping is portable"});
}

// Host supplies original mask coverage, sampled/destination colors and clamp
// policy. The same query can be passed to createNativeAppearanceEvaluator.
export function windowGlassForegroundQuery(appearance,layer,operands){
 if(!appearance||!["tint","vibrancy"].includes(layer)||!operands||!unit(operands.sourceAlpha))throw RangeError("Invalid window foreground query");
 const m=layer==="tint"?appearance.tintMatrix:appearance.vibrancy;
 const opacity=layer==="tint"?1:appearance.vibrancyOpacity;
 if(!unit(opacity))throw RangeError("Invalid window foreground opacity");
 if(m===null||opacity===0)return null;
 if(!vec(m,20))throw RangeError("Invalid window foreground matrix");
 const q={...operands,kind:"vibrant",matrix:m.slice(),sourceAlpha:operands.sourceAlpha*opacity};
 vibrantColorMatrix(q); // same validation as the CPU/GPU appearance API
 return copy(q);
}
export function windowGlassForegroundLayer(appearance,layer,operands){
 const q=windowGlassForegroundQuery(appearance,layer,operands);
 return q===null?null:vibrantColorMatrix(q);
}

// Actual owned 2x observations: main-window material activity is distinct
// from key focus and the first responder. No fractional active inference.
function observedSelection(o){
 if(!o||!["appActive","frontmost","key","main","visible"].every(k=>typeof o[k]==="boolean")||
    !["dark","light"].includes(o.scheme)||o.displayScale!==2||o.appActive!==o.frontmost||
    o.key&&!o.main||o.main&&(!o.appActive||!o.visible))
  throw RangeError("Outside qualified owned window state");
 return freeze({active:o.appActive&&o.main&&o.visible,scheme:o.scheme});
}
function materialState(s){
 const valid=x=>x&&typeof x.active==="boolean"&&["dark","light"].includes(x.scheme);
 if(!s||!valid(s.requested)||!valid(s.committed)||!Number.isSafeInteger(s.revision)||s.revision<0||
    s.revision===0&&(s.requested.active!==s.committed.active||s.requested.scheme!==s.committed.scheme))
  throw RangeError("Invalid native window material revision");
 return s;
}
function snapshotMaterial(requested,committed,revision){
 return freeze({requested:freeze({active:requested.active,scheme:requested.scheme}),committed:freeze({active:committed.active,scheme:committed.scheme}),revision});
}
export function nativeWindowMaterialState(observation){
 const q=observedSelection(observation);return snapshotMaterial(q,q,0);
}
export function requestNativeWindowMaterial(state,observation){
 const s=materialState(state),q=observedSelection(observation);
 const change=q.active!==s.requested.active||q.scheme!==s.requested.scheme;
 if(change&&s.revision===Number.MAX_SAFE_INTEGER)throw RangeError("Window material revision exhausted");
 return snapshotMaterial(q,s.committed,s.revision+Number(change));
}
// Explicit host-observed graph commit boundary, not a guessed timing law.
export function commitNativeWindowMaterial(state,revision){
 const s=materialState(state);
 if(!Number.isSafeInteger(revision)||revision<0||revision>s.revision)throw RangeError("Invalid native window material commit");
 return snapshotMaterial(s.requested,revision===s.revision?s.requested:s.committed,s.revision);
}
export function nativeWindowStateScalars(state,style,minDimension,maxDimension){
 const q=materialState(state).committed;
 return nativeMaterialScalars(style,q.scheme,q.active?"active":"inactive",minDimension,maxDimension,2);
}
// Select the retained central binding only; explicit source remap/EDR and
// geometry remain the caller's responsibility. Not an automatic capture.
export function nativeWindowStateBinding(state,{style,size,sourceRect=null,edr=1}={}){
 const q=materialState(state).committed;
 if(!vec(size,2)||size[0]!==240||size[1]!==48)throw RangeError("Outside retained window binding geometry");
 return nativeWindowCapturedBinding({style,scheme:q.scheme,active:q.active,sourceRect,edr});
}
export function nativeWindowStateForeground(state,style){
 const q=materialState(state).committed;
 return windowGlassForeground({style,scheme:q.scheme,active:q.active});
}

// Explicit settled feedback input, not inferred from requested RGB, wall
// clock, focus, or a sampled notification-to-observation interval.
export function nativeWindowFaceClamp(white){
 const f=Math.fround;
 if(!Number.isFinite(white)||white<0||white>f(1.15))throw RangeError("Outside resolved window white domain");
 const w=f(white);
 return w<=1?1:Math.max(1,resolvedMaterialColor("srgb",[w,w,w,1]).linearRGBA[0]);
}
// Inactive compact Regular: bounded settled 2x controls at 48/52 points.
// Preserve the pre-existing path elsewhere; this is not a dynamic branch or
// arbitrary geometry producer. The qualified lattice is the observed domain.
function settledInactiveDarkFaceV3(dimension,q){
 return dimension===48&&[2,6,7,12,16,20,28].includes(q*32)||dimension===52&&[2,10,12,15,16,17,23].includes(q*32);
}
export function nativeWindowResolvedAppearance(state,{style,dimension,feedback=null}={}){
 const {active,scheme}=materialState(state).committed,f=Math.fround;
 if(!["clear","regular"].includes(style)||!Number.isFinite(dimension)||dimension<24||dimension>112||dimension>64&&dimension<64.5)throw RangeError("Outside observed window appearance geometry");
 const compact=style==="regular"&&dimension<=64;
 let branch=scheme,q=null,alpha=null,blackOverride=null;
 if(compact){
  if(!feedback||!unit(feedback.luminance)||!Number.isInteger(feedback.luminance*32))throw RangeError("Explicit settled compact feedback target required");
  q=feedback.luminance;
  if(feedback.freshMount===true&&feedback.branch===undefined)branch=q>=(scheme==="dark"?29/32:7/32)?"light":"dark";
  else if(["dark","light"].includes(feedback.branch)&&feedback.freshMount!==true)branch=feedback.branch;
  else throw RangeError("Explicit branch or settled fresh mount required");
  alpha=feedback.shadowFillAlpha??null;blackOverride=feedback.inactiveFaceBlack??null;
  const residual=!active&&branch==="dark"&&q===.5;
  const qualified=residual&&settledInactiveDarkFaceV3(dimension,q);
  if(residual?(blackOverride===null?!qualified:!unit(blackOverride)):blackOverride!==null)throw RangeError("Known inactive dark face residual requires an explicit black operand");
  if(branch==="light"&&!unit(alpha)||branch==="dark"&&alpha!==null)throw RangeError("Explicit light adaptive shadow alpha required");
 }else if(feedback!==null)throw RangeError("Static window appearance does not consume adaptive feedback");
 const light=branch==="light",reg=style==="regular";
 const matrix=(white,black,saturation,a=0,whiteFill=false)=>freeze({white:f(white),black:f(black),saturation:f(saturation),premultipliedFill:freeze([whiteFill?a:0,whiteFill?a:0,whiteFill?a:0,a].map(f))});
 let face;
 if(!reg)face=active?matrix(1.15,.075,1.06):matrix(light?.95:.8,light?.2:.05,1,light?.1:.05,true);
 else if(!compact)face=matrix(light?(active?1.03:.95):.6,light?.5:.2,1,active?.4:.35,light);
 else if(active){
  const black=Math.max(f(.1),Math.min(f(.85),f(q-f(.15))));
  const white=Math.max(f(.45),Math.min(f(light?1.03:.9),f(q+.45)));
  const a=Math.max(f(.25),Math.min(f(light?.6:.5),light?f(.75-.5*q):f(.25+f(q*5/14))));
  face=matrix(white,black,1,a,light);
 }else{
  const x=nativeBackdropFace(q,branch);
  const recovered=!light&&settledInactiveDarkFaceV3(dimension,q);
  const black=recovered?Math.max(f(.1),Math.min(f(.8),f(q-f(f(.15)-f(.05))))):x.black;
  const a=recovered?Math.max(f(.25),Math.min(f(.5),f(.25+f(q*5/14)))):x.fill[3];
  face=matrix(x.white,blackOverride??black,x.saturation,a,light);
 }
 const scalars=nativeMaterialScalars(style,branch,active?"active":"inactive",dimension,dimension,2);
 const rawShadowAlpha=f(!reg?.1:light?(compact?alpha:.12):0);
 const shadowAlpha=f(rawShadowAlpha+scalars.filter.sdrShadowOpacity);
 if(!unit(shadowAlpha))throw RangeError("Combined shadow alpha outside unit domain");
 const shadow=matrix(reg&&!light?.5:1,0,reg?(light?1.8:1):1.2,shadowAlpha);
 const bleed=matrix(reg&&!light?.5:1,reg?(light?.9:0):.75,reg&&!light?1:1.2);
 return freeze({style,scheme,branch,active,dimension,face,shadow,bleed,rawShadowAlpha,bleedDarken:!reg||light,clamp:nativeWindowFaceClamp(face.white),scalars,foreground:windowGlassForeground({style,scheme:branch,active}),scope:"Resolved owned 2x single material; compact target, branch and light shadow alpha explicit; no active source/clock inference"});
}
// Exact appearance-only transport into a host-supplied existing binding.
export function nativeWindowAppearanceBytes(template,layout,state,options,gamma){
 return windowAppearanceBytes(template,layout,nativeWindowResolvedAppearance(state,options),gamma);
}
// Full existing scalar writer plus recovered appearance lanes. Host still
// resolves source dimensions, texture/Context, scale, prefix and aux blur.
export function resolveNativeWindowMaterialBindingV2(binding,inputs,state,options){
 const a=nativeWindowResolvedAppearance(state,options);
 return resolveWindowMaterialBinding(binding,{...inputs,face:a.face,bleed:a.bleed,shadow:a.shadow,bleedDarken:a.bleedDarken,clamp:a.clamp},a.scalars);
}

// Resolved CAFilter -> LPH ABI handoff. Source texture and Context operands
// are explicit; no native backdrop reduction or selection law is inferred.
import {binary16Bits,decodeBinary16} from "./binary16.mjs";
import {decodeAirForegroundUniforms} from "./air-foreground.mjs";
import {nativeAffineMatrix,nativeWindowAffineMatrix} from "./native-affine.mjs";
import {decodeAirBackgroundUniforms} from "./air-uniforms.mjs";
import {nativeSdfResolvedPrefix} from "./native-field.mjs";
import {nativeAppKitInactiveMaterial,nativeMaterialScalars,nativeReadbackTransformScale,observedBlurWord} from "./public-scalars.mjs";
const f=Math.fround;
const finite=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(Number.isFinite);
const unit=x=>Number.isFinite(x)&&x>=0&&x<=1;
const sizes={base224:224,sdf264:264,sdf272:272};
function rows(d,offset,m,window=false){
 if(!m||!(Number.isFinite(m.white)&&m.white>=0&&m.white<=(window?f(1.15):1)&&unit(m.black))||!Number.isFinite(m.saturation)||m.saturation<0||m.saturation>2||!finite(m.premultipliedFill,4)||!m.premultipliedFill.every(unit)||m.premultipliedFill.slice(0,3).some(x=>x>m.premultipliedFill[3]))throw RangeError("Invalid resolved YCC operands");
 const fill=m.premultipliedFill.map(f),scale=f(1-fill[3]);
 const a=(window?nativeWindowAffineMatrix:nativeAffineMatrix)(f(m.white),f(m.black),f(m.saturation)).map(x=>f(x*scale));
 for(let i=0;i<3;i++)a[i*5+4]=f(a[i*5+4]+fill[i]);
 for(let i=0;i<3;i++)for(const [j,k] of [0,1,2,4].entries())d.setUint16(offset+i*8+j*2,binary16Bits(a[i*5+k]),true);
}
export function resolveNativeFilter(template,inputs){return resolveNativeFilterCore(template,inputs,null);}
function resolveNativeFilterCore(template,{layout,edr,sourceDimensions,transformScale,selectedSurfaceScale,blurRadius,bleedOpacity,bleedBlurRadius,shadowOpacity,shadowBlurRadius,shadowOffset,face,bleed,shadow,bleedDarken,holdingToneEnabled,clamp,gamma,debugClampOverride=0,resolvedAuxiliaryBlurWords=null}={},analytic=null,window=false){
 if(!(template instanceof Uint8Array)||!Object.hasOwn(sizes,layout)||template.length!==sizes[layout]||!finite(sourceDimensions,2)||!sourceDimensions.every(x=>Number.isSafeInteger(x)&&x>0&&x<=0xffffffff)||!finite(shadowOffset,2)||![transformScale,selectedSurfaceScale,gamma].every(x=>Number.isFinite(x)&&x>0)||selectedSurfaceScale>1||![blurRadius,bleedBlurRadius,shadowBlurRadius,clamp,debugClampOverride].every(x=>Number.isFinite(x)&&x>=0)||![bleedOpacity,shadowOpacity].every(unit)||typeof bleedDarken!=="boolean"||typeof holdingToneEnabled!=="boolean")throw RangeError("Invalid resolved filter operands");
 if(!Number.isFinite(f(gamma))||f(gamma)<=0||![clamp,debugClampOverride].every(x=>Number.isFinite(f(x))))throw RangeError("Context gamma or clamp outside f32 domain");
 const bytes=Uint8Array.from(template),d=new DataView(bytes.buffer,layout==="base224"?0:48);
 const put=(i,x)=>{const y=f(x);if(!Number.isFinite(y))throw RangeError("Filter f32 exhausted");d.setFloat32(i,y,true);};
 const half=(i,x)=>{const w=binary16Bits(f(x));if((w&0x7c00)===0x7c00)throw RangeError("Filter half exhausted");d.setUint16(i,w,true);};
 // Retained diagonal source-dimension relation, not a general transform producer.
 if(analytic===null){
  if(transformScale!==1)throw RangeError("Unqualified displacement transform; use captured AIR uniform bytes");
  put(0,1/(4*sourceDimensions[0]));put(4,0);put(8,0);put(12,-1/(4*sourceDimensions[1]));
 }else{
  const [a,b,c,e]=analytic,[w,h]=sourceDimensions,s=selectedSurfaceScale;
  [a*s/w,-c*s/w,b*s/h,-e*s/h].forEach((x,i)=>put(i*4,x===0?0:x));
  put(156,shadow.premultipliedFill[3]);
 }
 put(40,observedBlurWord(blurRadius,transformScale,selectedSurfaceScale));
 // The .4 auxiliary blur factor is verified only on the retained v5 route.
 if(resolvedAuxiliaryBlurWords!==null){
  if(!finite(resolvedAuxiliaryBlurWords,2)||resolvedAuxiliaryBlurWords.some(x=>x<0))throw RangeError("Invalid explicit auxiliary blur words");
 }else if(selectedSurfaceScale!==.25)throw RangeError("Explicit auxiliary blur words required outside retained scale");
 const aux=(r,o,i)=>o<=0?0:resolvedAuxiliaryBlurWords===null?f(f(f(r)*f(.5))*f(.4)):resolvedAuxiliaryBlurWords[i];
 put(44,aux(bleedBlurRadius,bleedOpacity,0));put(72,aux(shadowBlurRadius,shadowOpacity,1));
 put(64,shadowOffset[0]===0?0:-shadowOffset[0]);put(68,shadowOffset[1]===0?0:-shadowOffset[1]);
 if(window)put(156,shadow.premultipliedFill[3]);
 rows(d,80,face,window);rows(d,104,bleed);rows(d,128,shadow);
 half(180,bleedOpacity);half(190,shadowOpacity);
 half(184,bleedDarken?1:-1);half(186,bleedDarken?0:1);
 half(194,holdingToneEnabled?1:0);
 // Native powf formula with explicit Context gamma. Real pow then f32
 // projection is verified at the held-out target words, not all powf inputs.
 half(200,f((f(debugClampOverride)||f(clamp))**f(1/f(gamma))));
 const decoded=decodeAirBackgroundUniforms(bytes,{layout,edr});
 return Object.freeze({...decoded,bytes,scope:"Resolved selected-input LPH CPU handoff; diagonal finite target path; no automatic native producer or timing law"});
}

// Window-specific appearance lane writer; every other byte is preserved.
export function windowAppearanceBytes(template,layout,appearance,gamma){
 if(!Object.hasOwn(sizes,layout)||!(template instanceof Uint8Array)||template.length!==sizes[layout]||!Number.isFinite(f(gamma))||f(gamma)<=0)throw RangeError("Explicit window appearance binding context required");
 const bytes=Uint8Array.from(template),d=new DataView(bytes.buffer,layout==="base224"?0:48);
 rows(d,80,appearance.face,true);rows(d,104,appearance.bleed);rows(d,128,appearance.shadow);
 d.setFloat32(156,appearance.shadow.premultipliedFill[3],true);
 d.setUint16(184,binary16Bits(appearance.bleedDarken?1:-1),true);
 d.setUint16(186,binary16Bits(appearance.bleedDarken?0:1),true);
 const w=binary16Bits(f(f(appearance.clamp)**f(1/f(gamma))));
 if((w&0x7c00)===0x7c00)throw RangeError("Filter half exhausted");
 d.setUint16(200,w,true);
 return bytes;
}
// V1 target-locked, lossless typed ABI transport. These names are the
// retained LPH field declarations; a word is raw IEEE bits, not a JS float.
// Padding has no inferred value. The SDF shape lane 3 is preserved even
// when unused by mode 4, because mode 5 consumes it.
const BG32=[
 ["displacement_mat",4],["inner_refraction_amount",1],["inner_refraction_inv_height",1],
 ["outer_refraction_amount",1],["outer_refraction_inv_height",1],["refraction_threshold0",1],["refraction_threshold1",1],
 ["blur_radius",1],["edge_bleed_blur_radius",1],["edge_bleed_amount",1],["edge_bleed_inv_height",1],
 ["shadow_amount",1],["shadow_inv_height",1],["shadow_offset",2],["shadow_blur_radius",1],["shadow_inv_radius",1],
];
const BG16=[
 ["face_cm0",4],["face_cm1",4],["face_cm2",4],["bleed_cm0",4],["bleed_cm1",4],["bleed_cm2",4],
 ["shadow_cm0",4],["shadow_cm1",4],["shadow_cm2",4],
];
const BGEND=[
 "blur_alpha0","blur_alpha1","blur_alpha2","blur_alpha3","blur_dist0","blur_dist1","blur_dist2","blur_dist3",
 "edge_bleed_dist0","edge_bleed_dist1","edge_bleed_opacity","face_opacity","bleed_darken","shadow_dist_offset",
 "shadow_opacity","refraction_opacity","holding_tone_opacity","sdr_shadow_dist0","sdr_shadow_dist1","clamp_limit",
 "preserve_hue","sdr_white_value","x86_workaround","complex_refraction",
];
const FG32=[
 ["displacement_mat",4],["refraction_amount",1],["inv_refraction_height",1],["refraction_offset",1],
 ["aberration_amount",1],["inv_aberration_height",1],["aberration_offset",1],["aberration_angle_x",1],
 ["aberration_angle_y",1],["edge_start",1],["edge_end",1],["edge_opacity_start",1],["edge_opacity_end",1],
 ["refraction_angle_x",1],["refraction_angle_y",1],
];
const ABI=Object.freeze({base224:[224,false,false],sdf264:[264,true,false],sdf272:[272,true,false],base80:[80,false,true],sdf128:[128,true,true]});
const names=["glass_background_lph","glass_background_sdf_lph","glass_background_no_bleed_lph","glass_background_sdf_no_bleed_lph","glass_foreground_lph","glass_foreground_sdf_lph"];
export function nativeBindingLayoutV1(layout){
 if(!Object.hasOwn(ABI,layout))throw RangeError("Unknown native binding layout");
 const [size,analytic,foreground]=ABI[layout],fields=[];let offset=0;
 const push=(name,lanes,width)=>{fields.push(Object.freeze({name,offset,lanes,width}));offset+=lanes*width;};
 if(analytic)for(const name of ["sdf_arg","sdf_tr","sdf_arg2"])push(name,4,4);
 for(const [name,lanes] of foreground?FG32:BG32)push(name,lanes,4);
 if(!foreground){
  for(const [name,lanes] of BG16)push(name,lanes,2);
  push("shadow_contribution",1,4);push("shadow_face_opacity",1,4);
  for(const name of BGEND)push(name,name==="bleed_darken"?2:1,2);
 }
 return Object.freeze({version:1,layout,size,analytic,foreground,fields:Object.freeze(fields),paddingOffset:offset,paddingLength:size-offset,edrSize:2,alignment:16});
}
const uint=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max;
export function unpackNativeBindingV1(bytes,layout){
 const schema=nativeBindingLayoutV1(layout);
 if(!(bytes instanceof Uint8Array)||bytes.byteLength!==schema.size)throw RangeError("Native binding size");
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),fields=Object.create(null);
 for(const {name,offset,width,lanes} of schema.fields)fields[name]=Object.freeze(Array.from({length:lanes},(_,j)=>width===4?d.getUint32(offset+j*4,true):d.getUint16(offset+j*2,true)));
 return Object.freeze({layout,fields:Object.freeze(fields),padding:Object.freeze(Array.from(bytes.subarray(schema.paddingOffset)))});
}
export function validateNativeBindingWordsV1(binding){
 if(!binding||typeof binding!=="object")throw RangeError("Explicit binding required");
 const s=nativeBindingLayoutV1(binding.layout),f=binding.fields,p=binding.padding;
 if(!f||typeof f!=="object"||Object.keys(f).length!==s.fields.length||!p||p.length!==s.paddingLength||!Array.from(p).every(v=>uint(v,255)))throw RangeError("Missing or unrecognized native fields/padding");
 for(const {name,width,lanes} of s.fields){
  if(!Object.hasOwn(f,name)||!f[name]||f[name].length!==lanes||!Array.from(f[name]).every(v=>uint(v,width===4?0xffffffff:65535)))throw RangeError("Invalid required native field "+name);
 }
 return s;
}
export function packNativeBindingV1(binding){
 const s=validateNativeBindingWordsV1(binding),bytes=new Uint8Array(s.size),d=new DataView(bytes.buffer);
 for(const {name,offset,width,lanes} of s.fields)for(let i=0;i<lanes;i++){
  const v=binding.fields[name][i];if(width===4)d.setUint32(offset+i*4,v,true);else d.setUint16(offset+i*2,v,true);
 }
 bytes.set(binding.padding,s.paddingOffset);return bytes;
}
// Semantic family is selected by the producer's explicit predicate, not by
// the narrowed half opacity (a tiny positive producer may round to zero).
// Resource identities, dimensions and formats remain host-supplied; the
// result records required units, not a claim of actual native resource lineage.
export function nativeBindingProgramV1({layout,bleedPositive,edrWord}={}){
 const s=nativeBindingLayoutV1(layout);
 if(s.foreground?bleedPositive!==null:typeof bleedPositive!=="boolean")throw RangeError("Explicit producer branch required");
 if(!uint(edrWord,65535)||!Number.isFinite(decodeBinary16(edrWord))||decodeBinary16(edrWord)<0)throw RangeError("Explicit finite EDR half word required");
 const n=s.foreground?4+Number(s.analytic):2*Number(!bleedPositive)+Number(s.analytic);
 return Object.freeze({version:1,programId:0x44+n,shader:names[n],precision:"lph",typeInfoIndex:25+n,recordFlags:s.analytic?7:6,argumentIndex:1,argumentBytes:s.size,argumentAlignment:16,edrIndex:6,edrWord,sourceUnit:0,sampledSdfUnit:s.analytic?null:1,sourceTextureIndex:3,sampledSdfTextureIndex:s.analytic?null:4});
}
export function decodeNativeBindingV1(binding,route){
 const bytes=packNativeBindingV1(binding),program=nativeBindingProgramV1({...route,layout:binding.layout}),edr=decodeBinary16(program.edrWord);
 if(binding.layout==="base80"||binding.layout==="sdf128"){
  if(route.nativeFiniteRefraction||route.nativeFiniteBackground)throw RangeError("Finite background/refraction is background only");
  // Retain the ordinary explicit foreground decoder as the semantic consumer.
  const foreground=decodeAirForegroundUniforms(bytes,{layout:binding.layout,edr});
  return Object.freeze({bytes,program,foreground:route.nativeFiniteForeground===true?Object.freeze({...foreground,nativeFiniteForeground:true}):foreground});
 }
 if(route.nativeFiniteForeground)throw RangeError("Finite foreground is foreground only");
 if(route.nativeFiniteBackground&&route.nativeFiniteRefraction)throw RangeError("Select one finite background route");
 if(route.nativeFiniteRefraction&&route.bleedPositive)throw RangeError("Finite refraction is no-bleed only");
 const resolved=decodeAirBackgroundUniforms(bytes,{layout:binding.layout,edr,nativeFiniteRefraction:route.nativeFiniteRefraction===true,nativeFiniteBackground:route.nativeFiniteBackground===true});
 if(!route.bleedPositive&&resolved.bleed.opacity!==0)throw RangeError("Producer branch contradicts bound bleed opacity");
 return Object.freeze({bytes,program,...resolved});
}
// Resolve all public/historical exact scalar fields into a complete explicitly
// supplied binding. The remaining producer operands must be supplied as raw
// words, never silently inherited from an anonymous template. No source
// allocation or automatic capture/transform inference is added.
export function resolveNativeBackgroundBindingV1(binding,inputs,scalar){return resolveBackground(binding,inputs,scalar,null);}
function resolveBackground(binding,inputs,scalar,analytic,window=false){
 const s=validateNativeBindingWordsV1(binding);
 if(s.foreground||!scalar||typeof scalar!=="object"||inputs.layout!==binding.layout)throw RangeError("Background binding and scalar producer required");
 const required=["innerAmount","innerHeight","outerAmount","outerHeight","thresholds","bleedAmount","bleedHeight","shadowAmount","shadowHeight","shadowRadius","shadowContribution","blurAlphas","blurDistances","bleedDistances","faceOpacity","shadowDistanceOffset","refractionOpacity","holdingDistances","holdingWhite","preserveHue"];
 if(Object.keys(scalar).length!==required.length||required.some(k=>!Object.hasOwn(scalar,k)))throw RangeError("Unrecognized or missing resolved background scalar");
 const finite1=x=>Number.isFinite(x),nonnegative=x=>finite1(x)&&x>=0;
 for(const k of ["innerHeight","outerHeight","bleedHeight","shadowHeight","shadowRadius"])if(!nonnegative(scalar[k]))throw RangeError("Invalid native height");
 for(const k of ["innerAmount","outerAmount","bleedAmount","shadowAmount","shadowContribution","shadowDistanceOffset","holdingWhite"])if(!finite1(scalar[k]))throw RangeError("Invalid native scalar");
 for(const [k,n] of [["thresholds",2],["blurAlphas",4],["blurDistances",4],["bleedDistances",2],["holdingDistances",2]])if(!finite(scalar[k],n))throw RangeError("Invalid native vector");
 for(const k of ["faceOpacity","refractionOpacity"])if(!unit(scalar[k]))throw RangeError("Invalid native opacity");
 if(!scalar.blurAlphas.every(unit)||typeof scalar.preserveHue!=="boolean")throw RangeError("Invalid native alpha/flag");
 const f32word=x=>{const d=new DataView(new ArrayBuffer(4));d.setFloat32(0,x,true);return d.getUint32(0,true);};
 const fields={...binding.fields};
 const fw=(k,x)=>{if(!Number.isFinite(f(x))&&x!==Infinity)throw RangeError("f32 transport exhausted");fields[k]=[f32word(x)];};
 const hw=(k,x)=>{const w=binary16Bits(f(x));if((w&0x7c00)===0x7c00)throw RangeError("half transport exhausted");fields[k]=[w];};
 for(const [name,amount,height] of [["inner_refraction",scalar.innerAmount,scalar.innerHeight],["outer_refraction",scalar.outerAmount,scalar.outerHeight],["edge_bleed",scalar.bleedAmount,scalar.bleedHeight],["shadow",scalar.shadowAmount,scalar.shadowHeight]]){
  fw(name+"_amount",amount);fw(name+"_inv_height",1/height);
 }
 fw("refraction_threshold0",scalar.thresholds[0]);fw("refraction_threshold1",scalar.thresholds[1]);
 fw("shadow_inv_radius",1/scalar.shadowRadius);fw("shadow_contribution",scalar.shadowContribution);
 const a=scalar.blurAlphas.map(f);
 for(let i=0;i<4;i++){hw("blur_alpha"+i,i===0?a[0]:f(a[i-1]-a[i]));hw("blur_dist"+i,scalar.blurDistances[i]);}
 hw("edge_bleed_dist0",scalar.bleedDistances[0]);hw("edge_bleed_dist1",scalar.bleedDistances[1]);
 hw("face_opacity",scalar.faceOpacity);hw("shadow_dist_offset",scalar.shadowDistanceOffset);hw("refraction_opacity",scalar.refractionOpacity);
 hw("sdr_shadow_dist0",scalar.holdingDistances[0]);hw("sdr_shadow_dist1",scalar.holdingDistances[1]);hw("sdr_white_value",scalar.holdingWhite);
 hw("preserve_hue",Number(scalar.preserveHue));hw("x86_workaround",0);
 hw("complex_refraction",Number(f(scalar.innerAmount)!==0||f(scalar.outerAmount)!==0||a.some((v,i)=>i>0&&v!==a[i-1])));
 // The earlier producer writes matrices, selected blur, offsets and clamp.
 // shadow_face_opacity is a distinct resolved term, not inputSDRShadowOpacity.
 return resolveNativeFilterCore(packNativeBindingV1({...binding,fields}),inputs,analytic,window);
}
// Pass 18: compose the existing bounded material producer with the binding
// writer. This does not select activation, source, Context or private geometry.
function materialBackgroundScalars(m){
 const p=m.filter;
 return {innerAmount:p.innerAmount,innerHeight:p.innerHeight,outerAmount:p.outerAmount,outerHeight:p.outerHeight,thresholds:[m.refractionDistance0,m.refractionDistance1],bleedAmount:p.bleedAmount,bleedHeight:p.bleedHeight,shadowAmount:p.shadowAmount,shadowHeight:p.shadowHeight,shadowRadius:p.shadowRadius,shadowContribution:p.shadowVibrancyContribution,blurAlphas:m.blurOpacities.slice(0,4),blurDistances:m.blurDistances.slice(0,4),bleedDistances:m.bleedDistances,faceOpacity:m.faceOpacity,shadowDistanceOffset:m.shadowDistanceOffset,refractionOpacity:m.refractionOpacity,holdingDistances:m.sdrGradientDistances,holdingWhite:m.sdrHoldingToneWhite,preserveHue:m.clampPreserveHue};
}
export function resolveNativeMaterialBackgroundBindingV1(binding,inputs,{style,scheme,profile,minDimension,maxDimension,displayScale}={}){
 const m=nativeMaterialScalars(style,scheme,profile,minDimension,maxDimension,displayScale),p=m.filter;
 return resolveBackground(binding,{...inputs,blurRadius:p.blurRadius,bleedOpacity:p.bleedOpacity,bleedBlurRadius:p.bleedBlurRadius,shadowOpacity:p.shadowOpacity,shadowBlurRadius:p.shadowBlurRadius,holdingToneEnabled:m.sdrHoldingToneEnabled},materialBackgroundScalars(m),null);
}
// Internal window producer: complete explicit source/Context and prefix remain
// caller-owned. Extended face and SDR shadow base are admitted only here.
export function resolveWindowMaterialBinding(binding,inputs,m){
 const p=m.filter;
 return resolveBackground(binding,{...inputs,blurRadius:p.blurRadius,bleedOpacity:p.bleedOpacity,bleedBlurRadius:p.bleedBlurRadius,shadowOpacity:p.shadowOpacity,shadowBlurRadius:p.shadowBlurRadius,holdingToneEnabled:m.sdrHoldingToneEnabled},materialBackgroundScalars(m),null,true);
}
// AIR instruction-level noncontracted IEEE half reference. This is a
// diagnostic, not a change to the continuous public envelope or a proof of
// fast G14G contraction/denormal semantics.
export function nativeEnvelopeHalfV1(distanceWord,amountWord,invHeightWord){
 const valid=w=>uint(w,65535)&&(w&0x7c00)!==0x7c00;
 if(![distanceWord,amountWord,invHeightWord].every(valid)||decodeBinary16(invHeightWord)<0)throw RangeError("Invalid finite envelope words");
 const h=x=>decodeBinary16(binary16Bits(x)),d=decodeBinary16(distanceWord),a=decodeBinary16(amountWord),inv=decodeBinary16(invHeightWord);
 const t=Math.min(1,Math.max(0,h(-d*inv))),v=h(2-t),q=h(v*t),root=Math.min(1,Math.max(0,h(Math.sqrt(q)))),shift=h(a-h(root*a));
 return Object.freeze({t:binary16Bits(t),radicand:binary16Bits(q),root:binary16Bits(root),shift:binary16Bits(shift),distance:binary16Bits(h(shift+d))});
}

// Resolved same-draw affine/source dimensions; bounded finite observed
// relation, not a producer of the Context transform or resource choice.
export function nativeBindingDisplacementV1(affine,dimensions){
 if(!finite(affine,4)||!finite(dimensions,2)||!dimensions.every(x=>Number.isInteger(x)&&x>0&&x<=0xffffffff))throw RangeError("Explicit affine and resource dimensions required");
 const [a,b,c,d]=affine,[w,h]=dimensions;
 const words=[a/(4*w),c/(4*w),-b/(4*h),-d/(4*h)].map(x=>x===0?0:f(x));
 if(!words.every(Number.isFinite))throw RangeError("Displacement transport exhausted");
 const out=new Uint8Array(16),v=new DataView(out.buffer);words.forEach((x,i)=>v.setFloat32(4*i,x,true));return out;
}


// Bounded AppKit, single analytic inactive background. The source object and
// selected cache scale/affine are resolved capture inputs, not inferred from
// viewport density. The static color profile is separately selected by host.
// Clear/light shadow fill remains explicit: the selection cause is open.
export function resolveNativeAppKitBindingV2({style,scheme,rect,cornerRadius,readbackAffine,selectedSurfaceScale,sourceDimensions,edrWord,clampWord,appearance,shadowFillAlpha=null}={}){
 if(appearance!=="settled-inactive"||edrWord!==0x3c00||clampWord!==0x3c00||
 !finite(rect,4)||rect[2]<=0||rect[3]<=0||!finite(readbackAffine,4)||
 ![.125,.25].includes(selectedSurfaceScale)||!Number.isFinite(cornerRadius)||cornerRadius<0||
 cornerRadius>Math.min(rect[2],rect[3])/2)throw RangeError("Unqualified AppKit analytic binding context");
 const model=nativeAppKitInactiveMaterial(style,scheme,rect),m=model.material,p=m.filter,d=p.minDimension;
 const regular=style==="regular",dark=scheme==="dark";
 // Bounded static appearance envelope, not general backdrop feedback.
 if(model.empty||Math.max(rect[2],rect[3])>380||
 (regular?(d<76||d>111):(d<16||d>70)))throw RangeError("Outside qualified settled appearance dimensions");
 const variableShadow=!regular&&!dark;
 if(variableShadow?![.05,.1].includes(shadowFillAlpha):shadowFillAlpha!==null)throw RangeError("Unresolved or extraneous shadow profile");
 const matrix=(white,black,saturation,alpha=0,whiteFill=false)=>({white,black,saturation,premultipliedFill:[whiteFill?alpha:0,whiteFill?alpha:0,whiteFill?alpha:0,alpha]});
 const face=regular?(dark?matrix(.6,.2,1,.35):matrix(.95,.5,1,.35,true)):(dark?matrix(.8,.05,1,.05,true):matrix(.95,.2,1,.1,true));
 const bleed=regular?(dark?matrix(.5,0,1):matrix(1,.9,1.2)):matrix(1,.75,1.2);
 const shadow=regular?(dark?matrix(.5,0,1):matrix(1,0,1.8,.12)):matrix(1,0,1.2,dark?.3:shadowFillAlpha);
 const prefix=nativeSdfResolvedPrefix({mode:4,shapeFlags:cornerRadius===0?0:1,size:rect.slice(2),transform:null,inset:0,normalBlend:0,faceEnabled:true,radius:f(Math.max(.01,cornerRadius))});
 // Construct every consumed lane. Padding is initialized, never read as
 // a producer. No opaque previous material payload is inherited.
 const bytes=new Uint8Array(264);bytes.set(prefix);
 const input={layout:"sdf264",edr:1,sourceDimensions,transformScale:nativeReadbackTransformScale(readbackAffine),selectedSurfaceScale,
 blurRadius:p.blurRadius,bleedOpacity:p.bleedOpacity,bleedBlurRadius:p.bleedBlurRadius,shadowOpacity:p.shadowOpacity,shadowBlurRadius:p.shadowBlurRadius,
 shadowOffset:[0,8],face,bleed,shadow,bleedDarken:!regular||!dark,holdingToneEnabled:m.sdrHoldingToneEnabled,clamp:1,gamma:1,resolvedAuxiliaryBlurWords:[0,0]};
 const scalar=materialBackgroundScalars(m);
 const a=resolveBackground(unpackNativeBindingV1(bytes,"sdf264"),input,scalar,readbackAffine);
 return Object.freeze({...a,program:nativeBindingProgramV1({layout:"sdf264",bleedPositive:false,edrWord}),sourceDimensions:Object.freeze([...sourceDimensions]),scope:"Bounded settled inactive AppKit analytic background; resolved capture and appearance; not a native texture producer or tint compositor"});
}

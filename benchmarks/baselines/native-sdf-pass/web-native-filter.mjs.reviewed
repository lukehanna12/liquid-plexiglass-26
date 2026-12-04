// Resolved CAFilter -> LPH ABI handoff. Source texture and Context operands
// are explicit; no native backdrop reduction or selection law is inferred.
import {binary16Bits} from "./binary16.mjs";
import {nativeAffineMatrix} from "./native-affine.mjs";
import {decodeAirBackgroundUniforms} from "./air-uniforms.mjs";
import {observedBlurWord} from "./public-scalars.mjs";
import {nativeSdfBindPrefix,nativeSdfPassPrefix} from "./native-field.mjs";
const f=Math.fround;
const finite=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(Number.isFinite);
const unit=x=>Number.isFinite(x)&&x>=0&&x<=1;
const sizes={base224:224,sdf264:264,sdf272:272};
function rows(d,offset,m){
 if(!m||![m.white,m.black].every(unit)||!Number.isFinite(m.saturation)||m.saturation<0||m.saturation>2||!finite(m.premultipliedFill,4)||!m.premultipliedFill.every(unit)||m.premultipliedFill.slice(0,3).some(x=>x>m.premultipliedFill[3]))throw RangeError("Invalid resolved YCC operands");
 const fill=m.premultipliedFill.map(f),scale=f(1-fill[3]);
 const a=nativeAffineMatrix(f(m.white),f(m.black),f(m.saturation)).map(x=>f(x*scale));
 for(let i=0;i<3;i++)a[i*5+4]=f(a[i*5+4]+fill[i]);
 for(let i=0;i<3;i++)for(const [j,k] of [0,1,2,4].entries())d.setUint16(offset+i*8+j*2,binary16Bits(a[i*5+k]),true);
}
export function resolveNativeFilter(template,{layout,edr,sourceDimensions,transformScale,selectedSurfaceScale,blurRadius,bleedOpacity,bleedBlurRadius,shadowOpacity,shadowBlurRadius,shadowOffset,face,bleed,shadow,bleedDarken,holdingToneEnabled,clamp,gamma,debugClampOverride=0,resolvedAuxiliaryBlurWords=null}={}){
 if(!(template instanceof Uint8Array)||!Object.hasOwn(sizes,layout)||template.length!==sizes[layout]||!finite(sourceDimensions,2)||!sourceDimensions.every(x=>Number.isSafeInteger(x)&&x>0&&x<=0xffffffff)||!finite(shadowOffset,2)||![transformScale,selectedSurfaceScale,gamma].every(x=>Number.isFinite(x)&&x>0)||selectedSurfaceScale>1||![blurRadius,bleedBlurRadius,shadowBlurRadius,clamp,debugClampOverride].every(x=>Number.isFinite(x)&&x>=0)||![bleedOpacity,shadowOpacity].every(unit)||typeof bleedDarken!=="boolean"||typeof holdingToneEnabled!=="boolean")throw RangeError("Invalid resolved filter operands");
 if(!Number.isFinite(f(gamma))||f(gamma)<=0||![clamp,debugClampOverride].every(x=>Number.isFinite(f(x))))throw RangeError("Context gamma or clamp outside f32 domain");
 const bytes=Uint8Array.from(template),d=new DataView(bytes.buffer,layout==="base224"?0:48);
 const put=(i,x)=>{const y=f(x);if(!Number.isFinite(y))throw RangeError("Filter f32 exhausted");d.setFloat32(i,y,true);};
 const half=(i,x)=>{const w=binary16Bits(f(x));if((w&0x7c00)===0x7c00)throw RangeError("Filter half exhausted");d.setUint16(i,w,true);};
 // Retained diagonal source-dimension relation, not a general transform producer.
 if(transformScale!==1)throw RangeError("Unqualified displacement transform; use captured AIR uniform bytes");
 put(0,1/(4*sourceDimensions[0]));put(4,0);put(8,0);put(12,-1/(4*sourceDimensions[1]));
 put(40,observedBlurWord(blurRadius,transformScale,selectedSurfaceScale));
 // The .4 auxiliary blur factor is verified only on the retained v5 route.
 if(resolvedAuxiliaryBlurWords!==null){
  if(!finite(resolvedAuxiliaryBlurWords,2)||resolvedAuxiliaryBlurWords.some(x=>x<0))throw RangeError("Invalid explicit auxiliary blur words");
 }else if(selectedSurfaceScale!==.25)throw RangeError("Explicit auxiliary blur words required outside retained scale");
 const aux=(r,o,i)=>o<=0?0:resolvedAuxiliaryBlurWords===null?f(f(f(r)*f(.5))*f(.4)):resolvedAuxiliaryBlurWords[i];
 put(44,aux(bleedBlurRadius,bleedOpacity,0));put(72,aux(shadowBlurRadius,shadowOpacity,1));
 put(64,shadowOffset[0]===0?0:-shadowOffset[0]);put(68,shadowOffset[1]===0?0:-shadowOffset[1]);
 rows(d,80,face);rows(d,104,bleed);rows(d,128,shadow);
 half(180,bleedOpacity);half(190,shadowOpacity);
 half(184,bleedDarken?1:-1);half(186,bleedDarken?0:1);
 half(194,holdingToneEnabled?1:0);
 // Native powf formula with explicit Context gamma. Real pow then f32
 // projection is verified at the held-out target words, not all powf inputs.
 half(200,f((f(debugClampOverride)||f(clamp))**f(1/f(gamma))));
 const decoded=decodeAirBackgroundUniforms(bytes,{layout,edr});
 return Object.freeze({...decoded,bytes,scope:"Resolved selected-input LPH CPU handoff; diagonal finite target path; no automatic native producer or timing law"});
}

// Explicit selected analytic pass from a ready descriptor. No mesh execution,
// clip inference or automatic selection of auxiliary mode 0/1.
export function resolvePreparedSdfFilter(template,inputs,prepared,passIndex){
 if(prepared?.status!=="ready"||!Number.isSafeInteger(passIndex)||passIndex<0||!Array.isArray(prepared.passes))
  throw RangeError("Expected ready SDF and explicit pass index");
 const pass=prepared.passes[passIndex];
 if(!pass||pass.kind!=="indexed"||![4,-4,5,-5].includes(pass.localMode))
  throw RangeError("Selected pass has no supported analytic binding");
 if(!["sdf264","sdf272"].includes(inputs?.layout))throw RangeError("Expected analytic filter layout");
 return resolveNativeFilter(nativeSdfBindPrefix(template,nativeSdfPassPrefix(prepared.prefix,pass.localMode)),inputs);
}

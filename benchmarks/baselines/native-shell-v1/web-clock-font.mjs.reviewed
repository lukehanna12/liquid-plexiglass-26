// Pure outline consumer for the installed native clock font. No font file,
// glyph table or bitmap atlas is included in this library.
const finite=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(Number.isFinite);
export function clockFontRequest(text,size){
 if(typeof text!=="string"||text.length>4096||!Number.isFinite(size)||size<=0||size>1e6)throw RangeError("Invalid clock text request");
 return Object.freeze({text,size,family:".SFNS",weight:0,host:"CoreText system UI regular"});
}
// A host supplies the actual CoreText run at the requested optical size. The
// original line/quad/cubic controls are translated only, never flattened.
export function clockFontPaths(run,origin=[0,0]){
 if(!run||run.schema!==1||run.font!==".SFNS-Regular"||!Number.isFinite(run.size)||run.size<=0||run.size>1e6||!finite(run.metrics,3)||!finite(origin,2)||!Array.isArray(run.glyphs)||run.glyphs.length>8192)throw RangeError("Invalid native clock run");
 let total=0;
 return Object.freeze(run.glyphs.map(g=>{
  if(!g||typeof g.font!=="string"||!finite(g.position,2)||!Array.isArray(g.contours))throw RangeError("Invalid clock glyph");
  const contours=g.contours.map(c=>{
   if(!Array.isArray(c)||!c.length)throw RangeError("Invalid glyph contour");
   for(let i=0;i<c.length;i++){const a=c[i],b=c[(i+1)%c.length];if(!Array.isArray(a)||!Array.isArray(b)||!finite(a.at(-1),2)||!finite(b[0],2)||!a.at(-1).every((v,k)=>v===b[0][k]))throw RangeError("Open or discontinuous native contour");}
   return Object.freeze(c.map(s=>{
    if(!Array.isArray(s)||s.length<2||s.length>4||!s.every(p=>finite(p,2))||++total>1000000)throw RangeError("Invalid glyph segment");
    return Object.freeze(s.map(p=>{const q=[p[0]+g.position[0]+origin[0],p[1]+g.position[1]+origin[1]];if(!q.every(Number.isFinite))throw RangeError("Clock coordinate overflow");return Object.freeze(q);}));
   }));
  });
  return Object.freeze({font:g.font,contours:Object.freeze(contours)});
 }));
}
// SVG path is resolution-independent, with normal nonzero fill. Keep glyphs
// separate so overlapping shaped runs do not incorrectly cancel each other.
export function clockFontSVGPaths(run,origin=[0,0]){
 return Object.freeze(clockFontPaths(run,origin).map(g=>g.contours.map(c=>{
  let d="M"+c[0][0].join(" ");
  for(const s of c)d+=(s.length===2?"L":s.length===3?"Q":"C")+s.slice(1).map(p=>p.join(" ")).join(" ");
  return d+"Z";
 }).join("")));
}

// Target 25F80: native fvar/avar axis metadata, not a distributed font.
const CLOCK_AVAR=Object.freeze([[-16384,-16384],[-13405,-14895],[-5958,-2979],[0,0],[16384,16384]].map(Object.freeze));
const freezeTree=x=>{if(x&&typeof x==="object"){for(const v of Object.values(x))freezeTree(v);Object.freeze(x);}return x;};
const CLOCK_PROFILES=freezeTree([{"scalars":{"background.inputBleedAmount":64,"background.inputBleedBlurRadius":40,"background.inputBleedColorMatrixBlack":0,"background.inputBleedColorMatrixFillColor.0":1,"background.inputBleedColorMatrixFillColor.1":1,"background.inputBleedColorMatrixFillColor.2":1,"background.inputBleedColorMatrixFillColor.3":0,"background.inputBleedColorMatrixSaturation":1,"background.inputBleedColorMatrixWhite":1,"background.inputBleedDarkenBlend":0,"background.inputBleedDistance0":1,"background.inputBleedDistance1":0,"background.inputBleedHeight":8,"background.inputBleedOpacity":1,"background.inputBlurDistance0":-24,"background.inputBlurDistance1":-1,"background.inputBlurDistance2":0,"background.inputBlurDistance3":0,"background.inputBlurDistance4":0,"background.inputBlurOpacity0":0.5,"background.inputBlurOpacity1":1,"background.inputBlurOpacity2":0.5,"background.inputBlurOpacity3":1,"background.inputBlurOpacity4":1,"background.inputBlurRadius":3,"background.inputClamp":1,"background.inputClampPreserveHue":0,"background.inputFaceColorMatrixBlack":0.5,"background.inputFaceColorMatrixSaturation":1,"background.inputFaceColorMatrixWhite":1,"background.inputFaceOpacity":0,"background.inputInnerRefractionAmount":-60,"background.inputInnerRefractionHeight":6,"background.inputMaxHeadroom":1.2000000476837158,"background.inputOuterRefractionAmount":0,"background.inputOuterRefractionHeight":0,"background.inputRefractionDistance0":-1,"background.inputRefractionDistance1":10,"background.inputRefractionOpacity":0,"background.inputSDRGradientDistance0":-1,"background.inputSDRGradientDistance1":-0.5,"background.inputSDRHoldingToneEnabled":1,"background.inputSDRHoldingToneWhite":0.9700000286102295,"background.inputSDRShadowOpacity":0.07999999821186066,"background.inputShadowAmount":0,"background.inputShadowBlurRadius":0,"background.inputShadowColorMatrixBlack":0,"background.inputShadowColorMatrixSaturation":1,"background.inputShadowColorMatrixWhite":1,"background.inputShadowDistanceOffset":0,"background.inputShadowHeight":0,"background.inputShadowOpacity":0,"background.inputShadowRadius":0,"background.inputShadowVibrancyContribution":0,"capture.marginWidth":64,"capture.scale":0.25,"output.maximum":1,"output.minimum":-10000,"element.contentsOneValueDistance":-24,"element.contentsScale":2,"element.contentsZeroValueDistance":1,"gradient.colors.0.0":1,"gradient.colors.0.1":1,"gradient.colors.0.2":1,"gradient.colors.0.3":1,"gradient.colors.1.0":1,"gradient.colors.1.1":1,"gradient.colors.1.2":1,"gradient.colors.1.3":1,"gradient.colors.2.0":1,"gradient.colors.2.1":1,"gradient.colors.2.2":1,"gradient.colors.2.3":0,"gradient.distances.0":-1,"gradient.distances.1":0,"gradient.distances.2":0,"gradient.premultiplied":1,"highlight.curvature":0.7,"highlight.fillAmount":0.5,"highlight.fillAngle":2.356194490192345,"highlight.fillColor.0":1,"highlight.fillColor.1":1,"highlight.fillColor.2":1,"highlight.fillColor.3":1,"highlight.fillHeight":0.75,"highlight.fillHeightOffset":0,"highlight.fillHeightScale":1,"highlight.fillSpread":0.8726646259971648,"highlight.fillSpreadOffset":0,"highlight.fillSpreadScale":1,"highlight.global":0,"highlight.keyAmount":0.5,"highlight.keyAngle":-0.7853981633974483,"highlight.keyColor.0":1,"highlight.keyColor.1":1,"highlight.keyColor.2":1,"highlight.keyColor.3":1,"highlight.keyHeight":0.75,"highlight.keyHeightOffset":0,"highlight.keyHeightScale":1,"highlight.keySpread":0.8726646259971648,"highlight.keySpreadOffset":0,"highlight.keySpreadScale":1,"highlightFilter.inputClamp":1.2000000476837158},"matrices":[[1.0,0.0,0.0,0.0,0.25,0.0,1.0,0.0,0.0,0.25,0.0,0.0,1.0,0.0,0.25,0.0,0.0,0.0,1.0,0.0],[1.6030999422073364,-1.3351999521255493,-0.13459999859333038,0.0,1.1999999284744263,-0.3967999815940857,0.6649999618530273,-0.1348000019788742,0.0,1.1999999284744263,-0.3969999849796295,-1.3349000215530396,1.8651999235153198,0.0,1.1999999284744263,0.0,0.0,0.0,1.0,0.0]]},{"scalars":{"background.inputBleedAmount":64,"background.inputBleedBlurRadius":40,"background.inputBleedColorMatrixBlack":0,"background.inputBleedColorMatrixFillColor.0":1,"background.inputBleedColorMatrixFillColor.1":1,"background.inputBleedColorMatrixFillColor.2":1,"background.inputBleedColorMatrixFillColor.3":0,"background.inputBleedColorMatrixSaturation":1,"background.inputBleedColorMatrixWhite":1,"background.inputBleedDarkenBlend":0,"background.inputBleedDistance0":1,"background.inputBleedDistance1":0,"background.inputBleedHeight":8,"background.inputBleedOpacity":1,"background.inputBlurDistance0":-24,"background.inputBlurDistance1":-1,"background.inputBlurDistance2":0,"background.inputBlurDistance3":0,"background.inputBlurDistance4":0,"background.inputBlurOpacity0":0.5,"background.inputBlurOpacity1":1,"background.inputBlurOpacity2":0.5,"background.inputBlurOpacity3":1,"background.inputBlurOpacity4":1,"background.inputBlurRadius":3,"background.inputClamp":1,"background.inputClampPreserveHue":0,"background.inputFaceColorMatrixBlack":0,"background.inputFaceColorMatrixSaturation":1,"background.inputFaceColorMatrixWhite":0.800000011920929,"background.inputFaceOpacity":0,"background.inputInnerRefractionAmount":-60,"background.inputInnerRefractionHeight":6,"background.inputMaxHeadroom":1.2000000476837158,"background.inputOuterRefractionAmount":0,"background.inputOuterRefractionHeight":0,"background.inputRefractionDistance0":-1,"background.inputRefractionDistance1":10,"background.inputRefractionOpacity":0,"background.inputSDRGradientDistance0":-1,"background.inputSDRGradientDistance1":-0.5,"background.inputSDRHoldingToneEnabled":1,"background.inputSDRHoldingToneWhite":0.9700000286102295,"background.inputSDRShadowOpacity":0.07999999821186066,"background.inputShadowAmount":0,"background.inputShadowBlurRadius":0,"background.inputShadowColorMatrixBlack":0,"background.inputShadowColorMatrixSaturation":1,"background.inputShadowColorMatrixWhite":1,"background.inputShadowDistanceOffset":0,"background.inputShadowHeight":0,"background.inputShadowOpacity":0,"background.inputShadowRadius":0,"background.inputShadowVibrancyContribution":0,"capture.marginWidth":64,"capture.scale":0.25,"output.maximum":1,"output.minimum":-10000,"element.contentsOneValueDistance":-24,"element.contentsScale":2,"element.contentsZeroValueDistance":1,"gradient.colors.0.0":1,"gradient.colors.0.1":1,"gradient.colors.0.2":1,"gradient.colors.0.3":1,"gradient.colors.1.0":1,"gradient.colors.1.1":1,"gradient.colors.1.2":1,"gradient.colors.1.3":1,"gradient.colors.2.0":1,"gradient.colors.2.1":1,"gradient.colors.2.2":1,"gradient.colors.2.3":0,"gradient.distances.0":-1,"gradient.distances.1":0,"gradient.distances.2":0,"gradient.premultiplied":1,"highlight.curvature":0.7,"highlight.fillAmount":0.5,"highlight.fillAngle":2.356194490192345,"highlight.fillColor.0":1,"highlight.fillColor.1":1,"highlight.fillColor.2":1,"highlight.fillColor.3":1,"highlight.fillHeight":0.75,"highlight.fillHeightOffset":0,"highlight.fillHeightScale":1,"highlight.fillSpread":0.8726646259971648,"highlight.fillSpreadOffset":0,"highlight.fillSpreadScale":1,"highlight.global":0,"highlight.keyAmount":0.5,"highlight.keyAngle":-0.7853981633974483,"highlight.keyColor.0":1,"highlight.keyColor.1":1,"highlight.keyColor.2":1,"highlight.keyColor.3":1,"highlight.keyHeight":0.75,"highlight.keyHeightOffset":0,"highlight.keyHeightScale":1,"highlight.keySpread":0.8726646259971648,"highlight.keySpreadOffset":0,"highlight.keySpreadScale":1,"highlightFilter.inputClamp":1.2000000476837158},"matrices":[[1.0,0.0,0.0,0.0,-0.25,0.0,1.0,0.0,0.0,-0.25,0.0,0.0,1.0,0.0,-0.25,0.0,0.0,0.0,1.0,0.0],[3.0590999126434326,-2.324699878692627,-0.23439998924732208,0.0,1.0,-0.6908999681472778,1.4255999326705933,-0.23469999432563782,0.0,1.0,-0.691100001335144,-2.324199914932251,3.515399932861328,0.0,1.0,0.0,0.0,0.0,1.0,0.0]]}]);
const CLOCK_VARIANTS=Object.freeze(["settled","alternate"]);
const CLOCK_GRADIENT_INTERPOLATIONS=Object.freeze(["linear","(0.60938 0.00663; 0.47124 0.99115)"]);
// The caller supplies the host-resolved axis. Do not infer CoreText's fractional-size rounding.
export function clockOpticalMasterWeight(opticalSize){
 if(!Number.isFinite(opticalSize)||opticalSize<17||opticalSize>96)throw RangeError("Invalid resolved clock optical size");
 const x=(opticalSize-28)/(opticalSize<28?11:68)*16384;
 for(let i=1;i<CLOCK_AVAR.length;i++){
  const [a,b]=CLOCK_AVAR[i-1],[c,d]=CLOCK_AVAR[i];
  if(x<=c)return Math.max(0,-(b+(x-a)/(c-a)*(d-b))/16384);
 }
 return 0;
}
// Stable observed profile in both settled owned appearances, plus a separately
// observed alternate graph. Selection of the alternate is NOT inferred from size.
export function nativeClockGlassProfile(variant){
 const i=CLOCK_VARIANTS.indexOf(variant);if(i<0)throw RangeError("Explicit native clock graph variant required");
 const p=CLOCK_PROFILES[i];
 return Object.freeze({variant,scalars:p.scalars,matrices:p.matrices,gradientInterpolations:CLOCK_GRADIENT_INTERPOLATIONS,gradientControlPoints:CLOCK_GRADIENT_CONTROL_POINTS,contentFormat:CLOCK_CONTENT_FORMAT,
  elementMode:"contents",elementOperation:"union",sourceSublayerName:"@0",gradientBackdropAware:true,highlightBackdropAware:null,gradientClamp:null,highlightClamp:p.scalars["highlightFilter.inputClamp"],preserveHue:null});
}
function validateClockScale(size,opticalSize){
 if(!Number.isFinite(size)||size<=0||size>1e6)throw RangeError("Invalid clock size");
 const w=clockOpticalMasterWeight(opticalSize);
 if(size<=17&&opticalSize!==17||size>=96&&opticalSize!==96||size>17&&size<96&&Math.abs(size-opticalSize)>.001)throw RangeError("Optical axis does not match requested size");
 return w;
}
// Exact host geometry: a caller must obtain a fresh native run at the logical
// size, never silently reuse a different-size outline. No optical raster scaling.
export function clockGlassPlan(run,requestedSize,variant,origin=[0,0]){
 if(!run||run.size!==requestedSize)throw RangeError("Clock run must be resolved at requested size");
 validateClockScale(requestedSize,run.opticalSize);
 return Object.freeze({size:requestedSize,opticalSize:run.opticalSize,geometry:"direct-native-host",glyphs:clockFontPaths(run,origin),profile:nativeClockGlassProfile(variant)});
}
// Optional bounded, continuous master model: exact native axis remapping and
// original controls, but CoreText's glyph-point rounding is not universally reproduced.
// Current-size placement is always separately supplied by the host, not interpolated.
const preparedClockMasters=new WeakSet();
export function prepareClockOpticalMasters(low,high){
 if(!low||!high||low.pathMode!=="raw-nonzero"||high.pathMode!=="raw-nonzero"||low.size!==17||high.size!==28||low.opticalSize!==17||high.opticalSize!==28)throw RangeError("Native 17/28 optical master runs required");
 clockFontPaths(low);clockFontPaths(high);
 if(low.glyphs.length!==high.glyphs.length)throw RangeError("Clock master glyph count mismatch");
 const glyphs=low.glyphs.map((a,i)=>{
  const b=high.glyphs[i];
  if(a.font!==b.font||a.font!==".SFNS-Regular"||!Number.isInteger(a.glyphId)||a.glyphId<0||a.glyphId>65535||a.glyphId!==b.glyphId||a.contours.length!==b.contours.length)throw RangeError("Clock master glyph identity mismatch");
  const contours=a.contours.map((c,j)=>{
   const d=b.contours[j];if(c.length!==d.length)throw RangeError("Clock master topology mismatch");
   return c.map((s,k)=>{const t=d[k];if(s.length!==t.length)throw RangeError("Clock master topology mismatch");return s.map((p,h)=>{const base=t[h].map(x=>x/28);return {base,delta:p.map((x,z)=>x/17-base[z])};});});
  });
  return {font:a.font,glyphId:a.glyphId,contours};
 });
 const model=freezeTree({schema:1,geometry:"bounded-native-masters",fillRule:"nonzero",glyphs});preparedClockMasters.add(model);return model;
}
export function clockOpticalPaths(model,size,opticalSize,positions,origin=[0,0]){
 if(!model||!preparedClockMasters.has(model)||model.schema!==1||model.geometry!=="bounded-native-masters"||!Array.isArray(model.glyphs)||!Number.isFinite(size)||size<=0||size>1e6||!finite(origin,2)||!Array.isArray(positions)||positions.length!==model.glyphs.length||!positions.every(p=>finite(p,2)))throw RangeError("Invalid clock master projection");
 const w=validateClockScale(size,opticalSize);
 return freezeTree(model.glyphs.map((g,i)=>({font:g.font,glyphId:g.glyphId,contours:g.contours.map(c=>c.map(s=>s.map(p=>p.base.map((v,k)=>{
  const q=(v+w*p.delta[k])*size+positions[i][k]+origin[k];if(!Number.isFinite(q))throw RangeError("Clock coordinate overflow");return q;
 }))))})));
}
import {vibrantColorMatrix} from "./native-appearance.mjs";
export function nativeClockGlassVibrancyQuery(variant,layer,operands){
 const p=nativeClockGlassProfile(variant);
 const i=layer==="gradient"?0:layer==="highlight"?1:-1;
 if(i<0||!operands||typeof operands.preserveHue!=="boolean"||!finite(operands.sampled,4)||!finite(operands.destination,4)||i===0&&!Number.isFinite(operands.clampLimit))throw RangeError("Explicit clock vibrancy operands required");
 const q={kind:"vibrant",sourceAlpha:operands.sourceAlpha,sampled:[...operands.sampled],destination:[...operands.destination],preserveHue:operands.preserveHue,matrix:p.matrices[i],clampLimit:i===0?operands.clampLimit:p.highlightClamp};
 vibrantColorMatrix(q);return freezeTree(q);
}
export function nativeClockGlassVibrantLayer(variant,layer,operands){return vibrantColorMatrix(nativeClockGlassVibrancyQuery(variant,layer,operands));}

// Target 25F80 owned RenderBox content diagnostic. The zero word is an
// outside/unpopulated sentinel, not a measured signed distance or zero normal.
// Nonzero words have top bits 3; B/G (in CG RGB101010 order) are y/x
// outward normals, R is the measured linear distance code. This interprets
// producer words, not the unobserved compositor texture sampling/packing.
export function interpretNativeClockContentWord(word){
 if(!Number.isInteger(word)||word<0||word>0xffffffff)throw RangeError("Unsigned 32-bit clock content word required");
 if(word===0)return null;
 if(word>>>30!==3)throw RangeError("Unqualified clock content word");
 return Object.freeze({distance:1-25*((word>>>20)&1023)/1023,
  normal:Object.freeze([2*((word>>>10)&1023)/1023-1,2*(word&1023)/1023-1])});
}
import {prepareVectorPath} from "./vector-field.mjs";
// The macOS host supplies a normalized filled union, not a concatenation
// of glyph contours. Resolve overlap before continuous CPU/GPU distance
// evaluation. No sampling scale or quantization enters the geometry path.
export function clockGlassUnionPath(run,requestedSize,origin=[0,0],tolerance=1e-4){
 if(!run||run.size!==requestedSize||run.pathMode!=="normalized-winding"||!Array.isArray(run.unionContours)||!finite(origin,2)||!Number.isFinite(tolerance)||tolerance<=0)throw RangeError("Current-size normalized native clock union required");
 validateClockScale(requestedSize,run.opticalSize);
 const glyphs=clockFontPaths(run);
 if(!run.unionContours.length){
  if(glyphs.some(g=>g.contours.length))throw RangeError("Missing filled clock union");
  return null;
 }
 if(!glyphs.some(g=>g.contours.length))throw RangeError("Unexpected filled clock union");
 const [union]=clockFontPaths({...run,glyphs:[{font:run.font,position:[0,0],contours:run.unionContours}]},origin);
 return prepareVectorPath(union.contours,{fillRule:"nonzero",tolerance});
}

// Native producer observations, not a required rendering raster.
const CLOCK_CONTENT_FORMAT=freezeTree({
 bitmapInfo:0x32006,pixelFormat:"RGB101010",bitsPerComponent:10,bitsPerPixel:32,
 alphaInfo:6,producerScale:2,colorMode:16,opaque:true,backgroundGPUMode:0,
 targetHeadroom:"unbounded",zeroValueDistance:1,oneValueDistance:-24,
 wordBits:{distance:[20,10],normalX:[10,10],normalY:[0,10],padding:[30,2]},
 coordinateSystem:"image x-right/y-down",nonzeroPaddingBits:3
});
export function nativeClockContentFormat(){return CLOCK_CONTENT_FORMAT;}
// Continuous endpoint projection; not a quantized texture.
export function clockContentLanes(distance,normal){
 if(!Number.isFinite(distance)||!finite(normal,2)||normal.some(v=>v< -1||v>1))throw RangeError("Finite logical distance and signed normal lanes required");
 return Object.freeze([Math.max(0,Math.min(1,(1-distance)/25)),(normal[0]+1)/2,(normal[1]+1)/2]);
}
const CLOCK_GRADIENT_CONTROL_POINTS=freezeTree([
 [[0,0],[0,0],[1,1],[1,1]],
 [[0,0],[0.6093800067901611,0.006630000192672014],[0.47124001383781433,0.9911500215530396],[1,1]]
]);
export function nativeClockGradientControlPoints(){return CLOCK_GRADIENT_CONTROL_POINTS;}
// Continuous mathematical curve qualified against native CPU timing function,
// not a recovered compositor shader.
export function clockGradientProgress(index,x){
 if((index!==0&&index!==1)||!Number.isFinite(x)||x<0||x>1)throw RangeError("Invalid clock gradient input");
 if(index===0||x===0||x===1)return x;
 const [,a,b]=CLOCK_GRADIENT_CONTROL_POINTS[index];
 const cubic=(t,p,q)=>{const u=1-t;return 3*u*u*t*p+3*u*t*t*q+t*t*t;};
 let t=x,lo=0,hi=1;
 for(let i=0;i<48;i++){
  const e=cubic(t,a[0],b[0])-x;if(Math.abs(e)<1e-14)break;
  if(e<0)lo=t;else hi=t;
  const u=1-t,d=3*(u*u*a[0]+2*u*t*(b[0]-a[0])+t*t*(1-b[0]));
  const next=t-e/d;t=next>lo&&next<hi?next:(lo+hi)/2;
 }
 return cubic(t,a[1],b[1]);
}

// 25F80 CoreText tab-free single-line flush arithmetic. Physical flush is
// explicit (the host chooses semantic alignment/RTL). Width zero is distinct.
export function resolvedClockFlushOffset(advance,trailingWhitespace,width,flush){
 if(![advance,trailingWhitespace,width,flush].every(Number.isFinite)||advance<0||trailingWhitespace<0||trailingWhitespace>advance||width<0||flush<0||flush>1)throw RangeError("Invalid resolved clock alignment");
 const x=width===0?0:flush*(width-(advance-trailingWhitespace));
 if(!Number.isFinite(x))throw RangeError("Clock alignment overflow");
 return x===0?0:x;
}
// Compose the recovered line-placement arithmetic with strict current-size
// original glyph controls. Tabs/newlines require an independently resolved origin.
export function clockGlassAlignedPlan(run,requestedSize,variant,box){
 if(run?.alignment?.mode!=="tab-free"||!box||!finite(box.baselineOrigin,2))throw RangeError("Tab-free native clock alignment metrics required");
 const flushOffset=resolvedClockFlushOffset(run.metrics?.[0],run.alignment.trailingWhitespace,box.width,box.flush);
 const baselineOrigin=[box.baselineOrigin[0]+flushOffset,box.baselineOrigin[1]];
 if(!baselineOrigin.every(Number.isFinite))throw RangeError("Clock alignment overflow");
 return Object.freeze({...clockGlassPlan(run,requestedSize,variant,baselineOrigin),baselineOrigin:Object.freeze(baselineOrigin),flushOffset});
}

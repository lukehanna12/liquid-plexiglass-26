// Direct finite public relations from DoFinances' sidebar-glass-oracle.js.
// 25F80 DesignLibrary selected branch: flags +0x20=0, +0x30=1, +0x40=1.
// Squared norm, square root, signed normalized distance and clamped linear mix.
// The caller's public min-dimension and style selection are still bounded.
function selectedRadiusInterpolation(x,lo,hi,ylo,yhi){
 const t=hi-lo,divisor=Math.sqrt(t*t);
 let u=0;
 if(divisor>2**-26){
  const delta=x-lo;
  u=Math.sqrt(delta*delta);
  if(x<lo)u=-u;
  u=u/divisor;
 }
 const weight=Math.min(1,Math.max(0,u));
 return ylo+(yhi-ylo)*weight;
}
// Additional finite paths in the same 316-byte retained fragment.
// The actual private state is caller-owned. Never take an unretained branch.
export function nativeResolvedRadiusInterpolation({coordinate,domain,values,flags,tail=null}={}){
 const pair=x=>Array.isArray(x)&&x.length===2&&x.every(Number.isFinite);
 if(!Number.isFinite(coordinate)||!pair(domain)||!pair(values)||domain[0]>domain[1]||!Array.isArray(flags)||flags.length!==3||!flags.every(x=>Number.isInteger(x)&&x>=0&&x<=255))
  throw RangeError("Invalid resolved radius interpolation operands");
 const [lo,hi]=domain,[ylo,yhi]=values,[direction,clamp30,clamp40]=flags;
 const norm=(x,a,b,tailRoute=false)=>{
  const d=b-a,length=Math.sqrt(d*d);
  if(!Number.isFinite(length))throw RangeError("Radius interpolation norm exhausted");
  if(length<=2**-26){
   if(tailRoute)throw RangeError("Unretained degenerate radius tail branch");
   return 0;
  }
  const delta=x-a,magnitude=Math.sqrt(delta*delta),u=(x<a?-magnitude:magnitude)/length;
  if(!Number.isFinite(u))throw RangeError("Radius interpolation coordinate exhausted");
  return u;
 };
 const clamp=u=>u>=0?(u>1?1:u):0;
 const mix=(a,b,t)=>{const value=a+(b-a)*t;if(!Number.isFinite(value))throw RangeError("Radius interpolation value exhausted");return value;};
 const u=norm(coordinate,lo,hi);
 if(clamp40===1||clamp30===1||u<=1)return mix(ylo,yhi,clamp(direction&1?1-u:u));
 if(!pair(tail)||direction&1)throw RangeError("Unretained radius tail branch");
 const end=hi+tail[0],last=tail[1];
 if(!Number.isFinite(end)||end<hi||last<yhi)throw RangeError("Unretained radius tail ordering branch");
 const t=clamp(norm(coordinate,hi,end,true));
 return mix(yhi,last,(t*t)*(3-(t+t)));
}
export function nativePublicBlurRadius(style,width,height){
 if(!["regular","clear"].includes(style)||![width,height].every(v=>Number.isFinite(v)&&v>=0))throw RangeError("Invalid public dimensions/material");
 const m=Math.min(width,height),hi=style==="regular"?160:120;
 // Mathematical endpoint extension for extreme finite public sizes; do not
 // let squared norm overflow outside the observed ordinary input domain.
 return style==="regular"?selectedRadiusInterpolation(Math.min(m,hi),48,hi,2,4):selectedRadiusInterpolation(Math.min(m,hi),48,hi,5,10);
}
export function observedBlurWord(radius,transformScale=1,surfaceScale=.25){
 if(![radius,transformScale,surfaceScale].every(v=>Number.isFinite(v)&&v>=0))throw RangeError("Invalid explicit blur inputs");
 const f=Math.fround;return f(f(radius)*f(f(transformScale*surfaceScale)*f(1.6)));
}
// Finite native read-back affine relation. Columns are axis images, not
// singular values. Use the effective layer transform, not a requested pose
// or viewport/device magnification.
export function nativeReadbackTransformScale(affine){
 if(!Array.isArray(affine)||affine.length!==4||!affine.every(Number.isFinite))throw RangeError("Invalid read-back affine");
 const [a,b,c,d]=affine,squared=Math.max(a*a+b*b,c*c+d*d);
 const scale=Number.isFinite(squared)&&squared>=2**-1022?Math.sqrt(squared):Math.max(Math.hypot(a,b),Math.hypot(c,d));
 if(!(scale>0)||!Number.isFinite(scale))throw RangeError("Invalid read-back transform scale");
 return scale;
}
// Explicit observed branch: caller supplies the cache word before mipmap
// selection and the actual Surface flags. No inference of upstream writers.
export function nativeResolvedBlur(radius,{readbackAffine,preMipmapScale,surfaceFlags}){
 if(!Number.isFinite(radius)||radius<0||!Number.isFinite(preMipmapScale)||preMipmapScale<=0||preMipmapScale>1||!Number.isInteger(surfaceFlags)||surfaceFlags<0||surfaceFlags>65535)throw RangeError("Invalid resolved blur operands");
 const f=Math.fround,transformScale=nativeReadbackTransformScale(readbackAffine),captureScale=f(preMipmapScale);
 const selectedSurfaceScale=f(captureScale*((surfaceFlags&128)!==0?.5:1));
 if(!(selectedSurfaceScale>0))throw RangeError("Native selected scale transport exhausted");
 const blurWord=observedBlurWord(radius,transformScale,selectedSurfaceScale);
 if(!Number.isFinite(blurWord))throw RangeError("Invalid blur word");
 return Object.freeze({transformScale,captureScale,selectedSurfaceScale,surfaceFlags,blurWord});
}
export function airTextureMipLOD(blurWord,distribution){
 if(![blurWord,distribution].every(v=>Number.isFinite(v)&&v>=0))throw RangeError("Invalid blur distribution");
 const f=Math.fround,t=f(f(blurWord)*f(distribution));return Math.max(0,Math.log2(t<2?f(f(.5*t)+1):t));
}

// Public CAFilter input layer scale and selected cached Surface scale are
// different quantities. The default below is the independently observed
// untransformed public offscreen branch, not a universal scale-selection law.
export function publicFilterScalars(style,width,height,{selectedSurfaceScale=.25,transformScale=1}={}){
 const radius=nativePublicBlurRadius(style,width,height),d=Math.min(width,height);
 if(!(d>0)||!Number.isFinite(selectedSurfaceScale)||selectedSurfaceScale<=0||!Number.isFinite(transformScale)||transformScale<=0)throw RangeError("Invalid filter geometry or selected scale");
 const regular=style==="regular";
 return Object.freeze({
  minDimension:d,innerAmount:Math.max(-60,regular?-.8*d:-d),innerHeight:Math.min(20,(regular?.25:.36)*d),
  outerAmount:0,outerHeight:0,bleedAmount:regular?.35*d:0,bleedHeight:regular?.35*d:0,
  shadowAmount:Math.min(75,.625*d),shadowHeight:.4*d,backdropScale:regular?.25:.5,
  radius,selectedSurfaceScale,transformScale,blurWord:observedBlurWord(radius,transformScale,selectedSurfaceScale),
  scope:"finite public SwiftUI CAFilter relations; selected Surface scale supplied or finite offscreen default; unresolved general producer"
 });
}

// Target helper body 1524c3ab...; 100 public cases, two independent runs.
// Inputs are the actual helper dimensions and two Float32 operands, not
// display pixel dimensions or zoom. The retained positive domain is finite.
export function nativeMipSelection(width,height,radiusOperand,otherOperand){
 if(![width,height].every(v=>Number.isInteger(v)&&v>0&&v<=0xffffffff)||![radiusOperand,otherOperand].every(v=>Number.isFinite(v)&&v>=0&&v<=1e8))throw RangeError("Outside validated helper operand domain");
 const f=Math.fround,p=f(f(otherOperand)*f(1.6)),q=f(f(radiusOperand)*f(1.6));
 if(!(p>=0&&q>=0&&Number.isFinite(p)&&Number.isFinite(q)))throw RangeError("Invalid f32 helper products");
 // The native helper calls log2f before floor/ceil. In particular, values
 // just below or above powers of two can round to the integer boundary.
 const dimension=Math.floor(f(Math.log2(f(Math.max(width,height)))))+1;
 const scale=Math.max(0,Math.ceil(f(Math.log2(p))))+1;
 const available=Math.min(dimension,scale===1&&p!==0?2:scale);
 const maximum=Math.max(0,available-1),logLevel=Math.max(0,Math.floor(f(Math.log2(q)))),level=Math.min(maximum,logLevel);
 // The cap affects alignment, not the selected level or reported mip count.
 const alignment=2**Math.min(available,7);
 return Object.freeze({available,maximum,level,logLevel,alignment,product:q,otherProduct:p,surfaceFlags:nativeMipSurfaceFlags(level)});
}
// Exact retained Surface flag predicate. The caller must supply the global
// byte if using a non-default branch; its unrestricted producer is not known.
export function nativeMipSurfaceFlags(level,globalByte=0){
 if(!Number.isSafeInteger(level)||level<0||!Number.isInteger(globalByte)||globalByte<0||globalByte>255)throw RangeError("Invalid Surface mip gate operands");
 return 2+(level!==0&&(globalByte&1)===0?128:0);
}
// Reproduce the native f64 fused operation size + f32(other)*5.6 exactly
// before final round-to-nearest-even. Integer bounds and a nonnegative f32
// operand keep the result normal and make power-of-two rescaling exact.
const f32Transport=new DataView(new ArrayBuffer(4));
function expandedSize(size,other){
 if(other===0)return size;
 f32Transport.setFloat32(0,other,true);
 const bits=f32Transport.getUint32(0,true),e=(bits>>>23)&255,m=(bits&0x7fffff)+(e?0x800000:0);
 const scale=(e?e-150:-149)-50;
 const n=(BigInt(size)<<BigInt(-scale))+BigInt(m)*BigInt(5.6*2**50);
 return Number(n)*2**scale;
}
export function nativeMipCaptureBounds(width,height,radiusOperand,otherOperand,bounds){
 if(!Array.isArray(bounds)||bounds.length!==4||!bounds.every(v=>Number.isSafeInteger(v)&&Math.abs(v)<=10_000_000)||bounds[2]<0||bounds[3]<0)throw RangeError("Invalid finite capture bounds");
 const mip=nativeMipSelection(width,height,radiusOperand,otherOperand),[x,y,w,h]=bounds;
 // The target bypasses expansion and alignment for empty bounds.
 if(!w||!h)return Object.freeze({...mip,paddedBounds:Object.freeze(bounds.slice())});
 const other=Math.fround(otherOperand),a=mip.alignment,ox=x-other*2.8,oy=y-other*2.8,sw=expandedSize(w,other),sh=expandedSize(h,other);
 const sx=Math.floor(ox/a),sy=Math.floor(oy/a),ex=Math.ceil(ox/a+sw/a),ey=Math.ceil(oy/a+sh/a);
 return Object.freeze({...mip,paddedBounds:Object.freeze([sx*a,sy*a,(ex-sx)*a,(ey-sy)*a])});
}
// Explicit native caller ABI. Capture scale is a supplied renderer operand,
// not inferred from browser zoom. The observed mip flag-to-scale branch is finite.
export function nativeBlurCaller({helperWidth,helperHeight,radius,otherRadius,captureScale,transformScale,globalMipGate=0}){
 if(![radius,otherRadius].every(v=>Number.isFinite(v)&&v>=0)||![captureScale,transformScale].every(v=>Number.isFinite(v)&&v>0)||captureScale>1)throw RangeError("Invalid native caller operands");
 // Native cache +0x1c is Float32, widened before the Double transform product.
 const f=Math.fround;captureScale=f(captureScale);if(!(captureScale>0))throw RangeError("Native cache scale transport exhausted");
 const factor=f(transformScale*captureScale),radiusOperand=f(f(radius)*factor),otherOperand=f(f(otherRadius)*factor);
 const mip=nativeMipSelection(helperWidth,helperHeight,radiusOperand,otherOperand);
 const surfaceFlags=nativeMipSurfaceFlags(mip.level,globalMipGate),selectedSurfaceScale=f(captureScale*((surfaceFlags&128)!==0?.5:1));
 if(!(selectedSurfaceScale>0))throw RangeError("Native selected scale transport exhausted");
 return Object.freeze({...mip,surfaceFlags,globalMipGate,factor,radiusOperand,otherOperand,captureScale,selectedSurfaceScale,transformScale,blurWord:observedBlurWord(radius,transformScale,selectedSurfaceScale)});
}
export function nativeBlurContext(style,width,height,{helperWidth,helperHeight,otherRadius,transformScale=1,globalMipGate=0}){
 const radius=nativePublicBlurRadius(style,width,height),captureScale=style==="regular"?.25:.5;
 return nativeBlurCaller({helperWidth,helperHeight,radius,otherRadius,captureScale,transformScale,globalMipGate});
}
// Exact CPU packing relation, separate from the continuous shader algebra.
export function nativeBlurAlpha([a0,a1,a2,a3]){
 const f=Math.fround;return [f(a0),f(f(a0)-f(a1)),f(f(a1)-f(a2)),f(f(a2)-f(a3))];
}
export function nativeComplexRefraction(inner,outer,[a0,a1,a2,a3]){
 const f=Math.fround;return Number(f(inner)!==0||f(outer)!==0||f(a0)!==f(a1)||f(a1)!==f(a2)||f(a2)!==f(a3));
}

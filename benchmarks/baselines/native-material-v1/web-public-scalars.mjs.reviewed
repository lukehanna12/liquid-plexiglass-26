import {sdfFma64} from "./native-field.mjs";
// Direct finite public relations from DoFinances' sidebar-glass-oracle.js.
// The general final blur scale is open in the Oracle.
export function nativePublicBlurRadius(style,width,height){
 if(!["regular","clear"].includes(style)||![width,height].every(v=>Number.isFinite(v)&&v>=0))throw RangeError("Invalid public dimensions/material");
 const m=Math.min(width,height);
 return style==="regular"?Math.min(4,Math.max(2,2+((m-48)/112)*2)):Math.min(10,Math.max(5,5+((m-48)/72)*5));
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

// Mounted inactive native public layout-to-filter relation. Explicit
// native layout coordinates and displayScale, never output/viewport zoom.
export function nativeMountedFilterScalars(style,rect,displayScale){
 if(!Array.isArray(rect)||rect.length!==4||!Array.from(rect).every(Number.isFinite)||rect[0]<0||rect[1]<0||rect[2]<=0||rect[3]<=0||!Number.isFinite(displayScale)||displayScale<=0)throw RangeError("Invalid mounted native layout");
 const [x,y,w,h]=rect,s=displayScale;
 const edge=v=>{const t=v*s;if(!Number.isSafeInteger(Math.round(t)))throw RangeError("Native layout coordinate exhausted");return Math.round(t);};
 const size=[Math.fround((edge(x+w)-edge(x))/s),Math.fround((edge(y+h)-edge(y))/s)];
 const end=1/s-1;
 if(!size.every(v=>Number.isFinite(v)&&v>0)||!Number.isFinite(end))throw RangeError("Native snapped geometry exhausted");
 const q=publicFilterScalars(style,...size);
 return Object.freeze({snappedSize:Object.freeze(size),innerAmount:q.innerAmount,innerHeight:q.innerHeight,bleedAmount:q.bleedAmount,bleedHeight:q.bleedHeight,shadowAmount:q.shadowAmount,shadowHeight:q.shadowHeight,radius:q.radius,refractionDistance0:-1,refractionDistance1:end});
}

// Mounted native public shape routes. This is a model-layer descriptor,
// not the private radius words, analytic shader mode or content texture.
const mountedShapes=["rectangle","capsule","circle","continuous","circular","uneven","triangle"];
function mountedShape(shape){
 if(!mountedShapes.includes(shape))throw RangeError("Unsupported mounted shape");
 return shape==="uneven"||shape==="triangle";
}
function mountedVector(v,n){
 return Array.isArray(v)&&v.length===n&&Array.from(v).every(Number.isFinite);
}
export function nativeMountedShapeBounds(shape,layoutSize){
 const contents=mountedShape(shape);
 if(!mountedVector(layoutSize,2)||layoutSize.some(x=>x<=0))throw RangeError("Invalid resolved layout size");
 const [w,h]=layoutSize,d=Math.min(w,h);
 const out=shape==="circle"?[(w-d)/2,(h-d)/2,d,d]:contents?[0,0,Math.fround(w),Math.fround(h)]:[0,0,w,h];
 if(!out.every(Number.isFinite)||out[2]<=0||out[3]<=0)throw RangeError("Invalid shape bounds");
 return Object.freeze(out);
}
// Twice projected model-layer AABB with intermediate local display-scale
// snapping. Explicit mounted wrapper affine [a,b,c,d,tx,ty], not viewport
// magnification. Analytic Float64 residuals and triangle Float32 residuals
// remain bounded; use read-back bounds for exact downstream evaluation.
export function nativeMountedTransformedShapeBounds(shape,layoutSize,affine,displayScale){
 const contents=mountedShape(shape);
 if(!mountedVector(layoutSize,2)||layoutSize.some(v=>v<=0)||!mountedVector(affine,6)||!Number.isFinite(displayScale)||displayScale<=0)throw RangeError("Invalid mounted projection input");
 const [a,b,c,d,x,y]=affine,det=a*d-b*c;
 if(!Number.isFinite(det)||det===0)throw RangeError("Singular mounted transform");
 const u=d/det,v=-b/det,k=-c/det,l=a/det,inv=[u,v,k,l,-(u*x+k*y),-(v*x+l*y)];
 if(!inv.every(Number.isFinite))throw RangeError("Mounted inverse overflow");
 const project=(r,t)=>{
  const [x,y,w,h]=r,[a,b,c,d,tx,ty]=t;
  const points=[x,x+w].flatMap(u=>[y,y+h].map(v=>[a*u+c*v+tx,b*u+d*v+ty]));
  if(!points.every(p=>p.every(Number.isFinite)))throw RangeError("Mounted projection overflow");
  const left=Math.min(...points.map(p=>p[0])),top=Math.min(...points.map(p=>p[1]));
  const out=[left,top,Math.max(...points.map(p=>p[0]))-left,Math.max(...points.map(p=>p[1]))-top];
  if(!out.every(Number.isFinite))throw RangeError("Mounted projection extent overflow");
  return out;
 };
 const q=project(project([0,0,...layoutSize],affine),inv),edge=t=>{const z=t*displayScale,r=Math.round(z);if(!Number.isSafeInteger(r))throw RangeError("Mounted projection exhausted");return r/displayScale;};
 const left=edge(q[0]),top=edge(q[1]),right=edge(q[0]+q[2]),bottom=edge(q[1]+q[3]);
 if(!(right>left&&bottom>top))throw RangeError("Mounted projection collapsed");
 let out=project(project([left,top,right-left,bottom-top],affine),inv);
 if(shape==="circle"){const [x,y,w,h]=out,d=Math.min(w,h);out=[x+(w-d)/2,y+(h-d)/2,d,d];}
 if(contents)out=out.map(Math.fround);
 if(shape==="triangle"){
  const [x,y,w,h]=out;
  const v=[[x+w/2,y],[x+w,y+h],[x,y+h]].map(p=>p.every(a=>Math.abs(a)<=32767)?p.map(Math.fround):p);
  const lo=[Math.min(...v.map(p=>p[0])),Math.min(...v.map(p=>p[1]))],hi=[Math.max(...v.map(p=>p[0])),Math.max(...v.map(p=>p[1]))];
  out=[...lo,hi[0]-lo[0],hi[1]-lo[1]].map(Math.fround);
 }
 if(!out.every(Number.isFinite)||out[2]<=0||out[3]<=0)throw RangeError("Mounted projection exhausted");
 return Object.freeze(out);
}
export function nativeMountedShapeElement(shape,style,backdropBounds,radius,displayScale){
 const contents=mountedShape(shape);
 if(!mountedVector(backdropBounds,4)||backdropBounds[2]<=0||backdropBounds[3]<=0||!Number.isFinite(radius)||radius<0||!Number.isFinite(displayScale)||displayScale<=0)throw RangeError("Invalid resolved mounted shape");
 const [x,y,w,h]=backdropBounds,d=Math.min(w,h),q=publicFilterScalars(style,w,h),end=1/displayScale-1;
 if(!Number.isFinite(end))throw RangeError("Invalid native display scale");
 if(contents&&!backdropBounds.every(v=>Math.fround(v)===v))throw RangeError("Expected resolved content-backed bounds");
 const pos=contents?[Math.floor(x-8),Math.floor(y-8)]:[x,y];
 const extent=contents?[Math.ceil(x+w+8)-pos[0],Math.ceil(y+h+8)-pos[1]]:[w,h];
 if(!extent.every(Number.isFinite)||contents&&(!pos.every(Number.isSafeInteger)||extent.some(v=>!Number.isSafeInteger(v)||v<=16)))throw RangeError("Native element extent exhausted");
 const cornerRadius=contents||shape==="rectangle"?0:shape==="circle"||shape==="capsule"?d/2:Math.min(radius,d/2);
 const scalars=Object.freeze({snappedSize:Object.freeze([w,h]),innerAmount:q.innerAmount,innerHeight:q.innerHeight,bleedAmount:q.bleedAmount,bleedHeight:q.bleedHeight,shadowAmount:q.shadowAmount,shadowHeight:q.shadowHeight,radius:q.radius,refractionDistance0:-1,refractionDistance1:end});
 return Object.freeze({mode:contents?"contents":"bounds",cornerCurve:shape==="capsule"||shape==="continuous"?"continuous":"circular",elementBounds:Object.freeze([0,0,...extent]),elementPosition:Object.freeze(pos),cornerRadius,contentsOneValueDistance:contents?-q.innerHeight:1,contentsZeroValueDistance:contents?8:0,scalars});
}

// Direct public CoreGraphics binary64 composition: first a, then b.
// Finite arithmetic only; not a private transform-object producer.
export function nativePublicAffineConcat(a,b){
 if(!mountedVector(a,6)||!mountedVector(b,6))throw RangeError("Invalid public affine");
 const [x,y,z,w,u,v]=a,[A,B,C,D,U,V]=b;
 const out=[sdfFma64(A,x,C*y),sdfFma64(B,x,D*y),sdfFma64(A,z,C*w),sdfFma64(B,z,D*w),sdfFma64(A,u,C*v)+U,sdfFma64(B,u,D*v)+V];
 if(!out.every(Number.isFinite))throw RangeError("Public affine composition exhausted");
 return Object.freeze(out);
}
export function nativePublicAffinePoint(t,p){
 if(!mountedVector(t,6)||!mountedVector(p,2))throw RangeError("Invalid public affine point");
 const [a,b,c,d,tx,ty]=t,[x,y]=p;
 const out=[sdfFma64(a,x,c*y)+tx,sdfFma64(b,x,d*y)+ty];
 if(!out.every(Number.isFinite))throw RangeError("Public affine point exhausted");
 return Object.freeze(out);
}
// Adjacent mounted transformEffect modifiers in application order. A clip
// boundary is a separate stage and must not be fused into this group.
// Exact-zero rounded determinant was discarded on the observed public route.
// Position is a bounded reconstruction; read-back is required for exact joins.
export function nativeMountedAffineChain(stages,baseOrigin,layoutWidth,rtl=false){
 if(!Array.isArray(stages)||stages.length>1024||!Array.from(stages).every(t=>mountedVector(t,6)))throw RangeError("Invalid mounted affine chain");
 const I=[1,0,0,1,0,0],origin=nativeMountedAffine(I,baseOrigin,layoutWidth,rtl);
 let composed=I,local=[0,0],position=origin.position,discarded=0;
 for(const t of stages){
  const [a,b,c,d]=t,det=a*d-b*c;
  if(!Number.isFinite(det))throw RangeError("Mounted affine determinant exhausted");
  if(det===0){discarded++;continue;}
  const step=nativeMountedAffine(t,[0,0],layoutWidth,rtl);
  const absolute=nativeMountedAffine(t,baseOrigin,layoutWidth,rtl);
  const [A,B,C,D]=step.lanes,[x,y]=local;
  position=nativePublicAffinePoint([A,B,C,D,...absolute.position],local);
  local=nativePublicAffinePoint([A,B,C,D,...step.position],local);
  composed=nativePublicAffineConcat(composed,t);
 }
 const lanes=nativeMountedAffine(composed,[0,0],layoutWidth,rtl).lanes;
 return Object.freeze({lanes,position,discarded});
}

// Explicit requested public affine, paired native identity layout origin
// and snapped width. CA wrapper matrix is not a private SDF transform.
export function nativeMountedAffine(affine,baseOrigin,layoutWidth,rtl=false){
 if(!mountedVector(affine,6)||!mountedVector(baseOrigin,2)||!Number.isFinite(layoutWidth)||layoutWidth<=0||typeof rtl!=="boolean")throw RangeError("Invalid mounted affine operands");
 const [a,b,c,d,tx,ty]=affine,[x,y]=baseOrigin,w=layoutWidth;
 const lanes=[a,rtl?-b:b,rtl?-c:c,d].map(v=>v===0?0:v);
 const position=rtl?[x+(w-(a*w+tx)),y+(w*b+ty)]:[x+tx,y+ty];
 if(!position.every(Number.isFinite))throw RangeError("Mounted affine position overflow");
 return Object.freeze({lanes:Object.freeze(lanes),position:Object.freeze(position)});
}
// Metadata only for the observed 2x content-backed SDF image branch.
// No allocation, native source pixels, GPU resource or default density.
export function nativeObservedSdfContentImage(elementSize){
 if(!mountedVector(elementSize,2)||!elementSize.every(v=>Number.isSafeInteger(v)&&v>0&&v<=0x1fffffff))throw RangeError("Invalid content image dimensions");
 const width=2*elementSize[0],height=2*elementSize[1];
 return Object.freeze({width,height,bytesPerRow:4*width,bitsPerComponent:10,bitsPerPixel:32,alphaInfo:6,colorSpace:"kCGColorSpaceSRGB"});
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

// Explicit public CoreGraphics value relation, not the private SDF clip selector.
function nativePublicStandardRect(r){
  if(!Array.isArray(r)||r.length!==4||!Array.from(r).every(Number.isFinite)||Math.max(Math.abs(r[2]),Math.abs(r[3]))===Number.MAX_VALUE)throw RangeError("Invalid public rectangle");
  const [x,y,w,h]=r,s=[w<0?x+w:x,h<0?y+h:y,Math.abs(w),Math.abs(h)];
  for(let k=0;k<2;k++){const end=s[k]+s[k+2];if(!Number.isFinite(s[k])||!Number.isFinite(end)||s[k+2]>0&&end===s[k])throw RangeError("Public rectangle transport exhausted");}
  return Object.freeze(s);
}
export function nativePublicRectRelations(a,b){
 a=nativePublicStandardRect(a);b=nativePublicStandardRect(b);
 const ae=[a[0]+a[2],a[1]+a[3]],be=[b[0]+b[2],b[1]+b[3]];
 const l=[Math.max(a[0],b[0]),Math.max(a[1],b[1])],h=[Math.min(ae[0],be[0]),Math.min(ae[1],be[1])];
 const intersection=h[0]<l[0]||h[1]<l[1]?null:Object.freeze([l[0],l[1],h[0]-l[0],h[1]-l[1]]);
 const u=[Math.min(a[0],b[0]),Math.min(a[1],b[1])],union=Object.freeze([u[0],u[1],Math.max(ae[0],be[0])-u[0],Math.max(ae[1],be[1])-u[1]]);
 if(!union.every(Number.isFinite))throw RangeError("Public rectangle union exhausted");
 const intersects=[0,1].every(k=>a[k]===b[k]||a[k]<be[k]&&b[k]<ae[k]);
 return Object.freeze({standardizedA:a,standardizedB:b,intersection,union,intersects,intersectionEmpty:intersection===null||intersection[2]===0||intersection[3]===0});
}

// Public destination AABB: four corners, Pass 05 ordered fused affine point.
// This is not the private clip-space selector or a polygon intersection.
export function nativePublicRectTransform(r,t){
 const [x,y,w,h]=nativePublicStandardRect(r),lo=[Infinity,Infinity],hi=[-Infinity,-Infinity];
 for(const u of [x,x+w])for(const v of [y,y+h]){
  const p=nativePublicAffinePoint(t,[u,v]);
  for(let k=0;k<2;k++){lo[k]=Math.min(lo[k],p[k]);hi[k]=Math.max(hi[k],p[k]);}
 }
 const out=[lo[0],lo[1],hi[0]-lo[0],hi[1]-lo[1]];
 if(!out.every(Number.isFinite))throw RangeError("Public rectangle projection exhausted");
 return Object.freeze(out);
}

// Explicit mounted model-layer shape family, with collapsed geometry and
// content metadata. Never translate these values to private raw descriptor words.
const publicMountedRoutes=["rectangle","capsule","circle","continuous","circular","uneven","triangle","circularCapsule","equalUneven","circularUneven"];
export function nativePublicMountedShapeRoute(shape,style,backdropBounds,radius){
 if(!publicMountedRoutes.includes(shape)||!["regular","clear"].includes(style)||!mountedVector(backdropBounds,4)||backdropBounds[2]<0||backdropBounds[3]<0||!Number.isFinite(radius)||radius<0)throw RangeError("Invalid resolved public shape route");
 const contents=["uneven","triangle","equalUneven","circularUneven"].includes(shape),[x,y,w,h]=backdropBounds,d=Math.min(w,h);
 if(contents&&!backdropBounds.every(v=>Math.fround(v)===v))throw RangeError("Expected resolved content-backed bounds");
 const cornerRadius=contents||shape==="rectangle"?0:["capsule","circle","circularCapsule"].includes(shape)?d/2:Math.min(radius,d/2);
 const continuous=shape==="continuous"&&radius>0||shape==="capsule"&&d>0;
 const pos=contents?[Math.floor(x-8),Math.floor(y-8)]:[x,y];
 const extent=contents?[Math.ceil(x+w+8)-pos[0],Math.ceil(y+h+8)-pos[1]]:[w,h];
 if(!extent.every(Number.isFinite)||contents&&(!pos.every(Number.isSafeInteger)||extent.some(v=>v<16)))throw RangeError("Public shape route transport exhausted");
 return Object.freeze({mode:contents?"contents":"bounds",cornerCurve:continuous?"continuous":"circular",elementBounds:Object.freeze([0,0,...extent]),elementPosition:Object.freeze(pos),cornerRadius,contentsOneValueDistance:contents?-Math.min(20,Math.max(2,(style==="regular"?.25:.36)*d)):1,contentsZeroValueDistance:contents?8:0,contentsScale:contents?2:1,contentImage:contents?nativeObservedSdfContentImage(extent):null});
}

// Candidate only for the observed positive-size explicit scalar analytic
// route. The caller must establish descriptor/cache/indirect branch presence.
export function nativePublicAnalyticRadiusCandidate(shape,backdropBounds,radius){
 const q=nativePublicMountedShapeRoute(shape,"clear",backdropBounds,radius);
 if(q.mode!=="bounds"||backdropBounds[2]===0||backdropBounds[3]===0)return null;
 const r=Math.fround(q.cornerRadius);
 if(!Number.isFinite(r))throw RangeError("Public analytic radius transport exhausted");
 const v=new DataView(new ArrayBuffer(4));v.setFloat32(0,r===0?0:r);
 return Object.freeze({radiusBits:v.getUint32(0),maskedShapeWord:q.cornerCurve==="continuous"?1:0});
}

// Resolved QuartzCore capture scale: actual layer word and renderer reciprocal
// control are supplied. The nonzero override branch is instruction-derived;
// retained public cases exercise only control zero. No source texture claim.
export function nativeCaptureScale(rawLayerScale,rendererReciprocal=0){
 const f=Math.fround;
 if(typeof rawLayerScale!=="number"||!Number.isFinite(f(rawLayerScale))||!Number.isInteger(rendererReciprocal)||rendererReciprocal<0||rendererReciprocal>0xffffffff)throw RangeError("Invalid capture scale operands");
 return rendererReciprocal===0?f(Math.max(.01,Math.min(1,f(rawLayerScale)))):f(1/f(rendererReciprocal));
}
// Compose only the explicitly resolved CPU helper path. Bounds are the
// caller's integer helper bounds, not CABackdropLayer model or output bounds.
export function nativeCaptureDescriptor({rawLayerScale,rendererReciprocal=0,helperWidth,helperHeight,bounds,radius,otherRadius,readbackAffine,globalMipGate=0,surfaceFlags}){
 const captureScale=nativeCaptureScale(rawLayerScale,rendererReciprocal),transformScale=nativeReadbackTransformScale(readbackAffine);
 const caller=nativeBlurCaller({helperWidth,helperHeight,radius,otherRadius,captureScale,transformScale,globalMipGate});
 if(!Number.isInteger(surfaceFlags)||surfaceFlags!==caller.surfaceFlags)throw RangeError("Unqualified capture Surface flags");
 const helper=nativeMipCaptureBounds(helperWidth,helperHeight,caller.radiusOperand,caller.otherOperand,bounds);
 return Object.freeze({...caller,paddedBounds:helper.paddedBounds});
}


// Retained capture_backdrop local rectangle snap, with resolved grid step
// and bypass (alternate path or capture selector bit 0) supplied by the host.
// This is a Double coordinate operation, not the actual allocation producer.
export function nativeCaptureGridRect(bounds,gridStep,bypass=false){
 if(!Array.isArray(bounds)||bounds.length!==4||!Array.from(bounds).every(v=>Number.isFinite(v)&&Math.abs(v)<Number.MAX_VALUE)||bounds[2]<=0||bounds[3]<=0||!Number.isFinite(gridStep)||gridStep<=0||typeof bypass!=="boolean")throw RangeError("Invalid resolved capture grid");
 if(bypass||gridStep===1)return Object.freeze([...bounds]);
 const inv=1/gridStep;
 if(!Number.isFinite(inv))throw RangeError("Exhausted capture grid reciprocal");
 const [x,y,w,h]=inv===1?bounds:bounds.map(v=>v*inv);
 if(![x,y,w,h].every(v=>Number.isFinite(v)&&Math.abs(v)<Number.MAX_VALUE)||w<=0||h<=0)throw RangeError("Exhausted capture grid rectangle");
 const sx=Math.floor(x),sy=Math.floor(y);
 const sw=Math.ceil(x+w)-sx,sh=Math.ceil(y+h)-sy;
 const out=[sx*gridStep,sy*gridStep,sw*gridStep,sh*gridStep];
 if(!out.every(Number.isFinite))throw RangeError("Exhausted capture grid output");
 return Object.freeze(out);
}


// Retained prepare_blur_mipmap entry uses Surface gate words, separately
// loaded height and the copied 16-byte bounds. No texture allocation or
// native resource identity is inferred from these CPU fields.
export function nativeCaptureSurfaceDescriptor({surface,...options}){
 if(surface===null)return null;
 if(!surface||!Array.isArray(surface.gateWords)||surface.gateWords.length!==2||!Array.from(surface.gateWords).every(v=>Number.isInteger(v)&&v>=0&&v<=0xffffffff))throw RangeError("Invalid resolved capture Surface gates");
 if(surface.gateWords.includes(0))return null;
 const other=options.otherRadius;
 if(typeof other!=="number"||!Number.isFinite(Math.fround(other))||other<0)throw RangeError("Invalid resolved backdrop group other word");
 if(Math.fround(other)===0)return null;
 const {bounds,heightWord}=surface;
 if(!Array.isArray(bounds)||bounds.length!==4||!Array.from(bounds).every(Number.isInteger)||!Number.isInteger(heightWord)||heightWord<=0||heightWord>0xffffffff)throw RangeError("Invalid resolved capture Surface rectangle");
 const descriptor=nativeCaptureDescriptor({...options,helperWidth:bounds[2],helperHeight:heightWord,bounds});
 // +0x18 feeds helper operands; +0x1c is independently read before
 // optional mipmap halving. Never substitute the raw capture word for it.
 const resolved=nativeResolvedBlur(options.radius,{readbackAffine:options.readbackAffine,preMipmapScale:options.preMipmapScale,surfaceFlags:options.surfaceFlags});
 return Object.freeze({...descriptor,preMipmapScale:resolved.captureScale,selectedSurfaceScale:resolved.selectedSurfaceScale,blurWord:resolved.blurWord});
}


// Pass 15: exact scalar arithmetic on explicitly resolved material extrema.
// Container analytic bounds retain Double; content-backed standalone layout
// may narrow to Float32 before this entry. The activation/size producer is
// deliberately not inferred from a current presentation rectangle.
export function nativeMaterialScalars(style,scheme,profile,minDimension,maxDimension,displayScale){
 if(!["regular","clear"].includes(style)||!["dark","light"].includes(scheme)||!["active","inactive"].includes(profile)||
    ![minDimension,maxDimension,displayScale].every(Number.isFinite)||minDimension<0||maxDimension<minDimension||
    maxDimension>380||displayScale<.625||displayScale>6.25||
    profile==="active"&&(minDimension<8||maxDimension>200||displayScale!==2))throw RangeError("Outside qualified material operands");
 const regular=style==="regular",active=profile==="active",lo=minDimension,hi=maxDimension,f=Math.fround;
 const t=Math.max(0,Math.min(1,(hi-48)/112)),b=Math.max(0,Math.min(1,(hi-64)/96));
 const filter=Object.freeze({
  minDimension:lo,maxDimension:hi,
  blurRadius:active?(regular?4/3+(4-4/3)*t:1):nativePublicBlurRadius(style,hi,hi),
  innerAmount:lo===0?0:Math.max(-60,(regular?-.8:-1)*lo),innerHeight:Math.min(20,(regular?.25:.36)*lo),
  outerAmount:active?.2*hi:0,outerHeight:active?.125*hi:0,
  bleedAmount:regular?.35*hi:0,bleedHeight:regular?.35*hi:0,
  bleedBlurRadius:active&&regular&&hi>64?.7*hi:0,bleedOpacity:active&&regular?f(f(scheme==="light"?.5:.8)*f(b)):0,
  shadowAmount:Math.min(75,.625*hi),shadowHeight:.4*hi,shadowRadius:active&&regular?24:0,
  shadowBlurRadius:active&&regular&&hi>64?40:0,
  shadowOpacity:active&&regular?f(.25+f(f(f(scheme==="light"?.5:.4)-.25)*f(1-t))):0,
  shadowVibrancyContribution:active&&regular?b:0,
  sdrShadowOpacity:active?f(f(.08)+f(f(.16)*f(t))):0,
  blurDistance0:active?-.5*lo:0,blurDistance4:active&&regular?.2*hi:0
 });
 return Object.freeze({style,scheme,profile,filter,refractionDistance0:-1,refractionDistance1:1/displayScale-1,
  blurDistances:Object.freeze([filter.blurDistance0,active?-1:0,0,0,filter.blurDistance4]),
  blurOpacities:Object.freeze([1,active?.5:1,active?.5:1,1,1]),
  refractionOpacity:active&&regular?f(.3):0,
  sdrGradientDistances:Object.freeze(active?[-1,-.5]:[0,0]),
  sdrHoldingToneEnabled:active,sdrHoldingToneWhite:active?f(.97):1,
  shadowDistanceOffset:0,faceOpacity:1,bleedDistances:Object.freeze([1,0]),clampPreserveHue:false,maxHeadroom:9999
 });
}

// Fresh offscreen NSGlassEffectView, non-key inactive, no active inference.
// A standardized empty model may have filter scalars but not a drawable
// capture. A display zoom is not a material dimension or surface scale.
export function nativeAppKitInactiveMaterial(style,scheme,rect){
 const frame=nativePublicStandardRect(rect),d=Math.min(frame[2],frame[3]);
 const material=nativeMaterialScalars(style,scheme,"inactive",d,d,2);
 return Object.freeze({frame,material,rawLayerScale:style==="regular"?.25:.5,empty:frame[2]===0||frame[3]===0});
}

// Explicit producer chain. Ordinary +0x18 -> +0x1c copy is the default;
// alternate writers and distinct render affine must be supplied explicitly.
// The global gate and actual integer helper dimensions are never inferred.
export function nativeMaterialBlurChain({radius,otherRadius,rawLayerScale,rendererReciprocal,helperWidth,helperHeight,readbackAffine,globalMipGate,preMipmapScale,renderAffine}){
 if(![radius,otherRadius].every(v=>Number.isFinite(v)&&v>=0&&Number.isFinite(Math.fround(v)))||
    Object.is(radius,-0)||!(Math.fround(otherRadius)>0)||!Number.isInteger(rendererReciprocal)||!Number.isInteger(globalMipGate))throw RangeError("Invalid explicit material chain operands");
 const f=Math.fround,captureScale=nativeCaptureScale(rawLayerScale,rendererReciprocal),transformScale=nativeReadbackTransformScale(readbackAffine);
 const h=nativeBlurCaller({helperWidth,helperHeight,radius,otherRadius,captureScale,transformScale,globalMipGate});
 const resolved=nativeResolvedBlur(radius,{readbackAffine:renderAffine??readbackAffine,preMipmapScale:preMipmapScale??captureScale,surfaceFlags:h.surfaceFlags});
 const uniformFactor=f(f(resolved.transformScale*resolved.selectedSurfaceScale)*f(1.6)),word=resolved.blurWord;
 const v=new DataView(new ArrayBuffer(4));v.setFloat32(0,word,true);
 return Object.freeze({...h,physicalRadius:radius,groupRadius:f(radius),groupOtherRadius:f(otherRadius),
  preMipmapScale:resolved.captureScale,renderTransformScale:resolved.transformScale,selectedSurfaceScale:resolved.selectedSurfaceScale,
  uniformFactor,blurWord:word,blurWordBits:v.getUint32(0,true)});
}

// A word transport only: retain every non-blur byte, including opaque half
// fields and SDF prefix. The template must already belong to this layout.
export function nativeBindMaterialBlurWord(template,blurWordBits){
 if(!(template instanceof Uint8Array)||![224,264,272].includes(template.length)||!Number.isInteger(blurWordBits)||blurWordBits<0||blurWordBits>0x7f7fffff)
  throw RangeError("Invalid resolved blur binding");
 const out=Uint8Array.from(template),offset=out.length===224?40:88;
 new DataView(out.buffer).setUint32(offset,blurWordBits,true);
 return out;
}

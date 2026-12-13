// Continuous explicit no-bleed LPH AIR base operator, SSA lines 71-698.
// Private operands are supplied. Native half/fast-math execution is separate.
import {half,nativeFma32} from "./native-field.mjs";
import {binary16Bits,decodeBinary16} from "./binary16.mjs";
import {refractionEnvelope} from "./reference.mjs";
import {airLPHComposite,AIR_LPH_EPSILON} from "./air-material.mjs";
const sat=x=>Math.max(0,Math.min(1,x)),mix=(a,b,t)=>a+(b-a)*t;
const SHADOW_POLY=Object.freeze([0x1a0d,0xa869,0x3162,0xb87c,0x3800].map(decodeBinary16));
const valid=(x,n)=>Array.isArray(x)&&x.length===n&&x.every(Number.isFinite);
const unit=x=>Number.isFinite(x)&&x>=0&&x<=1;
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const snap=v=>Math.abs(v)<AIR_LPH_EPSILON?0:v;
const zero=()=>[0,0,0,0];
export function continuousAirLOD(x){
 if(!Number.isFinite(x))throw RangeError("Finite blur operand required");
 const a=x<2?.5*x+1:x;
 if(!(a>0))throw RangeError("Outside positive AIR logarithm domain");
 return Math.max(0,Math.log2(a));
}
export function airCoverage(distance,fwidth,opacity=1){
 if(![distance,fwidth].every(Number.isFinite)||fwidth<0||!unit(opacity))throw RangeError("Invalid AIR coverage");
 return opacity*sat(.5-distance/Math.max(fwidth,AIR_LPH_EPSILON));
}
// Explicit sampled-SDF coverage candidate; verified on the retained
// native auxiliary texture/owned face-only corpus. Inputs are resolved
// half words, not inferred sampler or hardware derivative execution.
export function sampledSdfCoverageWordV1(distanceWord,derivativeWidthWord,opacityWord){
 const words=[distanceWord,derivativeWidthWord,opacityWord];
 if(!words.every(x=>Number.isInteger(x)&&x>=0&&x<=65535))throw RangeError("Explicit binary16 words required");
 const [d,w,a]=words.map(decodeBinary16);
 if(![d,w,a].every(Number.isFinite)||w<0||a<0||a>1.0625)throw RangeError("Outside observed sampled SDF input domain");
 const q=decodeBinary16(binary16Bits(-d/Math.max(w,decodeBinary16(0x068e))));
 const c=decodeBinary16(binary16Bits(sat(.5+q)));
 const out=binary16Bits(a*c);
 if(decodeBinary16(out)>1)throw RangeError("Outside observed sampled SDF coverage domain");
 return out===0x8000?0:out;
}
// Exported native field/gradient routes with independently resolved seed and
// neighbor operands. These are not the specialized control-image producers.
const finiteHalfWordV1=w=>{if(!Number.isInteger(w)||w<0||w>65535||!Number.isFinite(decodeBinary16(w)))throw RangeError("Finite half word required");return decodeBinary16(w);};
const fieldHalfV1=x=>{const w=binary16Bits(x);if(!Number.isFinite(decodeBinary16(w)))throw RangeError("Half result exhausted");return w;};
export function explicitSdfFieldWordV1(point,seed,pointAlpha,seedAlpha,threshold,scale,bias){
 if(![point,seed].every(v=>Array.isArray(v)&&v.length===2&&v.every(x=>Number.isInteger(x)&&x>=0&&x<=65535))||![threshold,scale,bias].every(x=>Number.isFinite(Math.fround(x))))throw RangeError("Explicit finite field operands required");
 const a=finiteHalfWordV1(pointAlpha),b=finiteHalfWordV1(seedAlpha),f=Math.fround;
 if(a<0||a>1||b<0||b>1)throw RangeError("Outside explicit alpha domain");
 const dx=f(point[0]-seed[0]),dy=f(point[1]-seed[1]);
 const d=f(Math.sqrt(f(f(dx*dx)+f(dy*dy))))*(a>f(threshold)?-1:1);
 const z=f(f(f(f(d+.5)-b)*f(scale))+f(bias));
 return [fieldHalfV1(z),0,0,0x3c00];
}
export function explicitSdfGradientWordV1(center,left,right,up,down,scale,bias,normalScale,normalBias){
 const [c,l,r,u,d]=[center,left,right,up,down].map(finiteHalfWordV1),f=Math.fround;
 if(![scale,bias,normalScale,normalBias].every(x=>Number.isFinite(f(x))))throw RangeError("Explicit finite gradient operands required");
 const x=f(r-l),y=f(u-d),n=Math.sqrt(x*x+y*y);
 if(!(n>0))throw RangeError("Degenerate gradient is unresolved");
 const hs=finiteHalfWordV1(fieldHalfV1(f(normalScale))),hb=finiteHalfWordV1(fieldHalfV1(f(normalBias)));
 const v=[x,y].map(z=>fieldHalfV1(hs*finiteHalfWordV1(fieldHalfV1(z/n))+hb));
 return [fieldHalfV1(f(f(f(scale)*c)+f(bias))),...v,0x3c00];
}
// Two observed 25F80 terminal zero-width ramps: active window and clock text.
// The positive-side limiting step is analytic; exact equality is portable.
const materializationBlurStep=u=>{const p=u.faceOpacity,[a,b,c,d]=u.blurWeights,[x,y,z,w]=u.blurDistances,k=p*(.2+.3*p);return p>0&&a===p&&x<y&&y===-p&&z===0&&w===0&&c===0&&b>0&&d<0&&Math.abs(b-(p-k))<=.002*p&&Math.abs(d+k)<=.002*p;};
export const windowBlurStep=u=>materializationBlurStep(u)||u.blurDistances[1]===-1&&u.blurDistances[2]===0&&u.blurDistances[3]===0&&(u.blurDistances[0]<-1&&u.blurWeights.every((x,i)=>x===[1,.5,0,-.5][i])||u.blurDistances[0]===-24&&u.blurWeights.every((x,i)=>x===[.5,-.5,.5,-.5][i]));
// Captured LiftPortal base264 arguments: two terminal zero-width lanes.
const nativeLiftBlur=u=>u.blurDistances.every((x,i)=>x===[-10,0,0,0][i])&&u.blurWeights.every((x,i)=>x===[0,-.25,-.35009765625,-.199951171875][i]);
export const airBlurStep=(u,i)=>i===2&&windowBlurStep(u)||i>=1&&nativeLiftBlur(u);
export function validateAirUniforms(u){
 if(!u||!valid(u.displacementMatrix,4)||!valid(u.faceRows,12)||!valid(u.shadowRows,12)||!valid(u.blurWeights,4)||!valid(u.blurDistances,4)||
 ![u.innerAmount,u.innerHeight,u.outerAmount,u.outerHeight,u.blurWord,u.shadowAmount,u.shadowHeight,u.shadowDistanceOffset,u.shadowCoverageScale,u.shadowBlurWord,u.holdingStart,u.holdingEnd,u.holdingWhite,u.clampLimit,u.edr,u.outerStart,u.outerEnd].every(Number.isFinite)||
 u.innerHeight<=0||u.outerHeight<=0||u.shadowHeight<=0||u.blurWord<0||u.shadowBlurWord<0||u.shadowCoverageScale<0||u.edr<0||(u.complex&&u.outerOpacity>0&&u.outerEnd===u.outerStart)||u.holdingEnd<u.holdingStart||
 ![u.faceOpacity,u.shadowOpacity,u.shadowFaceOpacity,u.outerOpacity,u.holdingOpacity].every(unit)||
 !(unit(u.shadowBaseAlpha)||nativeLiftBlur(u)&&u.shadowFaceOpacity===0&&u.shadowBaseAlpha===Math.fround(1.08)||u.shadowBaseAlpha===Math.fround(1.091428518295288)&&u.shadowFaceOpacity===0&&u.shadowAmount===14&&u.shadowOpacity===0.0999755859375&&u.blurWord===0&&u.blurWeights.every(x=>x===0)&&u.blurDistances.join(",")==="-10,0,0,0"&&u.shadowCoverageScale===.125&&u.innerAmount===-14)||
 typeof u.complex!=="boolean"||typeof u.preserveHue!=="boolean"||
 u.blurDistances.some((v,i)=>i>0&&(v<u.blurDistances[i-1]||v===u.blurDistances[i-1]&&u.blurWeights[i]!==0&&!airBlurStep(u,i-1))))throw RangeError("Invalid explicit AIR operands");
 return u;
}
function matrix(rows,rgb,scale=1){
 const out=[0,0,0];
 for(let i=0;i<3;i++){const j=4*i;out[i]=scale*(0+rows[j]*rgb[0]+rows[j+1]*rgb[1]+rows[j+2]*rgb[2])+rows[j+3];}
 return out;
}
function distribution(d,u){
 let sum=0;
 for(let i=0;i<3;i++){const v=u.blurDistances[i],next=u.blurDistances[i+1],w=u.blurWeights[i+1];sum+=w===0?0:w*(next===v?Number(d>v):sat((d-v)/(next-v)));}
 return u.blurWeights[0]-sum;
}
// glass_background_lph AIR lines 513-628; host-resolved bleed operands.
export function validateAirBleed(b){
 if(!b||!valid(b.rows,12)||!valid(b.darken,2)||![b.amount,b.height,b.blurWord,b.start,b.end,b.opacity].every(Number.isFinite)||b.height<=0||b.blurWord<0||!unit(b.opacity)||b.start===b.end&&b.opacity!==0)throw RangeError("Invalid AIR bleed operands");
 return b;
}
const BLEED_LUMA=[0x32cd,0x39b9,0x2c9d].map(decodeBinary16);
export function evaluateAirNoBleed(p,u,sample){return evaluateAirBackground(p,u,sample,null);}
export function evaluateAirBackground(p,u,sample,bleed=null,finiteRefraction=null){
 if(finiteRefraction?.background===true)return evaluateFiniteBackground(p,u,sample,bleed,finiteRefraction);
 if(finiteRefraction!==null)return evaluateFiniteRefraction(p,u,sample,bleed,finiteRefraction);
 if(bleed!==null)validateAirBleed(bleed);
 validateAirUniforms(u);
 if(!p||!valid(p.uv,2)||!valid(p.normal,2)||!Number.isFinite(p.distance)||!Number.isFinite(p.shadowDistance)||!unit(p.coverage)||!unit(p.shadowShapeOpacity)||typeof sample!=="function")throw RangeError("Invalid explicit AIR point");
 const n=[dot(u.displacementMatrix.slice(0,2),p.normal),dot(u.displacementMatrix.slice(2),p.normal)];
 const displaced=d=>p.uv.map((v,i)=>v+n[i]*d);
 const read=(uv,lod)=>{
  if(!valid(uv,2))throw RangeError("Nonfinite AIR coordinate");
  const c=sample(uv,lod);
  if(!valid(c,4)||!unit(c[3]))throw RangeError("Invalid premultiplied source sample");
  return c;
 };
 let shadow=zero(),face=zero(),innerLOD=null,outerLOD=null,shadowLOD=null,shadowWeight=0;
 if(p.coverage<1){
  const d=p.distance+u.shadowDistanceOffset;
  const shift=refractionEnvelope(d,u.shadowAmount,u.shadowHeight).displacement;
  const t=4*sat(.25*u.shadowCoverageScale*p.shadowDistance+.5)-2,z=t*t;
  shadowWeight=((((SHADOW_POLY[0]*z+SHADOW_POLY[1])*z+SHADOW_POLY[2])*z+SHADOW_POLY[3])*t+SHADOW_POLY[4])*p.shadowShapeOpacity*u.shadowOpacity;
  if(shadowWeight<AIR_LPH_EPSILON&&p.coverage===0)return {rgba:zero(),discarded:true,innerLOD,outerLOD,shadowLOD,shadowWeight};
  let rgb,alpha;
  if(u.shadowFaceOpacity>AIR_LPH_EPSILON){
   shadowLOD=continuousAirLOD(u.shadowBlurWord);
   const src=read(displaced(shift),shadowLOD),straight=src.slice(0,3).map(v=>snap(v/Math.max(src[3],AIR_LPH_EPSILON)));
   rgb=matrix(u.shadowRows,straight,u.shadowFaceOpacity);
   alpha=mix(u.shadowBaseAlpha,1,u.shadowFaceOpacity);
  }else{rgb=[u.shadowRows[3],u.shadowRows[7],u.shadowRows[11]];alpha=u.shadowBaseAlpha;}
  shadow=[...rgb,alpha].map(v=>v*shadowWeight);
 }
 if(p.coverage>0){
  let src;
  if(u.complex){
   const shift=refractionEnvelope(p.distance,u.innerAmount,u.innerHeight).displacement;
   innerLOD=continuousAirLOD(u.blurWord*distribution(shift+p.distance,u));
   const a=read(displaced(shift),innerLOD);src=[...a.slice(0,3).map(snap),a[3]];
   if(u.outerOpacity>0){
    const shift=refractionEnvelope(p.distance,u.outerAmount,u.outerHeight).displacement;
    outerLOD=continuousAirLOD(u.blurWord*distribution(shift+p.distance,u));
    const b=read(displaced(shift),outerLOD),v=[...b.slice(0,3).map(snap),b[3]],t=u.outerOpacity*sat((p.distance-u.outerStart)/(u.outerEnd-u.outerStart));
    src=src.map((x,i)=>mix(x,v[i],t));
   }
  }else{
   innerLOD=continuousAirLOD(u.blurWord);
   const a=read(p.uv,innerLOD);src=[...a.slice(0,3).map(snap),a[3]];
  }
  const rgb=src.slice(0,3).map(v=>v/Math.max(src[3],AIR_LPH_EPSILON)),mapped=matrix(u.faceRows,rgb);
  face=[...rgb.map((v,i)=>mix(v,mapped[i],u.faceOpacity)),1];
  if(bleed&&bleed.opacity!==0){
   const shift=refractionEnvelope(p.distance,bleed.amount,bleed.height).displacement;
   const a=read(displaced(shift),continuousAirLOD(bleed.blurWord));
   const mapped=matrix(bleed.rows,a.slice(0,3).map(v=>snap(v/Math.max(a[3],AIR_LPH_EPSILON))));
   const t=sat((p.distance-bleed.start)/(bleed.end-bleed.start));
   const dark=bleed.darken[0]*sat(dot(face.slice(0,3),BLEED_LUMA))+bleed.darken[1];
   const w=(dark*dark*t)**2*bleed.opacity;
   face=[...face.slice(0,3).map((v,i)=>mix(v,mapped[i],w)),1];
  }
 }
 const rgba=airLPHComposite(shadow,face,p.coverage,{distance:p.distance,holdingOpacity:u.holdingOpacity,holdingStart:u.holdingStart,holdingEnd:u.holdingEnd,holdingWhite:u.holdingWhite,clampLimit:u.clampLimit,preserveHue:u.preserveHue,edr:u.edr});
 return {rgba,discarded:false,innerLOD,outerLOD,shadowLOD,shadowWeight};
}

// Pass 18: explicit finite no-bleed identity-face execution. This does not
// change continuous geometry, infer a capture, or qualify other face stages.
export function validateFiniteRefraction(p,u,bleed,state){
 validateAirUniforms(u);
 const f=Math.fround,h=half;
 if(!state||typeof state.wide!=="boolean"||!valid(state.inverse,2)||state.inverse.some((v,i)=>[u.innerAmount,u.outerAmount][i]!==0&&(!(h(v)>0)||!Number.isFinite(h(v))))||
 u.faceOpacity!==0||u.shadowOpacity!==0||u.holdingOpacity!==0||u.preserveHue||u.clampLimit!==1||u.edr!==1||bleed?.opacity>0||
 !p||!valid(p.uv,2)||!p.uv.every(v=>Number.isFinite(f(v)))||!valid(p.normal,2)||![...p.normal,p.distance,p.coverage].every(v=>Number.isFinite(v)&&h(v)===v)||!unit(p.coverage)||
 u.blurDistances.some((v,i)=>i>0&&v===u.blurDistances[i-1]&&u.blurWeights[i]!==0)||
 ![u.innerAmount,u.outerAmount,u.blurWord,...u.displacementMatrix].every(v=>Number.isFinite(h(v))))throw RangeError("Outside qualified finite refraction state");
}
function evaluateFiniteRefraction(p,u,sample,bleed,state){
 validateFiniteRefraction(p,u,bleed,state);
 const f=Math.fround,h=half,eps=AIR_LPH_EPSILON;
 let innerLOD=null,outerLOD=null;const cov=p.coverage,d=p.distance;
 if(!cov)return {rgba:zero(),discarded:true,innerLOD,outerLOD,shadowLOD:null,shadowWeight:0};
 const n=[0,2].map(i=>h(f(f(u.displacementMatrix[i]*p.normal[0])+f(u.displacementMatrix[i+1]*p.normal[1]))));
 const ramp=(d,a,b)=>h(sat(nativeFma32(d,f(1/f(b-a)),f(-a/f(b-a)))));
 const lod=v=>{v=h(v);const a=v<2?h(.5*v+1):v;if(!(a>0)||!Number.isFinite(a))throw RangeError("Finite refraction LOD domain");return Math.max(0,h(Math.log2(a)));};
 const read=(uv,z)=>{const a=sample(uv,z);if(!valid(a,4)||!unit(a[3])||!a.every(v=>h(v)===v))throw RangeError("Finite half source required");return [...a.slice(0,3).map(snap),a[3]];};
 const lens=(amount,inv)=>{
  const t=amount===0?0:sat(h(-d*h(inv))),root=h(Math.sqrt(h(h(2-t)*t))),s=h(h(amount)-h(amount)*root),q=h(d+s);
  const w=u.blurWeights,ds=u.blurDistances,r=[0,1,2].map(i=>w[i+1]===0?0:h(w[i+1]*ramp(q,ds[i],ds[i+1])));
  const z=lod(f(u.blurWord*h(w[0]-h(r[0]+h(r[1]+r[2])))));
  return [read(p.uv.map((v,i)=>f(f(v)+n[i]*s)),z)];
 };
 let a;
 if(u.complex){
  [a,innerLOD]=lens(u.innerAmount,state.inverse[0]);
  if(u.outerOpacity>0){
   let b;[b,outerLOD]=lens(u.outerAmount,state.inverse[1]);const w=h(u.outerOpacity*ramp(d,u.outerStart,u.outerEnd));
   a=a.map((v,i)=>state.wide?h(v+(b[i]-v)*w):h(h(v*(1-w))+b[i]*w));
  }
 }else{innerLOD=lod(u.blurWord);a=read(p.uv.map(f),innerLOD);}
 const rgba=[...a.slice(0,3).map(v=>{const straight=h(v/Math.max(a[3],eps)),premul=h(straight*cov);return h(Math.min(1,Math.max(-.75,h(premul/Math.max(cov,eps))))*cov);}),cov];
 if(!rgba.every(Number.isFinite))throw RangeError("Nonfinite refraction result");
 return {rgba,discarded:false,innerLOD,outerLOD,shadowLOD:null,shadowWeight:0};
}

// Pass 19: explicit resolved finite background. This separate selector
// preserves the continuous operator and Pass18 identity-face contract.
export function validateFiniteBackground(p,u,b,state){
 validateAirUniforms(u);if(b!==null)validateAirBleed(b);
 const h=half,f=Math.fround,halfValue=v=>Number.isFinite(v)&&h(v)===v,floatValue=v=>Number.isFinite(v)&&f(v)===v;
 if(state?.background!==true||typeof state.wide!=="boolean"||!valid(state.inverse,4)||!state.inverse.every(v=>floatValue(v)&&v>0&&Number.isFinite(h(v))&&h(v)>0)||
 !p||!valid(p.uv,2)||!p.uv.every(v=>floatValue(v)&&Math.abs(v)<=4096)||!valid(p.normal,2)||!p.normal.every(v=>halfValue(v)&&Math.abs(v)<=1)||
 ![p.distance,p.shadowDistance,p.coverage,p.shadowShapeOpacity].every(halfValue)||Math.abs(p.distance)>1024||Math.abs(p.shadowDistance)>1024||!unit(p.coverage)||p.shadowShapeOpacity!==1||
 ![...u.displacementMatrix,u.innerAmount,u.outerAmount,u.shadowAmount,u.blurWord,u.shadowBlurWord,u.shadowCoverageScale,u.outerStart,u.outerEnd].every(floatValue)||
 u.displacementMatrix.some(v=>Math.abs(v)>1)||[u.innerAmount,u.outerAmount,u.shadowAmount,b?.amount??0].some(v=>Math.abs(v)>64)||u.shadowCoverageScale>16||
 ![...u.faceRows,...u.shadowRows,...u.blurWeights,...u.blurDistances,u.faceOpacity,u.shadowOpacity,u.shadowFaceOpacity,u.shadowBaseAlpha,u.outerOpacity,u.shadowDistanceOffset,u.holdingOpacity,u.holdingStart,u.holdingEnd,u.holdingWhite,u.clampLimit,u.edr].every(halfValue)||
 [...u.faceRows,...u.shadowRows,...(b?.rows??[])].some(v=>Math.abs(v)>4)||u.edr>4||u.holdingWhite<0||u.holdingWhite>4||u.clampLimit>4||u.blurWord>64||u.shadowBlurWord>64||
 u.blurDistances.some((v,i)=>i>0&&v<=u.blurDistances[i-1])||u.complex&&u.outerOpacity>0&&f(u.outerEnd-u.outerStart)===0||
 b&&(![...b.rows,...b.darken,b.start,b.end,b.opacity].every(halfValue)||![b.amount,b.blurWord].every(floatValue)||b.blurWord>64||b.opacity>0&&(b.start===b.end||!unit(b.darken[1])||!unit(b.darken[0]+b.darken[1]))))throw RangeError("Outside qualified finite background state");
}
function evaluateFiniteBackground(p,u,sample,b,s){
 validateFiniteBackground(p,u,b,s);
 if(typeof sample!=="function")throw RangeError("Finite half background sampler required");
 const h=half,f=Math.fround,F=nativeFma32,eps=AIR_LPH_EPSILON,d=p.distance,c=p.coverage;
 const n=[0,2].map(i=>h(f(f(u.displacementMatrix[i]*p.normal[0])+f(u.displacementMatrix[i+1]*p.normal[1]))));
 const ramp=(x,a,b)=>h(sat(F(x,f(1/f(b-a)),f(-a/f(b-a)))));
 const shift=(x,a,i)=>{const t=sat(h(-x*h(i)));return h(h(a)-h(a)*h(Math.sqrt(h(h(2-t)*t))));};
 const displaced=x=>p.uv.map((v,i)=>f(v+x*n[i]));
 const lod=x=>{const v=h(x),q=v<2?h(.5*v+1):v;if(!Number.isFinite(q)||q<=0)throw RangeError("Finite background LOD domain");return Math.max(0,h(Math.log2(q)));};
 const read=(uv,z)=>{const a=sample(uv,z);if(!valid(a,4)||!unit(a[3])||!a.every(v=>h(v)===v)||a.slice(0,3).some(v=>Math.abs(v)>4*Math.max(a[3],eps)))throw RangeError("Finite background sample outside bounded range");return a;};
 const straight=(a,pre=false)=>a.slice(0,3).map(v=>pre?h(snap(v)/Math.max(a[3],eps)):snap(h(v/Math.max(a[3],eps))));
 const hd=(r,v)=>h(h(h(r[0]*v[0])+r[1]*v[1])+r[2]*v[2]);
 const mat=(rows,v,scale=1)=>[0,4,8].map(i=>h(hd(rows.slice(i,i+3),v)*scale+rows[i+3]));
 const mix=(a,b,w)=>s.wide?h(a+(b-a)*w):h(h(a*(1-w))+b*w);
 let shadow=zero(),face=zero(),innerLOD=null,outerLOD=null,shadowLOD=null,shadowWeight=0;
 if(c<1){
  const t=h(h(4*sat(h(h(.25*h(f(u.shadowCoverageScale*p.shadowDistance)))+.5)))-2),z=h(t*t);
  const q=SHADOW_POLY;let poly=h(q[0]*z+q[1]);poly=h(poly*z+q[2]);poly=h(poly*z+q[3]);poly=h(poly*t+q[4]);
  shadowWeight=h(poly*u.shadowOpacity);
  if(shadowWeight<eps&&c===0)return {rgba:zero(),discarded:true,innerLOD,outerLOD,shadowLOD,shadowWeight};
  let rgb=[u.shadowRows[3],u.shadowRows[7],u.shadowRows[11]],a=u.shadowBaseAlpha;
  if(u.shadowFaceOpacity>eps){
   shadowLOD=lod(u.shadowBlurWord);const v=read(displaced(shift(h(d+u.shadowDistanceOffset),u.shadowAmount,s.inverse[2])),shadowLOD);
   rgb=mat(u.shadowRows,straight(v),u.shadowFaceOpacity);a=mix(a,1,u.shadowFaceOpacity);
  }
  shadow=[...rgb,a].map(v=>h(v*shadowWeight));
 }
 if(c>0){
  const lens=(amount,inv)=>{const s0=shift(d,amount,inv),z=h(d+s0),w=u.blurWeights,ds=u.blurDistances;
   const r=[0,1,2].map(i=>h(w[i+1]*ramp(z,ds[i],ds[i+1]))),l=lod(f(u.blurWord*h(w[0]-h(r[0]+h(r[1]+r[2])))));
   const a=read(displaced(s0),l);return [[...a.slice(0,3).map(snap),a[3]],l];};
  let a;if(u.complex){[a,innerLOD]=lens(u.innerAmount,s.inverse[0]);if(u.outerOpacity>0){let q;[q,outerLOD]=lens(u.outerAmount,s.inverse[1]);const w=h(u.outerOpacity*ramp(d,u.outerStart,u.outerEnd));a=a.map((v,i)=>mix(v,q[i],w));}}
  else{innerLOD=lod(u.blurWord);a=read(p.uv,innerLOD);}
  const rgb=straight(a,true),mapped=mat(u.faceRows,rgb);
  face=[...rgb.map((v,i)=>mix(v,mapped[i],u.faceOpacity)),1];
  if(b&&b.opacity>0){
   const v=read(displaced(shift(d,b.amount,s.inverse[3])),lod(b.blurWord)),m=mat(b.rows,straight(v));
   const t=ramp(d,b.start,b.end),dark=h(h(b.darken[0]*sat(hd(face,BLEED_LUMA)))+b.darken[1]),q=h(h(dark*dark)*t),w=h(h(q*q)*b.opacity);
   face=[...face.slice(0,3).map((v,i)=>mix(v,m[i],w)),1];
  }
 }
 let m=shadow.map((v,i)=>mix(v,face[i],c));
 if(u.holdingOpacity>0){
  const t=d<u.holdingStart?1:d>=u.holdingEnd?0:mix(1,0,h(h(d-u.holdingStart)/h(u.holdingEnd-u.holdingStart)));
  const a=h(sat(m[3])),den=Math.max(m[3],eps),q=[...m.slice(0,3).map(v=>h(h(h(u.holdingWhite*a)*v)/den)),a],w=h(t*u.holdingOpacity);
  m=m.map((v,i)=>mix(v,q[i],w));
 }
 if(u.clampLimit>0){
  const a=m[3],rgb=m.slice(0,3).map(v=>h(v/Math.max(a,eps)));
  if(u.preserveHue){const peak=Math.max(...rgb);if(peak>u.clampLimit){const w=h(u.clampLimit/peak);for(let i=0;i<3;i++)rgb[i]=h(rgb[i]*w);}}
  else for(let i=0;i<3;i++)rgb[i]=Math.max(-.75,Math.min(u.clampLimit,rgb[i]));
  m=[...rgb.map(v=>h(v*a)),a];
 }
 const rgba=[...m.slice(0,3).map(v=>h(v*u.edr)),m[3]];
 if(!rgba.every(Number.isFinite))throw RangeError("Nonfinite finite background output");
 return {rgba,discarded:false,innerLOD,outerLOD,shadowLOD,shadowWeight};
}

// Continuous explicit no-bleed LPH AIR base operator, SSA lines 71-698.
// Private operands are supplied. Native half/fast-math execution is separate.
import {half,nativeFma32} from "./native-field.mjs";
import {decodeBinary16} from "./binary16.mjs";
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
// Two observed 25F80 terminal zero-width ramps: active window and clock text.
// The positive-side limiting step is analytic; exact equality is portable.
const materializationBlurStep=u=>{const p=u.faceOpacity,[a,b,c,d]=u.blurWeights,[x,y,z,w]=u.blurDistances,k=p*(.2+.3*p);return p>0&&a===p&&x<y&&y===-p&&z===0&&w===0&&c===0&&b>0&&d<0&&Math.abs(b-(p-k))<=.002*p&&Math.abs(d+k)<=.002*p;};
export const windowBlurStep=u=>materializationBlurStep(u)||u.blurDistances[1]===-1&&u.blurDistances[2]===0&&u.blurDistances[3]===0&&(u.blurDistances[0]<-1&&u.blurWeights.every((x,i)=>x===[1,.5,0,-.5][i])||u.blurDistances[0]===-24&&u.blurWeights.every((x,i)=>x===[.5,-.5,.5,-.5][i]));
export function validateAirUniforms(u){
 if(!u||!valid(u.displacementMatrix,4)||!valid(u.faceRows,12)||!valid(u.shadowRows,12)||!valid(u.blurWeights,4)||!valid(u.blurDistances,4)||
 ![u.innerAmount,u.innerHeight,u.outerAmount,u.outerHeight,u.blurWord,u.shadowAmount,u.shadowHeight,u.shadowDistanceOffset,u.shadowCoverageScale,u.shadowBlurWord,u.holdingStart,u.holdingEnd,u.holdingWhite,u.clampLimit,u.edr,u.outerStart,u.outerEnd].every(Number.isFinite)||
 u.innerHeight<=0||u.outerHeight<=0||u.shadowHeight<=0||u.blurWord<0||u.shadowBlurWord<0||u.shadowCoverageScale<0||u.edr<0||(u.complex&&u.outerOpacity>0&&u.outerEnd===u.outerStart)||u.holdingEnd<u.holdingStart||
 ![u.faceOpacity,u.shadowOpacity,u.shadowFaceOpacity,u.shadowBaseAlpha,u.outerOpacity,u.holdingOpacity].every(unit)||
 typeof u.complex!=="boolean"||typeof u.preserveHue!=="boolean"||
 u.blurDistances.some((v,i)=>i>0&&(v<u.blurDistances[i-1]||v===u.blurDistances[i-1]&&u.blurWeights[i]!==0&&!(i===3&&windowBlurStep(u)))))throw RangeError("Invalid explicit AIR operands");
 return u;
}
function matrix(rows,rgb,scale=1){return [0,1,2].map(i=>scale*dot(rows.slice(4*i,4*i+3),rgb)+rows[4*i+3]);}
function distribution(d,u){
 return u.blurWeights[0]-u.blurDistances.slice(0,3).reduce((s,v,i)=>s+(u.blurWeights[i+1]===0?0:u.blurWeights[i+1]*(u.blurDistances[i+1]===v?Number(d>v):sat((d-v)/(u.blurDistances[i+1]-v)))),0);
}
// glass_background_lph AIR lines 513-628; host-resolved bleed operands.
export function validateAirBleed(b){
 if(!b||!valid(b.rows,12)||!valid(b.darken,2)||![b.amount,b.height,b.blurWord,b.start,b.end,b.opacity].every(Number.isFinite)||b.height<=0||b.blurWord<0||!unit(b.opacity)||b.start===b.end&&b.opacity!==0)throw RangeError("Invalid AIR bleed operands");
 return b;
}
const BLEED_LUMA=[0x32cd,0x39b9,0x2c9d].map(decodeBinary16);
export function evaluateAirNoBleed(p,u,sample){return evaluateAirBackground(p,u,sample,null);}
export function evaluateAirBackground(p,u,sample,bleed=null,finiteRefraction=null){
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

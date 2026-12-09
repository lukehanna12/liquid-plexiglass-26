// Separate explicit sampled-SDF background adapter. Retains the pinned
// historical analytic implementation and extends its finite input contract
// only for explicitly resolved sampled geometry operands.
import {half,nativeFma32} from "./native-field.mjs";
import {decodeBinary16} from "./binary16.mjs";
import {AIR_LPH_EPSILON} from "./air-material.mjs";
import {sampledSdfCoverageWordV1,validateAirUniforms,validateAirBleed} from "./air-optics.mjs";
const sat=x=>Math.max(0,Math.min(1,x));
const valid=(x,n)=>Array.isArray(x)&&x.length===n&&x.every(Number.isFinite);
const unit=x=>Number.isFinite(x)&&x>=0&&x<=1;
const snap=v=>Math.abs(v)<AIR_LPH_EPSILON?0:v;
const zero=()=>[0,0,0,0];
const SHADOW_POLY=Object.freeze([0x1a0d,0xa869,0x3162,0xb87c,0x3800].map(decodeBinary16));
const BLEED_LUMA=[0x32cd,0x39b9,0x2c9d].map(decodeBinary16);
const finiteHalfWordV1=w=>{if(!Number.isInteger(w)||w<0||w>65535||!Number.isFinite(decodeBinary16(w)))throw RangeError("Finite half word required");return decodeBinary16(w);};
function validateFiniteBackground(p,u,b,state){
 validateAirUniforms(u);if(b!==null)validateAirBleed(b);
 const h=half,f=Math.fround,halfValue=v=>Number.isFinite(v)&&h(v)===v,floatValue=v=>Number.isFinite(v)&&f(v)===v;
 if(state?.background!==true||typeof state.wide!=="boolean"||!valid(state.inverse,4)||!state.inverse.every(v=>floatValue(v)&&v>0&&Number.isFinite(h(v))&&h(v)>0)||
 !p||!valid(p.uv,2)||!p.uv.every(v=>floatValue(v)&&Math.abs(v)<=4096)||!valid(p.normal,2)||!p.normal.every(v=>halfValue(v)&&Math.abs(v)<=(state.sampledSdf===true?1.0625:1))||
 ![p.distance,p.shadowDistance,p.coverage,p.shadowShapeOpacity].every(halfValue)||Math.abs(p.distance)>1024||Math.abs(p.shadowDistance)>1024||!unit(p.coverage)||(state.sampledSdf===true?(p.shadowShapeOpacity<0||p.shadowShapeOpacity>1.0625):p.shadowShapeOpacity!==1)||
 ![...u.displacementMatrix,u.innerAmount,u.outerAmount,u.shadowAmount,u.blurWord,u.shadowBlurWord,u.shadowCoverageScale,u.outerStart,u.outerEnd].every(floatValue)||
 u.displacementMatrix.some(v=>Math.abs(v)>1)||[u.innerAmount,u.outerAmount,u.shadowAmount,b?.amount??0].some(v=>Math.abs(v)>64)||u.shadowCoverageScale>16||
 ![...u.faceRows,...u.shadowRows,...u.blurWeights,...u.blurDistances,u.faceOpacity,u.shadowOpacity,u.shadowFaceOpacity,u.shadowBaseAlpha,u.outerOpacity,u.shadowDistanceOffset,u.holdingOpacity,u.holdingStart,u.holdingEnd,u.holdingWhite,u.clampLimit,u.edr].every(halfValue)||
 [...u.faceRows,...u.shadowRows,...(b?.rows??[])].some(v=>Math.abs(v)>4)||u.edr>4||u.holdingWhite<0||u.holdingWhite>4||u.clampLimit>4||u.blurWord>64||u.shadowBlurWord>64||
 u.blurDistances.some((v,i)=>i>0&&v<=u.blurDistances[i-1])||u.complex&&u.outerOpacity>0&&f(u.outerEnd-u.outerStart)===0||
 b&&(![...b.rows,...b.darken,b.start,b.end,b.opacity].every(halfValue)||![b.amount,b.blurWord].every(floatValue)||b.blurWord>64||b.opacity>0&&(b.start===b.end||!unit(b.darken[1])||!unit(b.darken[0]+b.darken[1]))))throw RangeError("Outside qualified finite background state");
}
// Sampled-SDF fragment entry with explicitly resolved texture words, shifted
// shadow sample and derivative width. No native texture sampling inferred.
export function evaluateSampledSdfBackgroundV1({uv,fieldWords,shadowWords,derivativeWidthWord},u,sample,bleed,state){
 if(!Array.isArray(fieldWords)||fieldWords.length!==4||!Array.isArray(shadowWords)||shadowWords.length!==2||state?.background!==true)
  throw RangeError("Explicit sampled SDF operands required");
 const [distance,nx,ny]=fieldWords.map(finiteHalfWordV1);
 const [shadowDistance,shadowShapeOpacity]=shadowWords.map(finiteHalfWordV1);
 const coverage=decodeBinary16(sampledSdfCoverageWordV1(fieldWords[0],derivativeWidthWord,fieldWords[3]));
 return evaluateFiniteBackground({uv,normal:[nx,ny],distance,coverage,shadowDistance,shadowShapeOpacity},u,sample,bleed??null,{...state,sampledSdf:true});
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
  shadowWeight=h((s.sampledSdf===true?h(poly*p.shadowShapeOpacity):poly)*u.shadowOpacity);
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

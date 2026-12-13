// Exact finite UIKit 48pt track optical arithmetic, V32. The raster
// interpolants and their helper-lane derivatives are explicit operands.
// This is not an automatic scene allocation or continuous field evaluator.
import {decodeBinary16 as dec,binary16Bits as bits} from "./binary16.mjs";
import {explicitSdfImageCandidateV2 as field} from "./native-field-image-v2.mjs";
import {decodeAirBackgroundUniforms} from "./air-uniforms.mjs";
import {AirMipSource} from "./air-mip-source.mjs";
import {nativeFma32 as F} from "./native-field.mjs";
import {NativeHalfTexture,copyHalfTransport} from "./half-sampler.mjs";
const h=x=>dec(bits(x)),f=Math.fround,sat=x=>Math.max(0,Math.min(1,x)),eps=dec(0x068e),coeff=[0x1a0d,0xa869,0x3162,0xb87c,0x3800].map(dec);
const ramp=(x,a,b)=>a===b?0:h(sat(F(x,f(1/f(b-a)),f(-a/f(b-a)))));
const mix=(a,b,t)=>h(h(a-a*t)+b*t);
function evalPoint(p,mode,u,state,source,halfExtents,x,y,deriv){
 const fld=(x,y,m)=>field(m===0?20:21,[x,y],halfExtents,[0,1,24,0],[1,0,0,1]);
 let [z,nx,ny]=mode<0?[0,0,0]:fld(p[0],p[1],mode);
 const dx=x%2===0?1:-1,dy=y%2===0?1:-1;
 const fx=fld(f(p[0]+dx*deriv[0]),f(p[1]+dx*deriv[1]),mode)[0],fy=fld(f(p[0]+dy*deriv[2]),f(p[1]+dy*deriv[3]),mode)[0];
 const fw=h(Math.abs(h(fx-z))+Math.abs(h(fy-z)));let c=mode<0?0:h(sat(.5+h(-z/Math.max(fw,eps))));
 let shadow=[0,0,0,0];
 if(c<1){
 const sd=fld(f(p[0]+u.shadowOffset[0]),f(p[1]+u.shadowOffset[1]),4)[0],a=h(f(sd*u.shadowCoverageScale)),t=h(h(4*sat(h(h(a*.25)+.5)))-2),sq=h(t*t);
 let b=h(coeff[0]*sq+coeff[1]);b=h(b*sq+coeff[2]);b=h(b*sq+coeff[3]);b=h(b*t+coeff[4]);b=h(b*u.shadowOpacity);
 if(b<eps&&c===0)return [0,0,0,0];
 shadow=[u.shadowRows[3],u.shadowRows[7],u.shadowRows[11],h(u.shadowBaseAlpha)].map(v=>h(v*b));
 }
 let face=[0,0,0,0];
 if(c>0){
 const n=[h(f(nx*u.displacementMatrix[0]+ny*u.displacementMatrix[1])),h(f(nx*u.displacementMatrix[2]+ny*u.displacementMatrix[3]))],uv=p.slice(2);
 const sample=(amount,inv)=>{
 const t=sat(h(-z*h(inv))),root=sat(h(Math.sqrt(h(h(2-t)*t)))),shift=h(h(amount)-h(amount)*root),ds=h(shift+z);
 const w=u.blurWeights,dd=u.blurDistances,r=[0,1,2].map(j=>ramp(ds,dd[j],dd[j+1])),b=h(u.blurWord*h(w[0]-h(h(h(w[3]*r[2])+w[2]*r[1])+w[1]*r[0]))),lod=Math.max(0,h(Math.log2(b<2?h(F(.5,b,1)):b)));
 const a=source.sample(uv.map((v,j)=>F(shift,n[j],v)),lod);
 return [...a.slice(0,3).map(v=>Math.abs(v)<eps?0:v),a[3]];
 };
 let a=u.complex?sample(u.innerAmount,state.inverse[0]):source.sample(uv,Math.max(0,h(Math.log2(u.blurWord<2?h(F(.5,h(u.blurWord),1)):h(u.blurWord)))));if(u.complex&&u.outerOpacity>0){let b=sample(u.outerAmount,state.inverse[1]),w=h(u.outerOpacity*ramp(z,u.outerStart,u.outerEnd));a=a.map((v,j)=>mix(v,b[j],w));}
 const rgb=a.slice(0,3).map(v=>h(v/Math.max(a[3],eps))),matrix=[0,4,8].map(j=>h(h(h(h(u.faceRows[j]*rgb[0])+u.faceRows[j+1]*rgb[1])+u.faceRows[j+2]*rgb[2])+u.faceRows[j+3]));
 face=[...rgb.map((v,j)=>mix(v,matrix[j],u.faceOpacity)),1];
 }
 let out=shadow.map((v,j)=>mix(v,face[j],c));
 if(u.holdingOpacity>0){const t=z<u.holdingStart?1:z>=u.holdingEnd?0:mix(1,0,h(h(z-u.holdingStart)/h(u.holdingEnd-u.holdingStart))),alpha=h(sat(out[3])),q=[...out.slice(0,3).map(v=>h(h(h(u.holdingWhite*alpha)*v)/Math.max(out[3],eps))),alpha];out=out.map((v,j)=>mix(v,q[j],h(t*u.holdingOpacity)));}
 if(u.clampLimit>0){const a=out[3];out=[...out.slice(0,3).map(v=>h(Math.max(-.75,Math.min(u.clampLimit,h(v/Math.max(a,eps))))*a)),a];}
 return out.map(bits);
}

function operands(binding){
 if(!(binding instanceof Uint8Array)||binding.length!==264)throw RangeError("Explicit UIKit 264-byte binding required");
 const d=new DataView(binding.buffer,binding.byteOffset,binding.byteLength),p=Array.from({length:12},(_,i)=>d.getFloat32(i*4,true));
 const [hw,hh,mode,...lanes]=p;
 if(!Number.isFinite(hw)||hw<24||hh!==24||![-4,0,4].includes(mode)||lanes.some((v,i)=>v!==[0,1,0,0,1,0,1,24,0][i]))throw RangeError("Unqualified UIKit track geometry");
 const {uniforms:u,bleed,finiteRefraction:state}=decodeAirBackgroundUniforms(binding,{layout:"sdf264",edr:1,nativeFiniteBackground:true});
 if(bleed.opacity!==0||u.preserveHue||u.shadowFaceOpacity!==0||u.faceOpacity!==1||!u.complex)throw RangeError("Unqualified UIKit track optical branch");
 return {mode,u,state,halfExtents:[hw,hh]};
}
const finite4=a=>Array.isArray(a)&&a.length===4&&a.every(Number.isFinite);
export function segmentTrackOpticalSampleV1({source,binding,interpolants,derivatives,pixel}){
 if(!(source instanceof AirMipSource)||!finite4(interpolants)||!finite4(derivatives)||!Array.isArray(pixel)||pixel.length!==2||!pixel.every(v=>Number.isSafeInteger(v)&&v>=0))throw RangeError("Explicit finite raster operands required");
 const {mode,u,state,halfExtents}=operands(binding);
 return Object.freeze(evalPoint(interpolants,mode,u,state,source,halfExtents,...pixel,derivatives));
}
export function segmentTrackOpticalDrawsV1({root,source,draws}){
 if(!(root instanceof NativeHalfTexture)||!(source instanceof AirMipSource)||!Array.isArray(draws)||draws.length!==3)throw RangeError("Three resolved UIKit track draws required");
 const w=root.width,h0=root.height,out=new Uint16Array(w*h0*4);
 root[copyHalfTransport](out,null,0);
 for(let j=0;j<3;j++){
  const {binding,interpolants,derivatives,coverage}=draws[j],{mode,u,state,halfExtents}=operands(binding);
  if(mode!==[4,-4,0][j]||!(interpolants instanceof Float32Array)||interpolants.length!==out.length||!(derivatives instanceof Float32Array)||derivatives.length!==out.length||!(coverage instanceof Uint8Array)||coverage.length!==w*h0)throw RangeError("Invalid explicit UIKit raster draw");
  for(let i=0;i<coverage.length;i++){
   if(coverage[i]===0)continue;
   if(coverage[i]!==1)throw RangeError("Binary primitive admission required");
   const k=i*4,p=Array.from(interpolants.subarray(k,k+4)),d=Array.from(derivatives.subarray(k,k+4));
   if(!finite4(p)||!finite4(d))throw RangeError("Nonfinite UIKit raster operand");
   const a=evalPoint(p,mode,u,state,source,halfExtents,i%w,Math.floor(i/w),d),keep=h(1-dec(a[3]));
   for(let c=0;c<4;c++)out[k+c]=bits(h(dec(a[c])+keep*dec(out[k+c])));
  }
 }
 return new NativeHalfTexture(w,h0,out);
}

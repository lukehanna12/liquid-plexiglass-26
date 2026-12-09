// Continuous counterpart of glass_foreground_lph and glass_foreground_sdf_lph.
// Explicit field, derivative, native uniform operands; no private producer or half execution inference.
import {AIR_LPH_EPSILON as EPS} from "../../web/air-material.mjs";
import {decodeBinary16} from "../../web/binary16.mjs";
import {half,nativeFma32} from "../../web/native-field.mjs";
const sat=x=>Math.max(0,Math.min(1,x));
const valid=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(Number.isFinite);
const unit=x=>Number.isFinite(x)&&x>=0&&x<=1;
const MIN_OPACITY=Math.fround(.001),DERIVATIVE=Math.fround(.0001),SEVENTH=Math.fround(1/7),THIRD=Math.fround(1/3);
const CHANNELS=[.5,decodeBinary16(0x3555),.5];
import {validateAirForeground} from "../../web/air-foreground.mjs";
// Explicit sampled geometry point; fwidth is computed on promoted f32 distance.
export function evaluateSampledSdfForegroundV1({uv,fieldWords,derivativeWidth},u,sample){
 if(!Array.isArray(fieldWords)||fieldWords.length!==4||!fieldWords.every(w=>Number.isInteger(w)&&w>=0&&w<=65535&&(w&0x7c00)!==0x7c00))throw RangeError("Explicit finite geometry words required");
 const [distance,nx,ny,fieldOpacity]=fieldWords.map(decodeBinary16);
 validateAirForeground(u);
 if(!valid(uv,2)||!Number.isFinite(derivativeWidth)||derivativeWidth<0||Math.abs(nx)>1.0625||Math.abs(ny)>1.0625||fieldOpacity<0||fieldOpacity>1.0625)throw RangeError("Outside sampled geometry domain");
 return finiteForeground({uv,normal:[nx,ny],distance,fwidth:derivativeWidth,fieldOpacity},u,sample);
}
function validateFiniteForeground(p,u){
 const f=Math.fround;
 if(![p.distance,...p.normal,p.fieldOpacity,u.edr].every(v=>Number.isFinite(half(v))&&half(v)===v)||
 ![...p.uv,p.fwidth,...u.displacementMatrix,...u.refractionAngle,...u.aberrationAngle,u.refractionAmount,u.refractionInvHeight,u.refractionOffset,u.aberrationAmount,u.aberrationInvHeight,u.aberrationOffset,u.edgeStart,u.edgeEnd,u.edgeOpacityStart,u.edgeOpacityEnd].every(v=>Number.isFinite(f(v))&&f(v)===v)||
 ![u.refractionAmount,u.refractionInvHeight,u.aberrationAmount,u.aberrationInvHeight,-p.distance-u.refractionOffset,-p.distance-u.aberrationOffset].every(v=>Number.isFinite(half(v)))||
 !Number.isFinite(f(u.edgeEnd-u.edgeStart))||f(u.edgeEnd-u.edgeStart)===0)throw RangeError("Outside qualified finite foreground state");
}
function finiteForeground(p,u,sample){
 validateFiniteForeground(p,u);
 if(typeof sample!=="function")throw RangeError("Invalid foreground sampler");
 if(p.fieldOpacity<MIN_OPACITY)return [0,0,0,0];
 const f=Math.fround,h=half,F=nativeFma32,d=p.distance,n=p.normal,m=u.displacementMatrix;
 const cov=sat(f(.5-f(d/Math.max(p.fwidth,DERIVATIVE))));
 if(cov===0)return [0,0,0,0];
 const shift=(a,i,o)=>{const t=sat(h(h(f(-d-o))*h(i))),r=h(Math.sqrt(h(h(2-t)*t)));return h(h(a)-h(a)*r);};
 const transform=([a,b])=>{
  const x=F(n[0],a,-f(n[1]*b)),y=F(n[0],b,f(n[1]*a));
  return [F(x,m[0],f(y*m[1])),F(x,m[2],f(y*m[3]))];
 };
 const r=shift(u.refractionAmount,u.refractionInvHeight,u.refractionOffset),a=shift(u.aberrationAmount,u.aberrationInvHeight,u.aberrationOffset);
 const ref=transform(u.refractionAngle),ab=transform(u.aberrationAngle);
 const center=p.uv.map((v,i)=>F(r,ref[i],v)),delta=[f(a*ab[1]),f(a*ab[0])],acc=[0,0,0,0];
 const read=k=>{
  const c=sample(center.map((v,i)=>F(k,delta[i],v)),0);
  if(!valid(c,4)||!unit(c[3])||!c.every(v=>h(v)===v))throw RangeError("Finite half foreground sample required");
  return c;
 };
 const add=(i,k,c)=>{const v=i===3?c[3]:h(c[i]/Math.max(c[3],EPS));acc[i]=h(F(k,v,acc[i]));};
 let k=1;
 for(let i=0;i<3;i++,k=f(k-THIRD)){const c=read(k);add(0,k,c);add(1,f(1-k),c);add(3,1,c);}
 k=0;
 for(let i=0;i<4;i++,k=f(k+THIRD)){const c=read(-k);add(1,f(1-k),c);add(2,k,c);add(3,1,c);}
 const a0=h(f(f(f(p.fieldOpacity*SEVENTH)*cov)*acc[3]));
 const z=f(u.edgeEnd-u.edgeStart),t=sat(F(d,f(1/z),f(-u.edgeStart/z)));
 const atten=h(f(1-F(f(u.edgeOpacityEnd-u.edgeOpacityStart),t,u.edgeOpacityStart)));
 const alpha=h(a0*atten);
 // Native order: weight*EDR and alpha*attenuation are each narrowed
 // before multiplying their product into the accumulated half channel.
 const out=[...acc.slice(0,3).map((v,i)=>h(v*h(h(CHANNELS[i]*u.edr)*alpha))),alpha];
 if(!out.every(Number.isFinite))throw RangeError("Nonfinite finite foreground output");
 return out;
}

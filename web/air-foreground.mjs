// Continuous counterpart of glass_foreground_lph and glass_foreground_sdf_lph.
// Explicit field, derivative, native uniform operands; no private producer or half execution inference.
import {AIR_LPH_EPSILON as EPS} from "./air-material.mjs";
import {decodeBinary16} from "./binary16.mjs";
import {half,nativeFma32} from "./native-field.mjs";
const sat=x=>Math.max(0,Math.min(1,x));
const valid=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(Number.isFinite);
const unit=x=>Number.isFinite(x)&&x>=0&&x<=1;
const MIN_OPACITY=Math.fround(.001),DERIVATIVE=Math.fround(.0001),SEVENTH=Math.fround(1/7),THIRD=Math.fround(1/3);
const CHANNELS=[.5,decodeBinary16(0x3555),.5];
export function validateAirForeground(u){
 if(!u||!valid(u.displacementMatrix,4)||!valid(u.refractionAngle,2)||!valid(u.aberrationAngle,2)||![u.refractionAmount,u.refractionInvHeight,u.refractionOffset,u.aberrationAmount,u.aberrationInvHeight,u.aberrationOffset,u.edgeStart,u.edgeEnd,u.edr].every(Number.isFinite)||u.refractionInvHeight<0||u.aberrationInvHeight<0||u.edgeStart===u.edgeEnd||u.edr<0||![u.edgeOpacityStart,u.edgeOpacityEnd].every(unit))throw RangeError("Invalid foreground operands");
 return u;
}
export function decodeAirForegroundUniforms(bytes,{layout,edr}={}){
 if(!(bytes instanceof Uint8Array)||!["base80","sdf128"].includes(layout)||bytes.byteLength!=={base80:80,sdf128:128}[layout])throw RangeError("Invalid foreground argument size");
 const d=new DataView(bytes.buffer,bytes.byteOffset+(layout==="sdf128"?48:0),80),f=i=>d.getFloat32(i,true);
 const u={displacementMatrix:Object.freeze([f(0),f(4),f(8),f(12)]),refractionAmount:f(16),refractionInvHeight:f(20),refractionOffset:f(24),aberrationAmount:f(28),aberrationInvHeight:f(32),aberrationOffset:f(36),aberrationAngle:Object.freeze([f(40),f(44)]),edgeStart:f(48),edgeEnd:f(52),edgeOpacityStart:f(56),edgeOpacityEnd:f(60),refractionAngle:Object.freeze([f(64),f(68)]),edr};
 return Object.freeze(validateAirForeground(u));
}
function validatePoint(p,u){
 validateAirForeground(u);
 if(!p||!valid(p.uv,2)||!valid(p.normal,2)||![p.distance,p.fwidth].every(Number.isFinite)||p.fwidth<0||!unit(p.fieldOpacity) )throw RangeError("Invalid foreground point");
}
export function evaluateAirForeground(p,u,sample){
 validatePoint(p,u);if(u.nativeFiniteForeground===true)return finiteForeground(p,u,sample);
 if(typeof sample!=="function")throw RangeError("Invalid foreground sampler");
 if(p.fieldOpacity<MIN_OPACITY)return [0,0,0,0];
 const coverage=sat(.5-p.distance/Math.max(p.fwidth,DERIVATIVE)),m=u.displacementMatrix;
 const shift=(amount,inv,offset)=>{const t=sat((-p.distance-offset)*inv),v=1-t;return amount*v*v/(1+Math.sqrt(t*(2-t)));};
 const transform=([x,y])=>[m[0]*x+m[1]*y,m[2]*x+m[3]*y];
 const rotate=([a,b])=>[p.normal[0]*a-p.normal[1]*b,p.normal[0]*b+p.normal[1]*a];
 const ref=transform(rotate(u.refractionAngle)),ab=transform(rotate(u.aberrationAngle));
 const r=shift(u.refractionAmount,u.refractionInvHeight,u.refractionOffset),a=shift(u.aberrationAmount,u.aberrationInvHeight,u.aberrationOffset);
 const center=p.uv.map((x,i)=>x+r*ref[i]),delta=[a*ab[1],a*ab[0]]; // retained swapped aberration lanes
 const accum=[0,0,0,0];
 const read=k=>{const c=sample(center.map((x,i)=>x+k*delta[i]),0);if(!valid(c,4)||!unit(c[3]))throw RangeError("Invalid foreground sample");return c;};
 let k=1;
 for(let i=0;i<3;i++,k=Math.fround(k-THIRD)){const c=read(k),a=Math.max(c[3],EPS);accum[0]+=k*c[0]/a;accum[1]+=(1-k)*c[1]/a;accum[3]+=c[3];}
 k=0;
 for(let i=0;i<4;i++,k=Math.fround(k+THIRD)){const c=read(-k),a=Math.max(c[3],EPS);accum[1]+=(1-k)*c[1]/a;accum[2]+=k*c[2]/a;accum[3]+=c[3];}
 const alpha=p.fieldOpacity*SEVENTH*coverage*accum[3],t=sat((p.distance-u.edgeStart)/(u.edgeEnd-u.edgeStart)),attenuation=1-(u.edgeOpacityStart+(u.edgeOpacityEnd-u.edgeOpacityStart)*t);
 const out=[...accum.slice(0,3).map((v,i)=>v*CHANNELS[i]*u.edr*alpha*attenuation),alpha*attenuation];
 if(!out.every(Number.isFinite))throw RangeError("Nonfinite foreground output");return out;
}
export function foregroundQueryLanes(p,u){
 validatePoint(p,u);
 if(u.nativeFiniteForeground===true)validateFiniteForeground(p,u);
 const a=new Float32Array(92);a.set([...p.uv,...p.normal,p.distance,p.fwidth,p.fieldOpacity,0,...u.displacementMatrix,u.refractionAmount,u.refractionInvHeight,u.refractionOffset,0,u.aberrationAmount,u.aberrationInvHeight,u.aberrationOffset,0,...u.refractionAngle,...u.aberrationAngle,u.edgeStart,u.edgeEnd,u.edgeOpacityStart,u.edgeOpacityEnd,u.edr],0);
 a[71]=u.nativeFiniteForeground===true?4:1;if(!a.every(Number.isFinite)||a[24]===a[25])throw RangeError("Foreground f32 transport exhausted");return a;
}

// Pass 19 explicit finite optical consumer. The caller supplies the already
// resolved half SDF distance/normal/opacity and Float32 footprint/source UV.
// Never select this route from a continuous geometry or unknown source.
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

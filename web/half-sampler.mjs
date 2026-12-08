// M2/G14G finite RGBA16Float sampler arithmetic. Not native Glass shader closure.
import {binary16Bits,decodeBinary16} from "./binary16.mjs";
const log2i=x=>31-Math.clz32(x);
const validWord=x=>Number.isInteger(x)&&x>=0&&x<=65535&&(x&0x7c00)!==0x7c00;
const validWeight=x=>Number.isInteger(x)&&x>=0&&x<=256;
function roundShift(x,n){
 if(n<=0)return x*2**-n;
 const step=2**n;
 return Math.floor(x/step+.5);
}
function pack(sum,scale){
 if(sum===0)return 0;
 const sign=sum<0?0x8000:0,m=Math.abs(sum),e=log2i(m)+scale;
 if(e< -14)return sign|roundShift(m,-(scale+24));
 let exponent=e,significand=roundShift(m,exponent-scale-10);
 if(significand===2048){exponent++;significand=1024;}
 if(exponent>15)throw RangeError("Unexpected half sampler overflow");
 return sign|((exponent+15)<<10)|(significand-1024);
}
export function nativeHalfBlendBits(taps,kx,ky){
 if(taps?.length!==4||!Array.from(taps).every(validWord)||!validWeight(kx)||!validWeight(ky))throw RangeError("Finite half words and Q8 weights required");
 return blend(taps,kx,ky);
}
function align(taps,weights){
 // Scalar lanes retain the finite G14G alignment and truncation order.
 const b0=taps[0],b1=taps[1],b2=taps[2],b3=taps[3];
 const e0=(b0>>10)&31,e1=(b1>>10)&31,e2=(b2>>10)&31,e3=(b3>>10)&31;
 const m0=(b0&1023)+(e0?1024:0),m1=(b1&1023)+(e1?1024:0),m2=(b2&1023)+(e2?1024:0),m3=(b3&1023)+(e3?1024:0);
 const w0=weights[0],w1=weights[1],w2=weights[2],w3=weights[3];
 const s0=e0?e0-25:-24,s1=e1?e1-25:-24,s2=e2?e2-25:-24,s3=e3?e3-25:-24;
 const common=Math.max(m0&&w0?s0+log2i(m0)+log2i(w0)-16:-128,
  m1&&w1?s1+log2i(m1)+log2i(w1)-16:-128,
  m2&&w2?s2+log2i(m2)+log2i(w2)-16:-128,
  m3&&w3?s3+log2i(m3)+log2i(w3)-16:-128);
 if(common===-128)return [0,common];
 const lane=(b,m,w,s)=>m&&w?Math.trunc((b&0x8000?-m*w:m*w)*2**(s+1-common)):0;
 return [lane(b0,m0,w0,s0)+lane(b1,m1,w1,s1)+lane(b2,m2,w2,s2)+lane(b3,m3,w3,s3),common];
}
function blend(taps,kx,ky){
 const [sum,e]=align(taps,[(256-kx)*(256-ky),kx*(256-ky),(256-kx)*ky,kx*ky]);
 return pack(sum,e-17);
}
export function nativeHalfMipWeights(kx,ky,r){
 if(!validWeight(kx)||!validWeight(ky)||!Number.isInteger(r)||r<0||r>64)throw RangeError("Invalid mip weights");
 const a=Math.floor(((256-kx)*(256-ky)*r+32)/64),b=Math.floor((kx*(256-ky)*r+32)/64);
 return [a,b,(256-kx)*r*4-a,kx*r*4-b];
}
export function nativeHalfTrilinearBits(tapsA,tapsB,kx,ky,bx,by,r){
 if(tapsA?.length!==4||tapsB?.length!==4||![...tapsA,...tapsB].every(validWord)||!Number.isInteger(r)||r<0||r>63)throw RangeError("Invalid finite half mip operands");
 return trilinear(tapsA,tapsB,kx,ky,bx,by,r);
}
function trilinear(tapsA,tapsB,kx,ky,bx,by,r){
 const [a,ea]=align(tapsA,nativeHalfMipWeights(kx,ky,64-r)),[b,eb]=align(tapsB,nativeHalfMipWeights(bx,by,r)),e=Math.max(ea,eb);
 return pack(Math.trunc(a*2**(ea-e))+Math.trunc(b*2**(eb-e)),e-17);
}
export function nativeHalfAxis(u,n){
 if(!Number.isFinite(u)||!Number.isSafeInteger(n)||n<=0||n>4096)throw RangeError("Invalid normalized half sampler coordinate");
 const f=Math.fround,z=Math.max(0,Math.min(n-1,f(f(f(u)*n)-.5)));
 if(!Number.isFinite(z))throw RangeError("Half coordinate transport overflow");
 const i=Math.floor(z);return [i,Math.min(i+1,n-1),Math.round((z-i)*256)];
}
const textureWord=w=>(w&0x7fff)===0?0:w;
export const copyHalfTransport=Symbol("internal half texture transport");
const halfFootprint=Symbol("internal half texture footprint");
export const sampleHalfRGBA=Symbol("internal four-channel half mip sample");
export class NativeHalfTexture{
 #words;
 constructor(width,height,words){
  if(![width,height].every(n=>Number.isSafeInteger(n)&&n>0&&n<=4096)||width*height>16_777_216||words?.length!==width*height*4||!(Object.getPrototypeOf(words)===Uint16Array.prototype&&words[Symbol.iterator]===Uint16Array.prototype[Symbol.iterator]?Uint16Array.prototype.every.call(words,validWord):Array.from(words).every(validWord)))throw RangeError("Invalid finite RGBA16Float texture");
  this.width=width;this.height=height;this.#words=Uint16Array.from(words);Object.freeze(this);
 }
 static fromValues(width,height,values){
  if(values?.length!==width*height*4)throw RangeError("Invalid half texture values");
  const words=Uint16Array.from(values,v=>{const b=binary16Bits(v);if(!validWord(b)||decodeBinary16(b)!==v)throw RangeError("Source must contain finite binary16 values");return b;});
  return new NativeHalfTexture(width,height,words);
 }
 // Only copies immutable words; callers cannot obtain the backing array.
 [copyHalfTransport](words,texels,offset){
  words.set(this.#words,offset);
  if(texels)for(let i=0;i<this.#words.length;i++)texels[offset+i]=decodeBinary16(this.#words[i]);
 }
 // The returned tap accessor only returns fresh arrays, never backing words.
 [halfFootprint](u,v){
  const [a,b,kx]=nativeHalfAxis(u,this.width),[d,e,ky]=nativeHalfAxis(v,this.height),w=this.width,t=this.#words;
  const i0=(d*w+a)*4,i1=(d*w+b)*4,i2=(e*w+a)*4,i3=(e*w+b)*4;
  return {kx,ky,taps:c=>[t[i0+c],t[i1+c],t[i2+c],t[i3+c]]};
 }
 taps(u,v,c){
  if(!Number.isInteger(c)||c<0||c>3)throw RangeError("Invalid half channel");
  const [a,b,x]=nativeHalfAxis(u,this.width),[d,e,y]=nativeHalfAxis(v,this.height),w=this.width,t=this.#words;
  return {words:[t[(d*w+a)*4+c],t[(d*w+b)*4+c],t[(e*w+a)*4+c],t[(e*w+b)*4+c]],kx:x,ky:y};
 }
 sampleBits(u,v,c){const t=this.taps(u,v,c);return textureWord(blend(t.words,t.kx,t.ky));}
 sample(u,v,c){return decodeBinary16(this.sampleBits(u,v,c));}
}

export class NativeHalfMipTexture{
 #levels;
 constructor(levels){
  if(!Array.isArray(levels)||!levels.length||levels.length>12||levels.some((l,i)=>!(l instanceof NativeHalfTexture)||i>0&&(l.width!==Math.max(1,Math.floor(levels[i-1].width/2))||l.height!==Math.max(1,Math.floor(levels[i-1].height/2)))))throw RangeError("Invalid half mip chain");
  this.#levels=levels.slice();this.count=levels.length;Object.freeze(this);
 }
 sampleBits(u,v,lod,c){
  if(!Number.isFinite(lod))throw RangeError("Finite mip LOD required");
  const q=Math.floor(Math.max(0,Math.min(this.count-1,decodeBinary16(binary16Bits(Math.fround(lod)))))*64),a=Math.floor(q/64),r=q%64;
  const t=this.#levels[a].taps(u,v,c);if(!r)return textureWord(blend(t.words,t.kx,t.ky));
  const b=this.#levels[Math.min(a+1,this.count-1)].taps(u,v,c);
  return textureWord(nativeHalfTrilinearBits(t.words,b.words,t.kx,t.ky,b.kx,b.ky,r));
 }
 [sampleHalfRGBA](u,v,lod){
  if(!Number.isFinite(lod))throw RangeError("Finite mip LOD required");
  const q=Math.floor(Math.max(0,Math.min(this.count-1,decodeBinary16(binary16Bits(Math.fround(lod)))))*64),a=Math.floor(q/64),r=q%64;
  const t=this.#levels[a][halfFootprint](u,v),b=r?this.#levels[Math.min(a+1,this.count-1)][halfFootprint](u,v):null;
  return [0,1,2,3].map(c=>decodeBinary16(textureWord(b?trilinear(t.taps(c),b.taps(c),t.kx,t.ky,b.kx,b.ky,r):blend(t.taps(c),t.kx,t.ky))));
 }
 sample(u,v,lod,c){return decodeBinary16(this.sampleBits(u,v,lod,c));}
}

// One explicitly submitted public Metal blit stage, not a fused multi-mip
// dispatch. The sampled half value is stored with canonical positive zero.
export function nativePublicBlitHalfDownsample(words,width,height){
 if(![width,height].every(n=>Number.isSafeInteger(n)&&n>0&&n<=4096)||Math.max(width,height)<2||words?.length!==width*height*4||!Array.from(words).every(validWord))throw RangeError("Invalid public half mip source");
 const w=Math.max(1,Math.floor(width/2)),h=Math.max(1,Math.floor(height/2)),out=new Uint16Array(w*h*4);
 const f=Math.fround;
 // Resolve each axis once; preserve native Float32 center transport.
 const xs=Array.from({length:w},(_,i)=>nativeHalfAxis(f((i+.5)/w),width));
 const ys=Array.from({length:h},(_,i)=>nativeHalfAxis(f((i+.5)/h),height));
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const [a,b,k]=xs[x],[d,e,l]=ys[y];
  const indices=[d*width+a,d*width+b,e*width+a,e*width+b];
  for(let c=0;c<4;c++){
   const v=blend(indices.map(j=>words[j*4+c]),k,l);
   out[(y*w+x)*4+c]=(v&0x7fff)===0?0:v;
  }
 }
 return {width:w,height:h,words:out};
}

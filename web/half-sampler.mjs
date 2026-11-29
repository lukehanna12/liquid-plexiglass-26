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
 const mantissas=[0,0,0,0],exponents=[0,0,0,0];
 let common=-128;
 for(let i=0;i<4;i++){
  const b=taps[i],e=(b>>10)&31,m=(b&1023)+(e?1024:0),w=weights[i];
  if(!m||!w)continue;
  const scale=e?e-25:-24;
  mantissas[i]=b&0x8000?-m*w:m*w;exponents[i]=scale;
  common=Math.max(common,scale+log2i(m)+log2i(w)-16);
 }
 if(common===-128)return [0,common];
 let sum=0;
 for(let i=0;i<4;i++)if(mantissas[i])sum+=Math.trunc(mantissas[i]*2**(exponents[i]+1-common));
 return [sum,common];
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
 const [a,ea]=align(tapsA,nativeHalfMipWeights(kx,ky,64-r)),[b,eb]=align(tapsB,nativeHalfMipWeights(bx,by,r)),e=Math.max(ea,eb);
 return pack(Math.trunc(a*2**(ea-e))+Math.trunc(b*2**(eb-e)),e-17);
}
export function nativeHalfAxis(u,n){
 if(!Number.isFinite(u)||!Number.isSafeInteger(n)||n<=0||n>4096)throw RangeError("Invalid normalized half sampler coordinate");
 const f=Math.fround,z=Math.max(0,Math.min(n-1,f(f(f(u)*n)-.5)));
 if(!Number.isFinite(z))throw RangeError("Half coordinate transport overflow");
 const i=Math.floor(z);return [i,Math.min(i+1,n-1),Math.round((z-i)*256)];
}
export class NativeHalfTexture{
 #words;
 constructor(width,height,words){
  if(![width,height].every(n=>Number.isSafeInteger(n)&&n>0&&n<=4096)||width*height>16_777_216||words?.length!==width*height*4||!Array.from(words).every(validWord))throw RangeError("Invalid finite RGBA16Float texture");
  this.width=width;this.height=height;this.#words=Uint16Array.from(words);Object.freeze(this);
 }
 static fromValues(width,height,values){
  if(values?.length!==width*height*4)throw RangeError("Invalid half texture values");
  const words=Uint16Array.from(values,v=>{const b=binary16Bits(v);if(!validWord(b)||decodeBinary16(b)!==v)throw RangeError("Source must contain finite binary16 values");return b;});
  return new NativeHalfTexture(width,height,words);
 }
 taps(u,v,c){
  if(!Number.isInteger(c)||c<0||c>3)throw RangeError("Invalid half channel");
  const [a,b,x]=nativeHalfAxis(u,this.width),[d,e,y]=nativeHalfAxis(v,this.height),w=this.width,t=this.#words;
  return {words:[t[(d*w+a)*4+c],t[(d*w+b)*4+c],t[(e*w+a)*4+c],t[(e*w+b)*4+c]],kx:x,ky:y};
 }
 sampleBits(u,v,c){const t=this.taps(u,v,c);return blend(t.words,t.kx,t.ky);}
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
  const t=this.#levels[a].taps(u,v,c);if(!r)return blend(t.words,t.kx,t.ky);
  const b=this.#levels[Math.min(a+1,this.count-1)].taps(u,v,c);
  return nativeHalfTrilinearBits(t.words,b.words,t.kx,t.ky,b.kx,b.ky,r);
 }
 sample(u,v,lod,c){return decodeBinary16(this.sampleBits(u,v,lod,c));}
}

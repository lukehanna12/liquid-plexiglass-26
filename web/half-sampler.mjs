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
function blend(taps,kx,ky){
 const weights=[(256-kx)*(256-ky),kx*(256-ky),(256-kx)*ky,kx*ky];
 const mantissas=[0,0,0,0],exponents=[0,0,0,0];
 let common=-128;
 for(let i=0;i<4;i++){
  const b=taps[i],e=(b>>10)&31,m=(b&1023)+(e?1024:0),w=weights[i];
  if(!m||!w)continue;
  const scale=e?e-25:-24;
  mantissas[i]=b&0x8000?-m*w:m*w;exponents[i]=scale;
  common=Math.max(common,scale+log2i(m)+log2i(w)-16);
 }
 if(common===-128)return 0;
 let sum=0;
 for(let i=0;i<4;i++)if(mantissas[i])sum+=Math.trunc(mantissas[i]*2**(exponents[i]+1-common));
 return pack(sum,common-17);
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
 sampleBits(u,v,c){
  if(!Number.isInteger(c)||c<0||c>3)throw RangeError("Invalid half channel");
  const [a,b,x]=nativeHalfAxis(u,this.width),[d,e,y]=nativeHalfAxis(v,this.height),w=this.width,t=this.#words;
  return blend([t[(d*w+a)*4+c],t[(d*w+b)*4+c],t[(e*w+a)*4+c],t[(e*w+b)*4+c]],x,y);
 }
 sample(u,v,c){return decodeBinary16(this.sampleBits(u,v,c));}
}

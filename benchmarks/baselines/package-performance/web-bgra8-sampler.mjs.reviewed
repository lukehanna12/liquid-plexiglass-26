// Finite native BGRA8 (encoded UNORM, not linear-light) normalized clamp-edge sampler.
// Rounding structure verified against G14G public Metal half4 sampler.
import {half} from "./native-field.mjs";
import {encodeFixedOutput} from "./output-color.mjs";
const f=Math.fround;
export function axis(u,n){
 const x=Math.max(0,Math.min(n-1,f(f(u)*n)-.5)),a=Math.floor(x);
 return [a,Math.min(n-1,a+1),Math.floor((x-a)*256+.5)];
}
export function sampleBGRA8(src,w,h,u,v,c){
 const [a,b,p]=axis(u,w),[d,e,q]=axis(v,h),at=(x,y)=>src[(y*w+x)*4+c];
 const z=at(a,d)*(256-p)*(256-q)+at(b,d)*p*(256-q)+at(a,e)*(256-p)*q+at(b,e)*p*q;
 return half(Math.floor((z+2048)/4096)/(16*255));
}
export function roundEven(x){const n=Math.floor(x),v=x-n;return n+(v>.5||(v===.5&&n%2!==0)?1:0);}
export function unormByte(x){return Math.max(0,Math.min(255,roundEven(x*255)));}
export function mix32(n){n=n>>>0;n^=n>>>16;n=Math.imul(n,0x7feb352d);n^=n>>>15;n=Math.imul(n,0x846ca68b);return (n^(n>>>16))>>>0;}
export function heldout(w,h,k,n=1024){
 const src=Uint8Array.from({length:w*h*4},(_,j)=>mix32(j+10007*k)&255);
 const points=new Float32Array(n*2);
 for(let j=0;j<n;j++){
  const x=mix32(j+313*k)%(w+2)-1,y=mix32(j+701*k+17)%(h+2)-1;
  points[2*j]=(x+.5+(mix32(j+907*k+57)%1024)/1024)/w;
  points[2*j+1]=(y+.5+(mix32(j+2017*k+113)%1024)/1024)/h;
 }
 return {src,points};
}

export function weightsQ16(p,q,r){
 const a=Math.floor(((256-p)*(256-q)*r+32)/64),b=Math.floor((p*(256-q)*r+32)/64);
 return [a,b,(256-p)*r*4-a,p*r*4-b];
}
export function lodState(lod,last){
 if(!Number.isFinite(lod)||!Number.isInteger(last)||last<0)throw RangeError("Invalid LOD");
 // Match native Float32 shader input before half rounding and Q6 extraction.
 const n=Math.floor(Math.max(0,Math.min(last,half(f(lod))))*64),a=n>>6;
 return [a,Math.min(a+1,last),n&63];
}
function weighted(level,u,v,r,c){
 const {values:src,width:w,height:h}=level,[a,b,p]=axis(u,w),[d,e,q]=axis(v,h),t=weightsQ16(p,q,r);
 return src[(d*w+a)*4+c]*t[0]+src[(d*w+b)*4+c]*t[1]+src[(e*w+a)*4+c]*t[2]+src[(e*w+b)*4+c]*t[3];
}
function sampleBGRA8Code(levels,u,v,lod,c){
 const [a,b,p]=lodState(lod,levels.length-1);
 return Math.floor((weighted(levels[a],u,v,64-p,c)+weighted(levels[b],u,v,p,c)+2048)/4096);
}
export function sampleBGRA8Mip(levels,u,v,lod,c){
 return half(sampleBGRA8Code(levels,u,v,lod,c)/4080);
}
// Public Float32 return, not the Glass half-return route. Input bytes and
// normalized sample coordinates remain explicitly resolved.
export function sampleBGRA8MipFloat32(levels,u,v,lod,c){
 return f(sampleBGRA8Code(levels,u,v,lod,c)/4080);
}
// Single independently submitted public blit level, not the private diamond
// and not a promise that one multi-level blit uses stored prior mip words.
export function nativePublicBlitBGRA8Downsample(bytes,width,height){
 if(!(bytes instanceof Uint8Array)||![width,height].every(n=>Number.isSafeInteger(n)&&n>0&&n<=4096)||Math.max(width,height)<2||bytes.length!==width*height*4)throw RangeError("Invalid public BGRA8 mip source");
 const w=Math.max(1,Math.floor(width/2)),h=Math.max(1,Math.floor(height/2)),values=new Uint8Array(w*h*4);
 // The single-level LOD is exactly zero, so the second contribution is
 // zero for every validated byte. Resolve the Q8 axes and Q16 weights
 // once per destination pixel, not once per channel. All sums are exact
 // integers below 2^32; retain the final rounding and f32 transport.
 for(let y=0;y<h;y++){
  const [d,e,q]=axis(f((y+.5)/h),height);
  for(let x=0;x<w;x++){
   const [a,b,p]=axis(f((x+.5)/w),width),t=weightsQ16(p,q,64);
   const i0=(d*width+a)*4,i1=(d*width+b)*4,i2=(e*width+a)*4,i3=(e*width+b)*4;
   const dst=(y*w+x)*4;
   for(let c=0;c<4;c++){
    const z=bytes[i0+c]*t[0]+bytes[i1+c]*t[1]+bytes[i2+c]*t[2]+bytes[i3+c]*t[3];
    values[dst+c]=unormByte(f(Math.floor((z+2048)/4096)/4080));
   }
  }
 }
 return {width:w,height:h,values};
}
export function trilinearHeldout(w,h,k,n){
 const m=1+Math.floor(Math.log2(Math.max(w,h))),levels=Array.from({length:m},(_,l)=>{
  const width=Math.max(1,w>>l),height=Math.max(1,h>>l);
  return {width,height,values:Uint8Array.from({length:width*height*4},(_,j)=>mix32(j+10007*k+5011*l)&255)};
 });
 const {points:xy}=heldout(w,h,k,n),points=new Float32Array(n*4);
 for(let j=0;j<n;j++){points[4*j]=xy[2*j];points[4*j+1]=xy[2*j+1];points[4*j+2]=mix32(j+3079*k+19)%((m+1)*2048)/2048-.5;}
 return {levels,points};
}

// Explicit public native encoded texture formats, with independently supplied
// mip bytes. No automatic format selection, color management or premultiply.
const encodedFormats=["bgra8Unorm","bgra8Unorm_sRGB","bgra10XR","bgra10XR_sRGB"];
const signedDecode=x=>Math.sign(x)*(Math.abs(x)<=.04045?Math.abs(x)/12.92:((Math.abs(x)+.055)/1.055)**2.4);
let srgb12,xr13;
function prepareEncodedDecode(format){
 if(format===1&&!srgb12)srgb12=Uint16Array.from({length:256},(_,i)=>Math.floor(signedDecode(i/255)*4095+.5));
 if(format===3&&!xr13)xr13=Int16Array.from({length:1024},(_,i)=>Math.floor(signedDecode((i-384)/510)*8192+.5));
}
// Resolve coordinates and fixed-point weights once for the four channels.
// No retained sample state: these operands belong to this invocation only.
function encodedFootprint(level,u,v,r){
 const {values:src,width:w,height:h}=level,[a,b,p]=axis(u,w),[d,e,q]=axis(v,h);
 return {src,indices:[(d*w+a)*4,(d*w+b)*4,(e*w+a)*4,(e*w+b)*4],t:weightsQ16(p,q,r)};
}
function encodedCode({src,indices,t},c,format){
 const xr=format>=2,shift=c===3?0:[0,4,3,7][format];
 let sum=0;
 for(let j=0;j<4;j++){
  const i=(indices[j]+c)*(xr?2:1),code=xr?(src[i]+256*src[i+1])>>6:src[i];
  const x=c===3?(xr?Math.min(894,Math.max(384,code)):code):format===1?srgb12[code]:format===3?xr13[code]:code;
  sum+=Math.floor(x*t[j]/2**shift);
 }
 return sum;
}
function encodedValue(a,b,c,format){
 const sum=encodedCode(a,c,format)+encodedCode(b,c,format);
 if(format>=2&&c===3)return (Math.floor((sum+4096)/8192)-3072)/4080;
 if(format===1&&c!==3)return Math.floor((sum+2048)/4096)/4095;
 if(format===3)return Math.floor((sum+256)/512)/8192;
 if(format===2)return (Math.floor((sum+256)/512)-6144)/8160;
 return Math.floor((sum+2048)/4096)/4080;
}
// Internal four-channel path for an already validated immutable AIR source.
export function sampleBGRA8MipRGBA(levels,u,v,lod,narrow){
 const [lo,hi,r]=lodState(lod,levels.length-1),a=encodedFootprint(levels[lo],u,v,64-r),b=encodedFootprint(levels[hi],u,v,r);
 return [2,1,0,3].map(c=>{const x=encodedValue(a,b,c,0);return narrow?half(x):f(x);});
}
// XR sRGB RGB is Q13 and its half return rounds midpoint ties away from zero.
function xrHalf(x){
 const a=Math.abs(x),s=a===0?2**-24:2**Math.max(-24,Math.floor(Math.log2(a))-10);
 return Math.sign(x)*Math.floor(a/s+.5)*s;
}
export class NativeEncodedMipTexture{
 #levels;#format;
 constructor(format,levels){
  const code=encodedFormats.indexOf(format),xr=code>=2;
  if(code<0||!Array.isArray(levels)||levels.length<1||levels.length>12)throw RangeError("Invalid encoded texture format or mip count");
  let total=0;
  this.#levels=levels.map(({width:w,height:h,values},i)=>{
   if(![w,h].every(n=>Number.isSafeInteger(n)&&n>0&&n<=4096)||!(values instanceof Uint8Array)||values.length!==w*h*(xr?8:4)|| (i>0&&(w!==Math.max(1,Math.floor(levels[i-1].width/2))||h!==Math.max(1,Math.floor(levels[i-1].height/2)))))throw RangeError("Invalid encoded mip dimensions or bytes");
   total+=w*h;if(total>16_777_216)throw RangeError("Encoded texture budget exceeded");
   if(xr&&values.some((b,j)=>j%2===0&&(b&63)!==0))throw RangeError("XR requires explicit upper-ten-bit words");
   return {width:w,height:h,values:Uint8Array.from(values)};
  });
  prepareEncodedDecode(code);this.#format=code;this.format=format;this.count=levels.length;Object.freeze(this);
 }
 #sample(u,v,lod,narrow){
  if(![u,v,lod].every(Number.isFinite))throw RangeError("Finite encoded sample coordinates required");
  const [lo,hi,r]=lodState(lod,this.#levels.length-1);
  const a=encodedFootprint(this.#levels[lo],u,v,64-r),b=encodedFootprint(this.#levels[hi],u,v,r);
  return [2,1,0,3].map(c=>{
   const x=encodedValue(a,b,c,this.#format);
   return narrow?(this.#format===3&&c!==3?xrHalf(x):half(x)):f(x);
  });
 }
 sampleFloat32(u,v,lod){return this.#sample(u,v,lod,false);}
 sampleHalf(u,v,lod){return this.#sample(u,v,lod,true);}
}

// A single submitted sRGB blit: decode/filter first, then use the retained
// public fixed-target sRGB store quantizer. No fused-chain inference.
export function nativePublicBlitBGRA8SRGBDownsample(bytes,width,height){
 if(Math.max(width,height)<2)throw RangeError("Invalid public sRGB mip source");
 const src=new NativeEncodedMipTexture("bgra8Unorm_sRGB",[{width,height,values:bytes}]);
 const w=Math.max(1,Math.floor(width/2)),h=Math.max(1,Math.floor(height/2)),values=new Uint8Array(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const rgba=src.sampleFloat32(f((x+.5)/w),f((y+.5)/h),0);
  values.set(encodeFixedOutput(rgba,"bgra8Unorm_sRGB"),4*(y*w+x));
 }
 return {width:w,height:h,values};
}

// XR uses the native half-return path before the fixed-format store.
// sRGB midpoint-away conversion must precede the retained threshold codec.
export function nativePublicBlitXRDownsample(bytes,width,height,format){
 if(!["bgra10XR","bgra10XR_sRGB"].includes(format)||Math.max(width,height)<2)throw RangeError("Invalid public XR mip source");
 const src=new NativeEncodedMipTexture(format,[{width,height,values:bytes}]);
 const w=Math.max(1,Math.floor(width/2)),h=Math.max(1,Math.floor(height/2)),values=new Uint8Array(w*h*8);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  values.set(encodeFixedOutput(src.sampleHalf(f((x+.5)/w),f((y+.5)/h),0),format),8*(y*w+x));
 }
 return {width:w,height:h,values};
}

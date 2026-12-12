// A fixed, explicit mip lattice. Continuous normalized sampling is independent
// of display pixels. No implicit GPU-generated mipmaps or optical field cache.
import {NativeHalfTexture,NativeHalfMipTexture,copyHalfTransport,sampleHalfRGBA} from "./half-sampler.mjs";
import {sampleBGRA8MipRGBA} from "./bgra8-sampler.mjs";
const MAX_TEXELS=16_777_216;
export const gpuTransport=Symbol("internal AIR GPU transport");
export const prepareSourceLattice=Symbol("internal binary64 source lattice");
const halfInput=Symbol("validated native half input");
const finite=(a,n)=>a?.length===n&&Array.from(a).every(Number.isFinite);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const mix=(a,b,t)=>a+(b-a)*t;
export class AirMipSource{
 #levels;
 #half;
 constructor(levels,{sampling="continuous"}={},internal){
  if(!["continuous","native-half","native-bgra8"].includes(sampling))throw RangeError("Unknown AIR sampling mode");
  if(!Array.isArray(levels)||!levels.length||levels.length>12)throw RangeError("Invalid AIR mip count");
  let count=0;
  this.#levels=levels.map((l,i)=>{
   if(!l||![l.width,l.height].every(v=>Number.isSafeInteger(v)&&v>0&&v<=4096)||(internal===halfInput?!(l instanceof NativeHalfTexture):l.values?.length!==l.width*l.height*4))throw RangeError("Invalid AIR mip shape");
   if(i&&(l.width!==Math.max(1,Math.floor(levels[i-1].width/2))||l.height!==Math.max(1,Math.floor(levels[i-1].height/2))))throw RangeError("Inconsistent mip dimensions");
   count+=l.width*l.height;if(count>MAX_TEXELS)throw RangeError("AIR source budget exceeded");
   if(internal===halfInput)return l;
   if(sampling==="native-bgra8"){
    for(let j=0;j<l.values.length;j++)if(!Number.isInteger(l.values[j])||l.values[j]<0||l.values[j]>255)throw RangeError("Invalid native BGRA8 byte");
    return {width:l.width,height:l.height,values:Uint8Array.from(l.values)};
   }
   const values=Float64Array.from(l.values);
   if(!values.every((v,k)=>Number.isFinite(v)&&(k%4!==3||v>=0&&v<=1)))throw RangeError("Invalid source channel");
   // Native-half values are exactly representable; retain their original words only.
   return sampling==="native-half"?NativeHalfTexture.fromValues(l.width,l.height,values):{width:l.width,height:l.height,values};
  });
  this.sampling=sampling;
  this.#half=sampling==="native-half"?new NativeHalfMipTexture(this.#levels):null;
  this.count=this.#levels.length;this.texels=count;this.width=this.#levels[0].width;this.height=this.#levels[0].height;Object.freeze(this);
 }
 // Explicit native RGBA16Float source words, not generated optical samples.
 static fromHalfWords(levels){
  if(!Array.isArray(levels)||!levels.length||levels.length>12)throw RangeError("Invalid AIR mip levels");
  let count=0;
  return new AirMipSource(levels.map(l=>{
   if(!l||![l.width,l.height].every(v=>Number.isSafeInteger(v)&&v>0&&v<=4096)||l.words?.length!==l.width*l.height*4)throw RangeError("Invalid AIR half level");
   count+=l.width*l.height;if(count>MAX_TEXELS)throw RangeError("AIR source budget exceeded");
   // An ordinary Uint16Array already enforces the word domain; use a bulk
   // copy, while retaining generic iterable validation for other inputs.
   const typed=Object.getPrototypeOf(l.words)===Uint16Array.prototype&&l.words[Symbol.iterator]===Uint16Array.prototype[Symbol.iterator];
   const words=typed?new Uint16Array(l.words):Uint16Array.from(l.words,b=>{if(!Number.isInteger(b)||b<0||b>65535||(b&0x7c00)===0x7c00)throw RangeError("Nonfinite or invalid half word");return b;});
   if(typed&&!words.every(b=>(b&0x7c00)!==0x7c00))throw RangeError("Nonfinite or invalid half word");
   // Every finite binary16 value is exactly representable as f32/f64; validate
   // alpha directly on the original bits (including signed zero).
   if(words.length!==l.width*l.height*4)throw RangeError("Invalid AIR mip shape");
   for(let i=3;i<words.length;i+=4)if(words[i]>0x3c00&&words[i]!==0x8000)throw RangeError("Invalid source channel");
   return new NativeHalfTexture(l.width,l.height,words);
  }),{sampling:"native-half"},halfInput);
 }
 // Explicit encoded BGRA8Unorm bytes. No transfer or mip generation is inferred.
 static fromBGRA8Bytes(levels){return new AirMipSource(levels,{sampling:"native-bgra8"});}
 static fromFixedMipScenes(entries){
  return new AirMipSource(entries.map(({scene})=>({width:scene.width,height:scene.height,values:scene.rgba})));
 }
 sample(uv,lod){
  if(!finite(uv,2)||!Number.isFinite(lod))throw RangeError("Invalid AIR source coordinate");
  if(this.sampling==="native-bgra8")return sampleBGRA8MipRGBA(this.#levels,uv[0],uv[1],lod,true);
  if(this.#half)return this.#half[sampleHalfRGBA](uv[0],uv[1],lod);
  const z=clamp(lod,0,this.count-1),a=Math.floor(z),b=Math.min(a+1,this.count-1),t=z-a;
  const sampleLevel=i=>{
   const l=this.#levels[i],x=clamp(uv[0]*l.width-.5,0,l.width-1),y=clamp(uv[1]*l.height-.5,0,l.height-1),ix=Math.floor(x),iy=Math.floor(y),jx=Math.min(ix+1,l.width-1),jy=Math.min(iy+1,l.height-1),u=x-ix,v=y-iy;
   const at=(x,y,c)=>l.values[(y*l.width+x)*4+c];
   return [0,1,2,3].map(c=>mix(mix(at(ix,iy,c),at(jx,iy,c),u),mix(at(ix,jy,c),at(jx,jy,c),u),v));
  };
  const x=sampleLevel(a);if(a===b||t===0)return x;const y=sampleLevel(b);return x.map((v,i)=>mix(v,y[i],t));
 }
 // Prepare only separable level-zero footprint operands. No texels or
 // sampled results leave the immutable source; the caller provides output.
 [prepareSourceLattice](xs,ys){
  if(this.sampling!=="continuous"||!xs.every(Number.isFinite)||!ys.every(Number.isFinite))return null;
  const l=this.#levels[0],axis=(coords,n,stride)=>{
   const out=new Float64Array(coords.length*3);
   for(let i=0;i<coords.length;i++){
    const x=clamp(coords[i]*n-.5,0,n-1),a=Math.floor(x),b=Math.min(a+1,n-1);
    out[i*3]=a*stride;out[i*3+1]=b*stride;out[i*3+2]=x-a;
   }
   return out;
  };
  const ax=axis(xs,l.width,4),ay=axis(ys,l.height,l.width*4),v=l.values;
  return (i,j,out,offset)=>{
   const p=i*3,q=j*3,a=ax[p]+ay[q],b=ax[p+1]+ay[q],c=ax[p]+ay[q+1],d=ax[p+1]+ay[q+1],x=ax[p+2],y=ay[q+2];
   for(let k=0;k<4;k++)out[offset+k]=mix(mix(v[a+k],v[b+k],x),mix(v[c+k],v[d+k],x),y);
  };
 }
 // Explicit public Float32 encoded BGRA8 return. The AIR sample method
 // still uses native half-return compatibility arithmetic.
 sampleBGRA8Float32(uv,lod){
  if(this.sampling!=="native-bgra8"||!finite(uv,2)||!Number.isFinite(lod))throw RangeError("Invalid resolved BGRA8 Float32 sample");
  return sampleBGRA8MipRGBA(this.#levels,uv[0],uv[1],lod,false);
 }
 // The public transport retains both defensive arrays. GPU upload needs only
 // the actual shader operand, so native routes need not materialize unused f32 texels.
 transport(){return this.#transport(true);}
 [gpuTransport](){return this.#transport(false);}
 #transport(publicCopy){
  const native=this.sampling!=="continuous",texels=publicCopy||!native?new Float32Array(this.texels*4):null;
  const meta=new Uint32Array(this.count*4),words=native?new Uint32Array(this.texels*4):null;
  let offset=0;
  this.#levels.forEach((l,i)=>{
   meta.set([l.width,l.height,offset,0],4*i);
   const start=offset*4;
   if(this.#half)l[copyHalfTransport](words,texels,start);
   else if(words){
    words.set(l.values,start);
    if(texels)for(let j=0;j<l.values.length;j+=4){
     texels[start+j]=l.values[j+2]/255;texels[start+j+1]=l.values[j+1]/255;
     texels[start+j+2]=l.values[j]/255;texels[start+j+3]=l.values[j+3]/255;
    }
   }else texels.set(l.values,start);
   offset+=l.width*l.height;
  });
  if(texels&&!texels.every(Number.isFinite))throw RangeError("Source outside f32 transport");
  return {texels,meta,words};
 }
}

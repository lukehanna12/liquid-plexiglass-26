// A fixed, explicit mip lattice. Continuous normalized sampling is independent
// of display pixels. No implicit GPU-generated mipmaps or optical field cache.
import {NativeHalfTexture,NativeHalfMipTexture} from "./half-sampler.mjs";
import {decodeBinary16,binary16Bits} from "./binary16.mjs";
import {sampleBGRA8Mip} from "./bgra8-sampler.mjs";
const MAX_TEXELS=16_777_216;
const finite=(a,n)=>a?.length===n&&Array.from(a).every(Number.isFinite);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const mix=(a,b,t)=>a+(b-a)*t;
export class AirMipSource{
 #levels;
 #half;
 constructor(levels,{sampling="continuous"}={}){
  if(!["continuous","native-half","native-bgra8"].includes(sampling))throw RangeError("Unknown AIR sampling mode");
  if(!Array.isArray(levels)||!levels.length||levels.length>12)throw RangeError("Invalid AIR mip count");
  let count=0;
  this.#levels=levels.map((l,i)=>{
   if(!l||![l.width,l.height].every(v=>Number.isSafeInteger(v)&&v>0&&v<=4096)||l.values?.length!==l.width*l.height*4)throw RangeError("Invalid AIR mip shape");
   if(i&&(l.width!==Math.max(1,Math.floor(levels[i-1].width/2))||l.height!==Math.max(1,Math.floor(levels[i-1].height/2))))throw RangeError("Inconsistent mip dimensions");
   count+=l.width*l.height;if(count>MAX_TEXELS)throw RangeError("AIR source budget exceeded");
   if(sampling==="native-bgra8"){
    for(let j=0;j<l.values.length;j++)if(!Number.isInteger(l.values[j])||l.values[j]<0||l.values[j]>255)throw RangeError("Invalid native BGRA8 byte");
    return {width:l.width,height:l.height,values:Uint8Array.from(l.values)};
   }
   const values=Float64Array.from(l.values);
   if(!values.every((v,k)=>Number.isFinite(v)&&(k%4!==3||v>=0&&v<=1)))throw RangeError("Invalid source channel");
   return {width:l.width,height:l.height,values};
  });
  this.sampling=sampling;
  this.#half=sampling==="native-half"?new NativeHalfMipTexture(this.#levels.map(l=>NativeHalfTexture.fromValues(l.width,l.height,l.values))):null;
  this.count=this.#levels.length;this.texels=count;this.width=this.#levels[0].width;this.height=this.#levels[0].height;Object.freeze(this);
 }
 // Explicit native RGBA16Float source words, not generated optical samples.
 static fromHalfWords(levels){
  if(!Array.isArray(levels)||!levels.length||levels.length>12)throw RangeError("Invalid AIR mip levels");
  let count=0;
  return new AirMipSource(levels.map(l=>{
   if(!l||![l.width,l.height].every(v=>Number.isSafeInteger(v)&&v>0&&v<=4096)||l.words?.length!==l.width*l.height*4)throw RangeError("Invalid AIR half level");
   count+=l.width*l.height;if(count>MAX_TEXELS)throw RangeError("AIR source budget exceeded");
   const values=Float64Array.from(l.words,b=>{if(!Number.isInteger(b)||b<0||b>65535||(b&0x7c00)===0x7c00)throw RangeError("Nonfinite or invalid half word");return decodeBinary16(b);});
   return {width:l.width,height:l.height,values};
  }),{sampling:"native-half"});
 }
 // Explicit encoded BGRA8Unorm bytes. No transfer or mip generation is inferred.
 static fromBGRA8Bytes(levels){return new AirMipSource(levels,{sampling:"native-bgra8"});}
 static fromFixedMipScenes(entries){
  return new AirMipSource(entries.map(({scene})=>({width:scene.width,height:scene.height,values:scene.rgba})));
 }
 sample(uv,lod){
  if(!finite(uv,2)||!Number.isFinite(lod))throw RangeError("Invalid AIR source coordinate");
  if(this.sampling==="native-bgra8")return [2,1,0,3].map(c=>sampleBGRA8Mip(this.#levels,uv[0],uv[1],lod,c));
  if(this.#half)return [0,1,2,3].map(c=>this.#half.sample(uv[0],uv[1],lod,c));
  const z=clamp(lod,0,this.count-1),a=Math.floor(z),b=Math.min(a+1,this.count-1),t=z-a;
  const sampleLevel=i=>{
   const l=this.#levels[i],x=clamp(uv[0]*l.width-.5,0,l.width-1),y=clamp(uv[1]*l.height-.5,0,l.height-1),ix=Math.floor(x),iy=Math.floor(y),jx=Math.min(ix+1,l.width-1),jy=Math.min(iy+1,l.height-1),u=x-ix,v=y-iy;
   const at=(x,y,c)=>l.values[(y*l.width+x)*4+c];
   return [0,1,2,3].map(c=>mix(mix(at(ix,iy,c),at(jx,iy,c),u),mix(at(ix,jy,c),at(jx,jy,c),u),v));
  };
  const x=sampleLevel(a);if(a===b||t===0)return x;const y=sampleLevel(b);return x.map((v,i)=>mix(v,y[i],t));
 }
 transport(){
  const texels=new Float32Array(this.texels*4),meta=new Uint32Array(this.count*4);let offset=0;
  const bgra=this.sampling==="native-bgra8"?new Uint32Array(this.texels*4):null;
  this.#levels.forEach((l,i)=>{
   meta.set([l.width,l.height,offset,0],4*i);
   if(bgra){
    bgra.set(l.values,offset*4);
    for(let j=0;j<l.values.length;j+=4)for(let c=0;c<4;c++)texels[offset*4+j+c]=l.values[j+[2,1,0,3][c]]/255;
   }else texels.set(l.values,offset*4);
   offset+=l.width*l.height;
  });
  if(!texels.every(Number.isFinite))throw RangeError("Source outside f32 transport");
  const words=bgra??(this.#half?Uint32Array.from(texels,binary16Bits):null);
  return {texels,meta,words};
 }
}

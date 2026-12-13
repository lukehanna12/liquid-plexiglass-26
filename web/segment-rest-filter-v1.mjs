// V20 finite native four-tap filters. Coordinates and source allocation are
// explicit; this is not an output-dependent raster cache or a continuous
// rendering implementation. Source sampler is the qualified half texture.
import {NativeHalfTexture,nativeHalfAxis} from "./half-sampler.mjs";
import {binary16Bits,decodeBinary16} from "./binary16.mjs";
const f=Math.fround,h=x=>decodeBinary16(binary16Bits(x));
const vec=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);
const half=x=>Number.isFinite(x)&&h(x)===x;
export function segmentRestFilterSampleV1({source,uv,offsets,weights,kind,edr=1,definedRect=[0,0,source?.width,source?.height]}){
 if(!(source instanceof NativeHalfTexture)||!vec(uv,2)||!Array.isArray(offsets)||offsets.length!==4||!offsets.every(v=>vec(v,2))||
 !["downsample","narrow"].includes(kind)||!vec(weights,kind==="downsample"?4:1)||!weights.every(half)||!half(edr)||edr<0||
 !vec(definedRect,4)||!definedRect.every(Number.isSafeInteger)||definedRect[0]<0||definedRect[1]<0||definedRect[2]<=0||definedRect[3]<=0||
 definedRect[0]+definedRect[2]>source.width||definedRect[1]+definedRect[3]>source.height)throw RangeError("Invalid explicit UIKit filter operands");
 const [x,y,w,hh]=definedRect;
 const coords=offsets.map(([dx,dy])=>[f(f(uv[0])+f(dx)),f(f(uv[1])+f(dy))]);
 for(const [u,v] of coords){
  const [a,b,k]=nativeHalfAxis(u,source.width),[c,d,l]=nativeHalfAxis(v,source.height);
  const xs=k===0?[a]:k===256?[b]:[a,b],ys=l===0?[c]:l===256?[d]:[c,d];
  if(xs.some(p=>p<x||p>=x+w)||ys.some(p=>p<y||p>=y+hh))throw RangeError("Filter tap outside defined source domain");
 }
 const out=[];
 for(let c=0;c<4;c++){
  const t=coords.map(([u,v])=>source.sample(u,v,c));let z;
  if(kind==="downsample"){z=0;for(let j=0;j<4;j++)z=h(z+t[j]*weights[j]);}
  else z=h(h(h(h(t[0]+t[1])+t[2])+t[3])*weights[0]);
  if(c<3)z=h(z*edr);
  if(!Number.isFinite(z))throw RangeError("Filter half arithmetic overflow");
  out.push(binary16Bits(z));
 }
 return Object.freeze(out);
}

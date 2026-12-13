// V28: finite native source from a current root attachment and the observed
// capture geometry/copy ABI. Padding outside the drawn rectangle is not read.
import {NativeHalfTexture} from "./half-sampler.mjs";
import {AirMipSource} from "./air-mip-source.mjs";
import {binary16Bits,decodeBinary16} from "./binary16.mjs";
import {segmentRestFilterSampleV1} from "./segment-rest-filter-v1.mjs";
import {nativeCopyBase} from "./native-diamond.mjs";
const f=Math.fround;
const ints=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(Number.isSafeInteger);
export function segmentTrackSourceV1({root,sourceSize,atlasOrigin,definedRect,copyBase,copyLimits}){
 if(!(root instanceof NativeHalfTexture)||!ints(sourceSize,2)||!sourceSize.every(n=>n>0&&n<=4096&&n%2===0)||sourceSize[0]*sourceSize[1]>16_777_216||!ints(atlasOrigin,2)||!ints(definedRect,4)||!ints(copyBase,2)||!ints(copyLimits,4))throw RangeError("Invalid explicit track capture operands");
 const [w,h]=sourceSize,[x0,y0,dw,dh]=definedRect,[ox,oy]=atlasOrigin,[l,t,r,b]=copyLimits;
 if(x0<0||y0<0||dw<=0||dh<=0||x0+dw>w||y0+dh>h||l<x0||t<y0||r<l||b<t||r>=x0+dw||b>=y0+dh)throw RangeError("Track copy must read only defined capture texels");
 const capture=new Uint16Array(w*h*4),sx=f(1/root.width),sy=f(1/root.height),offsets=[[-sx,sy],[sx,sy],[-sx,-sy],[sx,-sy]];
 for(let y=y0;y<y0+dh;y++)for(let x=x0;x<x0+dw;x++){
  const uv=[f(f((x+ox+.5)*4)*sx),f(f((y+oy+.5)*4)*sy)];
  capture.set(segmentRestFilterSampleV1({source:root,uv,offsets,weights:[.25,.25,.25,.25],kind:"downsample"}),(y*w+x)*4);
 }
 const levels=nativeCopyBase(Float64Array.from(capture,decodeBinary16),w,h,{base:copyBase,limits:copyLimits,baseSize:[w,h],mipSize:[w/2,h/2],noBaseMip:false,unorm:false}).map(({width,height,values})=>({width,height,words:Uint16Array.from(values,binary16Bits)}));
 return Object.freeze({capture:new NativeHalfTexture(w,h,capture),source:AirMipSource.fromHalfWords(levels)});
}

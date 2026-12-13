// V23 joins the native finite stages in their actual pass order. The input is
// the current track attachment, not an output-dependent texture cache.
// Native capture allocation and raster derivative coverage remain explicit.
import {NativeHalfTexture,copyHalfTransport} from "./half-sampler.mjs";
import {decodeBinary16} from "./binary16.mjs";
import {segmentRestFilterSampleV1} from "./segment-rest-filter-v1.mjs";
import {segmentRestMatrixBindingV1,segmentRestMatrixSampleV1} from "./segment-rest-matrix-v1.mjs";
import {segmentRestCompositePlanV1,segmentRestCompositeSampleV1} from "./segment-rest-composite-v1.mjs";
const f=Math.fround;
const offsets=(x,y)=>[[-x,y],[x,y],[-x,-y],[x,-y]];
const pair=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isSafeInteger);
export function segmentRestFiniteAtlasV1({root,geometry,downsampleSize,narrowOffset,scheme}){
 if(!(root instanceof NativeHalfTexture)||!pair(downsampleSize)||!Array.isArray(narrowOffset)||narrowOffset.length!==2||!narrowOffset.every(v=>Number.isFinite(v)&&v>0&&v<1)||!["light","dark"].includes(scheme))throw RangeError("Invalid finite UIKit pipeline operands");
 const p=segmentRestCompositePlanV1(geometry),[sw,sh]=p.sourceSize,[dw,dh]=p.definedSize,[ox,oy]=geometry.atlasOrigin,[cw,ch]=downsampleSize;
 if(cw<dw||ch<dh||cw>sw||ch>sh)throw RangeError("Invalid downsample draw size");
 // The observed native clear establishes zero guard texels outside the
 // downsample draw. Padding is never read from an uninitialized resource.
 const down=new Uint16Array(sw*sh*4),out=new Uint16Array(down.length);
 const sx=f(1/root.width),sy=f(1/root.height),d=offsets(sx,sy);
 for(let y=0;y<ch;y++)for(let x=0;x<cw;x++){
  const uv=[f(f((x+ox+.5)*4)*sx),f(f((y+oy+.5)*4)*sy)];
  down.set(segmentRestFilterSampleV1({source:root,uv,offsets:d,weights:[.25,.25,.25,.25],kind:"downsample"}),(y*sw+x)*4);
 }
 const input=new NativeHalfTexture(sw,sh,down),coefficients=segmentRestMatrixBindingV1({scheme}),n=offsets(...narrowOffset);
 for(let y=0;y<dh;y++)for(let x=0;x<dw;x++){
  const uv=[f((x+.5)/sw),f((y+.5)/sh)];
  const q=segmentRestFilterSampleV1({source:input,uv,offsets:n,weights:[.25],kind:"narrow"});
  out.set(segmentRestMatrixSampleV1({rgba:q.map(decodeBinary16),coefficients}),(y*sw+x)*4);
 }
 return new NativeHalfTexture(sw,sh,out);
}
export function renderSegmentRestFiniteV1({root,geometry,downsampleSize,narrowOffset,scheme,coverage}){
 if(!(root instanceof NativeHalfTexture)||!(coverage instanceof Uint16Array)||coverage.length!==root.width*root.height)throw RangeError("Explicit finite UIKit root and coverage required");
 const p=segmentRestCompositePlanV1(geometry),source=segmentRestFiniteAtlasV1({root,geometry,downsampleSize,narrowOffset,scheme}),out=new Uint16Array(root.width*root.height*4);
 root[copyHalfTransport](out,null,0);
 for(let k=0;k<coverage.length;k++){
  const a=decodeBinary16(coverage[k]);
  if(!Number.isFinite(a)||a<0||a>1)throw RangeError("Invalid UIKit coverage");
  if(a===0)continue;
  const x=k%root.width,y=Math.floor(k/root.width);
  out.set(segmentRestCompositeSampleV1({source,plan:p,point:[x+.5,y+.5],destination:Array.from(out.subarray(k*4,k*4+4),decodeBinary16),coverage:a}),k*4);
 }
 return out;
}

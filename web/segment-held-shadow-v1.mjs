// Resolved finite UIKit content shadow. The native A8 inverse-mask and
// BGRA8 noise inputs are explicit; neither is inferred from the output.
import {NativeHalfTexture,copyHalfTransport} from "./half-sampler.mjs";
import {binary16Bits as bits,decodeBinary16 as dec} from "./binary16.mjs";
import {segmentLabelAlphaV1} from "./segment-rest-label-v1.mjs";
import {segmentLensHeldCornerPlanV1,segmentLensCornerMixV1} from "./segment-lens-v1.mjs";
const f=Math.fround,h=x=>dec(bits(x));
export function segmentHeldShadowPlanV1({rect}){
 const p=segmentLensHeldCornerPlanV1({rect}),[x,y,w]=rect;
 if(!Number.isInteger(x))throw RangeError("Fractional held shadow geometry not yet qualified");
 const xs=[x-12,x+39,x+w-39,x+w+22],us=[0,51/112,51/112,1],vertices=[];
 for(const [yy,v] of [[y-5,1],[y+85,0]])for(let i=0;i<4;i++)vertices.push(Object.freeze([xs[i],yy,f(us[i]),v]));
 return Object.freeze({size:p.size,scissor:p.scissor,vertices:Object.freeze(vertices),maskSize:Object.freeze([56,45]),noiseSize:Object.freeze([32,32]),opacity:.12158203125,noiseScale:.0001220703125});
}
export function renderSegmentHeldShadowV1({rect,before,mask,noise}){
 const p=segmentHeldShadowPlanV1({rect}),[l,t,sw,sh]=p.scissor,[w,height]=p.size;
 if(!(before instanceof NativeHalfTexture)||before.width!==w||before.height!==height||!(mask instanceof Uint8Array)||mask.length!==56*45||!(noise instanceof Uint8Array)||noise.length!==32*32*4)throw RangeError("Explicit native shadow inputs required");
 const out=new Uint16Array(w*height*4);before[copyHalfTransport](out,null,0);
 for(let y=t;y<t+sh;y++)for(let x=l;x<l+sw;x++){
  const dx=x+.5-l,dy=y+.5-t,u=dx<39?(dx+12)/112:dx<sw-39?51/112:(51+dx-(sw-39))/112;
  const src=shadowSample(mask,noise,x,y,u,f(1-(dy+5)/90),p),keep=h(1-src[3]),i=(y*w+x)*4;
  for(let k=0;k<4;k++)out[i+k]=bits(h(src[k]+keep*dec(out[i+k])));
 }
 return new NativeHalfTexture(w,height,out);
}
export function renderSegmentHeldShadowCornerV1({rect,before,mask,noise,coverage}){
 const after=renderSegmentHeldShadowV1({rect,before,mask,noise}),w=after.width,height=after.height,a=new Uint16Array(w*height*4),b=new Uint16Array(a.length);
 before[copyHalfTransport](a,null,0);after[copyHalfTransport](b,null,0);
 return Object.freeze({shadow:after,content:new NativeHalfTexture(w,height,segmentLensCornerMixV1({before:a,after:b,coverage}))});
}

function shadowSample(mask,noise,x,y,u,v,p){
 const alpha=h(h(1-segmentLabelAlphaV1({source:mask,size:[56,45],uv:[f(u),v]}))*p.opacity);
 const j=((y%32)*32+x%32)*4,noiseA=h(h(h(noise[j+3]/255)-.5)*p.noiseScale);
 const al=h(Math.max(0,Math.min(1,alpha+(alpha>0&&alpha<1?noiseA:0)))),strength=h(p.noiseScale*alpha);
 return [...([2,1,0].map(k=>h(h(h(noise[j+k]/255)-.5)*strength))),al];
}
export function renderSegmentHeldColdShadowSourceV1({rect,mask,noise,coverage}){
 const p=segmentHeldShadowPlanV1({rect}),sw=rect[2],sh=rect[3],w=64*Math.ceil(sw/64),height=64;
 if(!(mask instanceof Uint8Array)||mask.length!==56*45||!(noise instanceof Uint8Array)||noise.length!==32*32*4||!(coverage instanceof Uint16Array)||coverage.length!==w*height)throw RangeError("Explicit cold shadow source inputs required");
 const out=new Uint16Array(w*height*4);
 for(let y=0;y<sh;y++)for(let x=0;x<sw;x++){
  const dx=x+.5,dy=y+.5,u=dx<39?(dx+12)/112:dx<sw-39?51/112:(51+dx-(sw-39))/112;
  const i=y*w+x,src=shadowSample(mask,noise,x,y,u,f(1-(dy+5)/90),p),a=dec(coverage[i]);
  out.set(src.map(z=>bits(h((z===0?0:z)*a))),i*4);
 }
 return new NativeHalfTexture(w,height,out);
}

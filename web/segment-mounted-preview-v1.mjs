// Continuous presentation projection of the recovered UIKit materials.
// Native finite capture, filtering and matrix operations are reused; the
// host allocation, coverage and transitional composition are not native
// framebuffer qualification. No AppKit selected/accent paint is involved.
import {Glass,glassEffect,renderAirFrame} from "./api-core.mjs";
import {shellSourceFromScene} from "./shell-native-material.mjs";
import {segmentTrackResolvedBindingV1} from "./segment-track-appearance-v1.mjs";
import {segmentTrackSourceV1} from "./segment-track-source-v1.mjs";
import {segmentRestFilterSampleV1} from "./segment-rest-filter-v1.mjs";
import {segmentRestMatrixBindingV1,segmentRestMatrixSampleV1} from "./segment-rest-matrix-v1.mjs";
import {segmentLensHeldMaterialV1} from "./segment-lens-v1.mjs";
import {decodeNativeSdfPrefix} from "./native-field.mjs";
import {NativeHalfTexture} from "./half-sampler.mjs";
import {AirMipSource} from "./air-mip-source.mjs";
import {binary16Bits,decodeBinary16} from "./binary16.mjs";
import {validateViewport} from "./precision.mjs";
import {controlExecution,controlExactKey} from "./control-execution.mjs";
const f=Math.fround,sat=x=>Math.max(0,Math.min(1,x));
const capsule=(x,y,r)=>Math.hypot(Math.max(0,Math.abs(x-r[0]-r[2]/2)-Math.max(0,(r[2]-r[3])/2)),y-r[1]-r[3]/2)-Math.min(r[2],r[3])/2;
const surface=(rect,scheme)=>glassEffect({rect,shape:"rounded-rectangle",radii:Array(4).fill(Math.min(rect[2],rect[3])/2),glass:new Glass({scheme})});
const over=(a,b)=>a.map((v,i)=>v+(1-a[3])*b[i]);
export function prepareUIKitSegmentPreviewV1(layout,scene,{backend="auto",notification,sourceCache,execution}={}){
 const {rect,scheme,windowActive}=layout,thumb=layout.regions.thumb,progress=layout.lensProgress??0;
 if(!Array.isArray(rect)||rect.length!==4||!rect.every(Number.isFinite)||rect[2]<48||rect[3]!==48||!Array.isArray(thumb)||thumb.length!==4||!thumb.every(Number.isFinite)||thumb[2]<=0||thumb[3]<=0||!["light","dark"].includes(scheme)||!Number.isFinite(progress)||progress<0||progress>1)throw RangeError("Invalid UIKit preview geometry");
 const active=windowActive!==false,src=shellSourceFromScene(scene),sr=src.sourceRect;
 const sample=(x,y)=>src.source.sample([(x-sr[0])/sr[2],(y-sr[1])/sr[3]],0);
 // This host projection uses a one-point source lattice independent of
 // presentation resolution, with 4-point-aligned guard allocation.
 const left=4*Math.floor((Math.min(rect[0],thumb[0])-64)/4),top=4*Math.floor((Math.min(rect[1],thumb[1])-64)/4),w=4*Math.ceil((Math.max(rect[0]+rect[2],thumb[0]+thumb[2])+64-left)/4),h=4*Math.ceil((Math.max(rect[1]+48,thumb[1]+thumb[3])+64-top)/4);
 if(w>4096||h>4096||w*h>1048576)throw RangeError("UIKit preview source budget exceeded");
 const sw=2*Math.ceil(w/8),sh=2*Math.ceil(h/8);
 // Immutable input capture only: retain exactly one identical allocation
 // per mounted view. No final pixels or scaled optical frames are reused.
 const key=controlExactKey([rect,left,top,w,h]);
 let capture=sourceCache?.scene===scene&&key!==null&&sourceCache.key===key?sourceCache.capture:null;
 if(!capture){
  const rootWords=new Uint16Array(w*h*4),sums=[0,0,0,0];
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const c=sample(left+x+.5,top+y+.5);rootWords.set(c.map(binary16Bits),(y*w+x)*4);
   if(x+.5>=rect[0]-left&&x+.5<rect[0]+rect[2]-left&&y+.5>=rect[1]-top&&y+.5<rect[1]+48-top)for(let k=0;k<4;k++)sums[k]+=c[k];
  }
  const root=new NativeHalfTexture(w,h,rootWords),{source}=segmentTrackSourceV1({root,sourceSize:[sw,sh],atlasOrigin:[0,0],definedRect:[0,0,w/4,h/4],copyBase:[0,0],copyLimits:[0,0,w/4-1,h/4-1]});
  capture={rootWords,sums,source};
  if(sourceCache&&key!==null){sourceCache.scene=scene;sourceCache.key=key;sourceCache.capture=capture;}
 }
 const {rootWords,sums,source}=capture;
 // Automatic callback is a host projection, not native scene reduction.
 const luma=sums[3]>0?sat((.2126*sums[0]+.7152*sums[1]+.0722*sums[2])/sums[3]):0;
 const q=notification??Math.round(luma*64)/64;
 const branch=active?(scheme==="dark"?(q>=.9?"light":"dark"):(q>=.2?"light":"dark")):scheme;
 const binding=segmentTrackResolvedBindingV1({width:rect[2],sourceSize:[sw,sh],part:4,notification:active?q:branch==="light"?1:0,branch,active});
 const sourceRect=[left,top,4*sw,4*sh],trackSurface=surface(rect,scheme),prefix=decodeNativeSdfPrefix(binding.bytes),center=[rect[0]+rect[2]/2,rect[1]+24];
 const trackFrame=(v)=>renderAirFrame(trackSurface,source,binding.uniforms,v,{sourceRect,backend,bleed:binding.bleed,[controlExecution]:execution,capturedSdf:{prefix,center,unitsPerPoint:1,ySign:1,fwidth:1/(v.density??1)/(v.magnification??1)}});
 let pending;
 async function prepare(){
  const view={width:w,height:h,origin:[left,top],density:1,magnification:1,samples:1};
  const frame=await trackFrame(view),composed=new Uint16Array(rootWords.length);
  for(let i=0;i<w*h;i++){const k=4*i,c=Array.from(frame.rgba.subarray(k,k+4)),d=Array.from(rootWords.subarray(k,k+4),decodeBinary16);composed.set(over(c,d).map(binary16Bits),k);}
  const trackRoot=new NativeHalfTexture(w,h,composed),down=new Uint16Array(sw*sh*4),narrow=new Uint16Array(sw*sh*4);
  const offsets=(a,b)=>[[-a,b],[a,b],[-a,-b],[a,-b]],d=offsets(f(1/w),f(1/h)),n=offsets(f(.3352780342102051/sw),f(.3352780342102051/sh)),coefficients=segmentRestMatrixBindingV1({scheme});
  const cw=w/4,ch=h/4;
  for(let y=0;y<ch;y++)for(let x=0;x<cw;x++)down.set(segmentRestFilterSampleV1({source:trackRoot,uv:[f(f((x+.5)*4)*f(1/w)),f(f((y+.5)*4)*f(1/h))],offsets:d,weights:[.25,.25,.25,.25],kind:"downsample"}),(y*sw+x)*4);
  // Extend the defined host capture's last texels to the guard row/column.
  for(let y=0;y<sh;y++)for(let x=0;x<sw;x++)if(x>=cw||y>=ch){const j=(Math.min(y,ch-1)*sw+Math.min(x,cw-1))*4;down.set(down.subarray(j,j+4),(y*sw+x)*4);}
  const downSource=new NativeHalfTexture(sw,sh,down);
  for(let y=0;y<sh;y++)for(let x=0;x<sw;x++){const c=segmentRestFilterSampleV1({source:downSource,uv:[f((x+.5)/sw),f((y+.5)/sh)],offsets:n,weights:[.25],kind:"narrow"});narrow.set(segmentRestMatrixSampleV1({rgba:c.map(decodeBinary16),coefficients}),(y*sw+x)*4);}
  return {rest:new NativeHalfTexture(sw,sh,narrow),held:progress>0?AirMipSource.fromHalfWords([{width:w,height:h,words:composed}]):null};
 }
 return async viewport=>{
  const v=validateViewport(viewport),{rest,held}=await(pending??=prepare()),track=(await trackFrame(viewport)).rgba;
  let lift=null;
  if(held){
   const b=segmentLensHeldMaterialV1({kind:"background",width:Math.max(56,Math.fround(thumb[2])),sourceSize:[w,h],part:4,bleedDarken:branch==="light"});
   lift=(await renderAirFrame(surface(thumb,scheme),held,b.uniforms,viewport,{sourceRect:[left,top,w,h],backend,bleed:b.bleed})).rgba;
  }
  const out=new Float32Array(track.length),count=v.samples*v.samples;
  for(let y=0;y<v.height;y++)for(let x=0;x<v.width;x++){
   const i=(y*v.width+x)*4,base=Array.from(track.subarray(i,i+4));let r=[0,0,0,0];
   for(let sy=0;sy<v.samples;sy++)for(let sx=0;sx<v.samples;sx++){
    const px=v.origin[0]+(x+(sx+.5)/v.samples)/v.rate,py=v.origin[1]+(y+(sy+.5)/v.samples)/v.rate;
    if(capsule(px,py,thumb)<=0){const u=(px-left)/(4*sw),z=(py-top)/(4*sh);for(let k=0;k<4;k++)r[k]+=rest.sample(u,z,k)/count;}
   }
   if(lift){const l=Array.from(lift.subarray(i,i+4));r=r.map((a,k)=>a+(l[k]-a)*progress);}
   out.set(over(r,base),i);
  }
  return out;
 };
}

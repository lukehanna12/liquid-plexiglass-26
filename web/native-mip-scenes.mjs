// Explicit fixed-source mip lattice; continuous reconstruction and native
// numerical sampling are separate consumers. BGRA8 codes are not linear light.
import {ContinuousScene} from "./sampling.mjs";
import {nativeFixedMipChain} from "./native-diamond.mjs";
import {sampleBGRA8Mip} from "./bgra8-sampler.mjs";
import {NativeHalfTexture} from "./half-sampler.mjs";
export function fixedMipScenes(src,w,h,{origin=[0,0],step=[1,1],...abi}){
 if(!Array.isArray(origin)||origin.length!==2||!origin.every(Number.isFinite)||!Array.isArray(step)||step.length!==2||!step.every(x=>Number.isFinite(x)&&x>0))throw new RangeError("Invalid source coordinate map");
 const unorm=abi.unorm??true;
 return nativeFixedMipChain(src,w,h,abi).map(level=>{
  const normalized=Float64Array.from(level.values,(x,i)=>unorm?level.values[(i&~3)+[2,1,0,3][i&3]]/255:x);
  const values=level.values.slice();
  const snapshot=Object.freeze({...level,sourceOrigin:Object.freeze(level.sourceOrigin.slice()),sourcePitchXY:level.sourcePitchXY?Object.freeze(level.sourcePitchXY.slice()):undefined,get values(){return values.slice();}});
  return Object.freeze({level:snapshot,encoding:unorm?"bgra8-unorm-normalized-rgba":"rgba16float",scene:new ContinuousScene(level.width,level.height,normalized,{origin:origin.map((v,i)=>v+step[i]*level.sourceOrigin[i]),step:step.map((v,i)=>v*(level.sourcePitchXY??[level.sourcePitch,level.sourcePitch])[i])})});
 });
}
export function fixedMipField(entries){
 if(!Array.isArray(entries)||!entries.length||entries.length>12||entries.some(e=>!(e?.scene instanceof ContinuousScene)||e.encoding!==entries[0].encoding)||!["bgra8-unorm-normalized-rgba","rgba16float"].includes(entries[0].encoding))throw RangeError("Explicit consistent mip scenes required");
 const encoding=entries[0].encoding,base=entries[0].scene,last=entries.length-1;
 // Capture a consistent source snapshot: later caller mutations cannot split
 // the continuous reconstruction from native quantized diagnostics.
 const snapshots=entries.map(({scene,level})=>{
  const {width,height,values}=level;
  if(width!==scene.width||height!==scene.height||values.length!==width*height*4)throw RangeError("Invalid mip level shape");
  const bytes=encoding==="bgra8-unorm-normalized-rgba";
  const rgba=scene.rgba;
  for(let i=0;i<rgba.length;i++){
   const v=values[bytes?(i&~3)+[2,1,0,3][i&3]:i];
   if(!Number.isFinite(v)||bytes&&(!Number.isInteger(v)||v<0||v>255)||rgba[i]!==v/(bytes?255:1))throw RangeError("Mip source and reconstruction differ");
  }
  return {scene,level:{width,height,values:bytes?Uint8Array.from(values):Float64Array.from(values)}};
 });
 const levels=snapshots.map(e=>e.level);
 const halfLevels=encoding==="rgba16float"?levels.map(l=>NativeHalfTexture.fromValues(l.width,l.height,l.values)):null;
 const pitch=[base.width*base.step[0],base.height*base.step[1]],left=base.origin.map((v,i)=>v-base.step[i]/2);
 for(const {scene:s} of snapshots)for(let i=0;i<2;i++){
  const n=i?s.height:s.width;
  if(Math.abs(n*s.step[i]-pitch[i])>1e-9*Math.max(1,pitch[i])||Math.abs((s.origin[i]-left[i])-s.step[i]/2)>1e-9*Math.max(1,pitch[i]))throw RangeError("Misaligned mip lattice");
 }
 const finite=(...v)=>{if(!v.every(Number.isFinite))throw RangeError("Nonfinite mip query");};
 const uv=(x,y)=>{finite(x,y);return [(x-left[0])/pitch[0],(y-left[1])/pitch[1]];};
 return Object.freeze({
  encoding,uv,
  continuous(x,y,lod,rx=0,ry=rx){
   finite(x,y,lod,rx,ry);const l=Math.max(0,Math.min(last,lod)),a=Math.floor(l),b=Math.min(a+1,last),p=l-a;
   const A=snapshots[a].scene.box(x,y,rx,ry),B=snapshots[b].scene.box(x,y,rx,ry);
   return A.map((v,c)=>v+(B[c]-v)*p);
  },
  native(x,y,lod){
   finite(x,y,lod);const [u,v]=uv(x,y);
   if(halfLevels){if(!Number.isInteger(lod))throw RangeError("Fractional half mip interpolation remains unqualified");const l=halfLevels[Math.max(0,Math.min(last,lod))];return [0,1,2,3].map(c=>l.sample(u,v,c));}
   return [2,1,0,3].map(c=>sampleBGRA8Mip(levels,u,v,lod,c));
  }
 });
}

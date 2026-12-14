// Native held circular source composite, after the lossless backdrop warp.
// The native source is full-rate (not the resting quarter-rate atlas).
import {NativeHalfTexture,copyHalfTransport} from "./half-sampler.mjs";
import {binary16Bits as bits,decodeBinary16 as dec} from "./binary16.mjs";
import {segmentLensHeldCapturePlanV1} from "./segment-lens-v1.mjs";
import {createSegmentHeldBackdropEvaluatorV1} from "./segment-held-backdrop-v1.mjs";
import {createSegmentRestCoverageEvaluatorV1} from "./segment-rest-coverage-gpu-v1.mjs";
import {createSegmentHeldMaterialEvaluatorV1} from "./segment-held-material-v1.mjs";
const f=Math.fround,h=x=>dec(bits(x));
const indices=Object.freeze([0,1,5,5,4,0,3,7,6,6,2,3,10,11,15,15,14,10,9,13,12,12,8,9,1,2,6,6,5,1,4,5,9,9,8,4,6,7,11,11,10,6,9,10,14,14,13,9,5,6,10,10,9,5]);
export function segmentHeldBackdropCompositePlanV1({rect,rootSize}){
 const capture=segmentLensHeldCapturePlanV1({rect,rootSize,stage:"backdrop"}),[x,y,w,height]=rect,[sw,sh]=capture.size,[ox,oy]=capture.origin;
 const xs=[x,x+28,x+w-28,x+w],ys=[y,y+28,y+28,y+56],c=[-1,0,0,1],vertices=[];
 for(let j=0;j<4;j++)for(let i=0;i<4;i++)vertices.push(Object.freeze([f(xs[i]),f(ys[j]),0,1,f(xs[i]),f(ys[j]),c[i],c[j]]));
 const sx=f(1/sw),sy=f(1/sh),tex=Object.freeze([sx,sy,f(-ox*sx),f(-oy*sy),1,1,0,0]);
 const clamp=Object.freeze([f(.5*sx),f(.5*sy),f((Math.floor(x+w)-ox-.5)*sx),f((height-.5)*sy)]);
 return Object.freeze({rect:Object.freeze([...rect]),scissor:Object.freeze([Math.floor(x),y,w,height]),vertices:Object.freeze(vertices),indices,tex,clamp,sourceSize:capture.size,rootSize:Object.freeze([...rootSize])});
}
export function renderSegmentHeldBackdropCompositeV1({root,source,plan,coverage}){
 if(!(root instanceof NativeHalfTexture)||!(source instanceof NativeHalfTexture)||root.width!==plan.rootSize[0]||root.height!==plan.rootSize[1]||source.width!==plan.sourceSize[0]||source.height!==plan.sourceSize[1]||!(coverage instanceof Uint32Array)||coverage.length!==root.width*root.height)throw RangeError("Invalid held backdrop composite inputs");
 const w=root.width,out=new Uint16Array(w*root.height*4),t=plan.tex,c=plan.clamp,origin=plan.targetOrigin??[0,0];
 root[copyHalfTransport](out,null,0);
 for(let i=0;i<coverage.length;i++){
  if(!coverage[i])continue;if((coverage[i]>>>16)!==1)throw RangeError("Invalid native held coverage");
  const a=dec(coverage[i]&65535);if(a===0)continue;
  const x=i%w+.5+origin[0],y=Math.floor(i/w)+.5+origin[1],u=Math.max(c[0],Math.min(c[2],f(x*t[0]+t[2]))),v=Math.max(c[1],Math.min(c[3],f(y*t[1]+t[3])));
  const p=[0,1,2,3].map(k=>h(source.sample(u,v,k)*a)),keep=h(1-p[3]);
  for(let k=0;k<4;k++)out[4*i+k]=bits(h(p[k]+keep*dec(out[4*i+k])));
 }
 return new NativeHalfTexture(w,root.height,out);
}
export async function createSegmentHeldRootBackdropEvaluatorV1({device:provided}={}){
 const adapter=provided?null:await globalThis.navigator?.gpu?.requestAdapter({powerPreference:"high-performance"});
 if(!provided&&!adapter)throw Error("WebGPU adapter required");
 const device=provided??await adapter.requestDevice({requiredFeatures:["shader-f16"]});
 let backdrop,coverage,material,disposed=false;
 try{
  backdrop=await createSegmentHeldBackdropEvaluatorV1({device});coverage=await createSegmentRestCoverageEvaluatorV1({device});material=await createSegmentHeldMaterialEvaluatorV1({device});
  return Object.freeze({adapter:adapter?Object.freeze({vendor:adapter.info.vendor,architecture:adapter.info.architecture,isFallbackAdapter:adapter.info.isFallbackAdapter}):null,dispose(){if(!disposed){disposed=true;backdrop.dispose();coverage.dispose();material.dispose();if(!provided)device.destroy();}},async evaluate({rect,root,generic,bleedDarken,negativeShadowZero,backgroundScissor}){
   if(disposed)throw Error("Held root backdrop evaluator disposed");
   const b=await backdrop.evaluate({rect,root,generic}),plan=segmentHeldBackdropCompositePlanV1({rect,rootSize:[root.width,root.height]}),mask=await coverage.evaluatePortal({plan,size:plan.rootSize}),composited=renderSegmentHeldBackdropCompositeV1({root,source:b.warp,plan,coverage:mask});
   const bg=await material.evaluate({rect,kind:"background",root:composited,targetOrigin:[0,0],scissor:backgroundScissor,bleedDarken,negativeShadowZero});
   return Object.freeze({...b,composited,backgroundCapture:bg.capture,background:bg.final});
  }});
 }catch(e){backdrop?.dispose();coverage?.dispose();material?.dispose();if(!provided)device.destroy();throw e;}
}

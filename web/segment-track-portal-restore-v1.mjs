// V35 native track corner restoration. Circle coverage admits only the
// exterior cap triangles. The atlas is the pre-selection track capture.
import {NativeHalfTexture,copyHalfTransport} from "./half-sampler.mjs";
import {binary16Bits,decodeBinary16} from "./binary16.mjs";
import {segmentTrackPortalPlanV1} from "./segment-track-portal-v1.mjs";
const h=x=>decodeBinary16(binary16Bits(x));
export function segmentTrackPortalRestorePlanV1({rect,sourceSize,rootSize,endpoints}){
 const capture=segmentTrackPortalPlanV1({rect,sourceSize,rootSize,endpoints}),[x,y,w]=rect;
 const vertices=[],indices=[];
 for(const end of endpoints){
  const a=end==="left"?x:x+w-24,b=a+24,lo=end==="left"?1:27,hi=lo+24;
  const v=(px,py,u,v,s,t)=>Object.freeze([px,py,0,1,s,t,u,v]);
  const L=end==="left";
  const top=L?[v(a,y,-1,-1,lo,1),v(b,y,0,-1,hi,1),v(a,y+24,-1,0,lo,25),v(a,y+24,-1,0,lo,25)]:
   [v(a,y,0,-1,lo,1),v(b,y,-1,-1,hi,1),v(b,y+24,-1,0,hi,25),v(a,y,0,-1,lo,1)];
  const bottom=L?[v(a,y+24,-1,0,lo,27),v(b,y+48,0,-1,hi,51),v(b,y+48,0,-1,hi,51),v(a,y+48,-1,-1,lo,51)]:
   [v(b,y+24,-1,0,hi,27),v(b,y+24,-1,0,hi,27),v(b,y+48,-1,-1,hi,51),v(a,y+48,0,-1,lo,51)];
  const i=vertices.length;vertices.push(...top,...bottom);
  indices.push(i,i+1,i+2,i+2,i+3,i,i+4,i+5,i+6,i+6,i+7,i+4);
 }
 return Object.freeze({capture,rect:capture.draws.length?Object.freeze(rect.slice()):null,scissor:Object.freeze([0,0,...rootSize]),vertices:Object.freeze(vertices),indices:Object.freeze(indices)});
}
export function segmentTrackPortalRestoreV1({root,atlas,plan,coverage}){
 if(!(root instanceof NativeHalfTexture)||!(atlas instanceof NativeHalfTexture)||!plan?.capture||
 !Array.isArray(plan.capture.draws)||root.width!==plan.capture.rootSize[0]||root.height!==plan.capture.rootSize[1]||
 atlas.width!==plan.capture.sourceSize[0]||atlas.height!==plan.capture.sourceSize[1]||
 !(coverage instanceof Uint32Array)||coverage.length!==root.width*root.height)throw RangeError("Invalid explicit portal restore operands");
 const w=root.width,aw=atlas.width,out=new Uint16Array(w*root.height*4),src=new Uint16Array(aw*atlas.height*4);
 root[copyHalfTransport](out,null,0);atlas[copyHalfTransport](src,null,0);
 for(let i=0;i<coverage.length;i++){
  const q=coverage[i];if(q===0)continue;
  const t=decodeBinary16(q&65535);
  if((q>>>16)!==1||!Number.isFinite(t)||t<0||t>1)throw RangeError("Invalid portal coverage");
  if(t===1)continue;
  const x=i%w,y=Math.floor(i/w),d=plan.capture.draws.find(({rootRect:[rx,ry,rw,rh]})=>x>=rx+1&&x<rx+rw-1&&y>=ry+1&&y<ry+rh-1);
  if(!d)throw RangeError("Portal restoration outside native cap");
  const u=d.atlasOrigin[0]+x-d.rootRect[0],v=d.atlasOrigin[1]+y-d.rootRect[1],j=(v*aw+u)*4;
  for(let c=0;c<4;c++){const a=decodeBinary16(src[j+c]),b=decodeBinary16(out[4*i+c]);out[4*i+c]=binary16Bits(h(a-a*t)+b*t);}
 }
 return new NativeHalfTexture(w,root.height,out);
}

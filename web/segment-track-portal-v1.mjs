// Explicit native in-place copy: the root attachment is the read side;
// the portal atlas is the write side. Endpoints are resolved topology,
// not inferred from a thumb position or guessed animation state.
import {NativeHalfTexture,copyHalfTransport} from "./half-sampler.mjs";
const ints=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(Number.isSafeInteger);
export function segmentTrackPortalPlanV1({rect,sourceSize,rootSize,endpoints}){
 if(!ints(rect,4)||rect[2]<48||rect[3]!==48||!ints(sourceSize,2)||!ints(rootSize,2)||
 ![...sourceSize,...rootSize].every(n=>n>0&&n<=4096)||!Array.isArray(endpoints)||endpoints.length<1||endpoints.length>2||
 endpoints.some((v,i)=>!["left","right"].includes(v)||(i>0&&v!=="right"))||new Set(endpoints).size!==endpoints.length)
 throw RangeError("Invalid resolved UIKit track portal topology");
 const [x,y,w]=rect,draws=[],vertices=[],indices=[];
 // Observed 24-point end cap with one guard pixel on each edge.
 // Lower source rows overlap the upper rows by two; atlas rows do not.
 for(let row=0;row<2;row++)for(const end of endpoints){
  const column=end==="left"?0:26,rx=end==="left"?x-1:x+w-25,ry=y-1+24*row,ay=26*row;
  if(rx<0||ry<0||rx+26>rootSize[0]||ry+26>rootSize[1]||column+26>sourceSize[0]||ay+26>sourceSize[1])throw RangeError("UIKit portal outside submitted attachment");
  draws.push(Object.freeze({rootRect:Object.freeze([rx,ry,26,26]),atlasOrigin:Object.freeze([column,ay])}));
  const i=vertices.length;
  for(const [a,b] of [[0,0],[26,0],[26,26],[0,26]])vertices.push(Object.freeze([rx+a,ry+b,0,1,column+a,ay+b]));
  indices.push(i,i+1,i+2,i+2,i+3,i);
 }
 return Object.freeze({rootSize:Object.freeze(rootSize.slice()),sourceSize:Object.freeze(sourceSize.slice()),vertices:Object.freeze(vertices),indices:Object.freeze(indices),draws:Object.freeze(draws)});
}
export function segmentTrackPortalCaptureV1({root,plan}){
 if(!(root instanceof NativeHalfTexture)||!plan||root.width!==plan.rootSize?.[0]||root.height!==plan.rootSize?.[1]||
 !ints(plan.sourceSize,2)||!plan.sourceSize.every(n=>n>0&&n<=4096)||!Array.isArray(plan.draws)||plan.draws.length<1||plan.draws.length>4)
 throw RangeError("Invalid UIKit portal attachment");
 const [w,h]=plan.sourceSize,src=new Uint16Array(root.width*root.height*4),out=new Uint16Array(w*h*4);
 root[copyHalfTransport](src,null,0);
 for(const {rootRect,atlasOrigin} of plan.draws){
  if(!ints(rootRect,4)||!ints(atlasOrigin,2))throw RangeError("Invalid UIKit portal copy");
  const [x,y,cw,ch]=rootRect,[u,v]=atlasOrigin;
  if(cw!==26||ch!==26||x<0||y<0||u<0||v<0||x+cw>root.width||y+ch>root.height||u+cw>w||v+ch>h)throw RangeError("UIKit portal copy outside attachment");
  for(let j=0;j<ch;j++){
   const i=((y+j)*root.width+x)*4;
   out.set(src.subarray(i,i+cw*4),((v+j)*w+u)*4);
  }
 }
 return new NativeHalfTexture(w,h,out);
}

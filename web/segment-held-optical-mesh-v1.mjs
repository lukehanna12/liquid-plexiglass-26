// Resolved held optical mesh from the native split-face / split-shifted
// topology and attachment origins. No captured vertex data is required.
import {nativeSdfBounds,nativeSdfResolvedGridV1,nativeSdfMeshV1,nativeSdfMaterialize,nativeFma32} from "./native-field.mjs";
const f=Math.fround;
export function segmentLensHeldOpticalMeshV1({rect,kind,sourceSize,sourceOrigin,targetSize,targetOrigin,scissor}){
 const vec=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);
 if(!vec(rect,4)||rect[2]<=86||rect[3]!==56||!["background","foreground"].includes(kind)||![sourceSize,targetSize].every(v=>vec(v,2)&&v.every(n=>Number.isSafeInteger(n)&&n>0&&n<=4096))||![sourceOrigin,targetOrigin].every(v=>vec(v,2))||!vec(scissor,4)||!scissor.every(Number.isSafeInteger)||scissor[0]<0||scissor[1]<0||scissor[2]<=0||scissor[3]<=0||scissor[0]+scissor[2]>targetSize[0]||scissor[1]+scissor[3]>targetSize[1])throw RangeError("Invalid held optical geometry");
 const [x,y,w,h]=rect,half=[w/2,28],bg=kind==="background",bounds=nativeSdfBounds({bounds:rect,offset:bg?[0,7]:[0,0],areaScale:1,faceOutset:0,shiftedOutset:bg?16:0});
 const extent=nativeSdfMaterialize({mode:4,shapeFlags:1,scale:1,halfExtents:half,radius:28}).extent;
 const grid=nativeSdfResolvedGridV1(bounds,1,half,extent,bg?"split-shifted":"split-face");
 const positions=grid.y.flatMap(y=>grid.x.map(x=>[f(x),f(y),-1,1]));
 let draws;
 if(bg){
  const m=nativeSdfMeshV1(grid,{transformedPositions:positions,reciprocal:sourceSize.map(v=>1/v),negativeOrigin:sourceOrigin.map(v=>-v),scale:1,route:"split-shifted"});
  draws=m.draws.map((d,i)=>Object.freeze({part:[4,-4,0][i],vertices:i===1?m.vertices:Float32Array.from(Array.from(d.indices).flatMap(j=>Array.from(m.vertices.subarray(j*8,j*8+8)))),indices:i===1?d.indices:null}));
 }else{
  const verts=Float32Array.from(positions.flatMap((p,i)=>[...p,grid.sdfX[i%4],grid.sdfY[Math.floor(i/4)],f(nativeFma32(p[0],1,-sourceOrigin[0])*f(1/sourceSize[0])),f(nativeFma32(p[1],1,-sourceOrigin[1])*f(1/sourceSize[1]))]));
  draws=[[0,1,5,5,4,0,3,7,6,6,2,3,10,11,15,15,14,10,9,13,12,12,8,9],[1,2,6,6,5,1,4,5,9,9,8,4,6,7,11,11,10,6,9,10,14,14,13,9,5,6,10,10,9,5]].map((indices,i)=>Object.freeze({part:i?0:4,vertices:i?verts.subarray(0,120):verts,indices:Uint16Array.from(indices)}));
 }
 const sx=f(2/targetSize[0]),sy=f(-2/targetSize[1]),projection=[sx,0,0,0,0,sy,0,0,0,0,0,0,f(-1-f(sx*targetOrigin[0])),f(1-f(sy*targetOrigin[1])),0,1];
 return Object.freeze({bounds,grid,draws:Object.freeze(draws),scissor:Object.freeze([...scissor]),projection:Object.freeze(projection)});
}

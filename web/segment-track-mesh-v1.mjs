// V29: UIKit track's native split-shifted three-draw geometry.
// The externally clipped scissor remains an explicit resolved operand.
import {nativeSdfBounds,nativeSdfResolvedGridV1,nativeSdfMeshV1} from "./native-field.mjs";
const f=Math.fround;
export function segmentTrackMeshV1({rect,sourceSize,atlasOrigin,copyBase,active,scissor}){
 const vec=(x,n)=>Array.isArray(x)&&x.length===n&&x.every(Number.isFinite);
 if(!vec(rect,4)||rect[2]<=2*f(24*1.528665)||rect[3]!==48||typeof active!=="boolean"||!vec(sourceSize,2)||!sourceSize.every(v=>Number.isSafeInteger(v)&&v>0&&v<=4096)||!vec(atlasOrigin,2)||!vec(copyBase,2)||!vec(scissor,4)||!scissor.every(Number.isSafeInteger)||scissor[2]<=0||scissor[3]<=0)throw RangeError("Invalid UIKit split-shifted track operands");
 const bounds=nativeSdfBounds({bounds:rect,offset:[0,8],areaScale:1,faceOutset:0,shiftedOutset:active?48:0});
 const grid=nativeSdfResolvedGridV1(bounds,1,[rect[2]/2,24],f(24*1.528665),"split-shifted");
 const positions=grid.y.flatMap(y=>grid.x.map(x=>[f(x),f(y),-1,1]));
 const mesh=nativeSdfMeshV1(grid,{transformedPositions:positions,reciprocal:sourceSize.map(v=>1/v),negativeOrigin:atlasOrigin.map((v,i)=>-v-copyBase[i]),scale:.25,route:"split-shifted"});
 const draws=mesh.draws.map((d,i)=>Object.freeze({part:[4,-4,0][i],vertices:i===1?mesh.vertices:Float32Array.from(Array.from(d.indices).flatMap(j=>Array.from(mesh.vertices.subarray(j*8,j*8+8)))),indices:i===1?d.indices:null}));
 return Object.freeze({bounds,grid,scissor:Object.freeze([...scissor]),vertexStride:32,draws:Object.freeze(draws)});
}

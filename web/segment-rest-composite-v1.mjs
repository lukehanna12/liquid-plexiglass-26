// Explicit native quarter-rate resting thumb source and circular mesh.
// Derivative coverage is a separate operand, not assumed portable.
import {NativeHalfTexture,nativeHalfAxis} from "./half-sampler.mjs";
import {binary16Bits,decodeBinary16} from "./binary16.mjs";
const f=Math.fround,h=x=>decodeBinary16(binary16Bits(x));
const vec=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);
const half=x=>Number.isFinite(x)&&h(x)===x;
const indices=Object.freeze([0,1,5,5,4,0,3,7,6,6,2,3,10,11,15,15,14,10,9,13,12,12,8,9,1,2,6,6,5,1,4,5,9,9,8,4,6,7,11,11,10,6,9,10,14,14,13,9,5,6,10,10,9,5]);
export function segmentRestCompositePlanV1({rect,sourceSize,atlasOrigin,definedSize,scissor}){
 if(!vec(rect,4)||rect[2]<40||rect[3]!==40||!vec(sourceSize,2)||!vec(atlasOrigin,2)||!vec(definedSize,2)||!vec(scissor,4)||
 ![...sourceSize,...atlasOrigin,...definedSize,...scissor].every(Number.isSafeInteger)||
 sourceSize.some((n,i)=>n<3||n>4096||definedSize[i]<3||definedSize[i]>n)||scissor[2]<=0||scissor[3]<=0)throw RangeError("Invalid explicit UIKit composite geometry");
 const [x,y,w]=rect,xs=[x,x+20,x+w-20,x+w],ys=[y,y+20,y+20,y+40],c=[-1,0,0,1],vertices=[];
 for(let j=0;j<4;j++)for(let i=0;i<4;i++)vertices.push(Object.freeze([f(xs[i]),f(ys[j]),0,1,f(xs[i]/4),f(ys[j]/4),c[i],c[j]]));
 const [sw,sh]=sourceSize,[ox,oy]=atlasOrigin;
 const tex=Object.freeze([f(1/sw),f(1/sh),f(-ox/sw),f(-oy/sh),1,1,0,0]);
 // Native clamp excludes the last guard column and row.
 const clamp=Object.freeze([f(.5/sw),f(.5/sh),f((definedSize[0]-1.5)/sw),f((definedSize[1]-1.5)/sh)]);
 return Object.freeze({rect:Object.freeze(rect.slice()),scissor:Object.freeze(scissor.slice()),sourceSize:Object.freeze(sourceSize.slice()),definedSize:Object.freeze(definedSize.slice()),vertices:Object.freeze(vertices),indices,tex,clamp});
}
export function segmentRestCompositeSampleV1({source,plan,point,destination,coverage}){
 if(!(source instanceof NativeHalfTexture)||!plan||!vec(point,2)||!vec(destination,4)||!destination.every(half)||destination[3]<0||destination[3]>1||
 !half(coverage)||coverage<0||coverage>1||source.width!==plan.sourceSize?.[0]||source.height!==plan.sourceSize?.[1])throw RangeError("Invalid UIKit composite sample");
 const [x,y,w,hh]=plan.rect,[sx,sy,sw,sh]=plan.scissor;
 if(coverage===0)return Object.freeze(destination.map(binary16Bits));
 if(point[0]<Math.max(x,sx)||point[0]>=Math.min(x+w,sx+sw)||point[1]<Math.max(y,sy)||point[1]>=Math.min(y+hh,sy+sh))throw RangeError("Composite coverage outside submitted geometry");
 const t=plan.tex,c=plan.clamp;
 const u=Math.max(c[0],Math.min(c[2],f(f(point[0]*.25)*t[0]+t[2]))),v=Math.max(c[1],Math.min(c[3],f(f(point[1]*.25)*t[1]+t[3])));
 const [ax,bx,k]=nativeHalfAxis(u,source.width),[ay,by,l]=nativeHalfAxis(v,source.height);
 if((k!==256&&ax>=plan.definedSize[0])||(k!==0&&bx>=plan.definedSize[0])||(l!==256&&ay>=plan.definedSize[1])||(l!==0&&by>=plan.definedSize[1]))throw RangeError("Undefined UIKit source tap");
 const p=[0,1,2,3].map(j=>h(source.sample(u,v,j)*coverage));
 if(p[3]<0||p[3]>1)throw RangeError("Invalid composite alpha");
 const keep=h(1-p[3]),out=p.map((z,j)=>h(z+keep*destination[j]));
 if(!out.every(Number.isFinite))throw RangeError("UIKit composite overflow");
 return Object.freeze(out.map(binary16Bits));
}

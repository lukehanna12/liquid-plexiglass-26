// Bounded explicit sampled geometry candidate, not the private writer ABI.
// The post-render lossy Metal storage operation is required for comparison.
import {nativeSdfMaterialize} from "./native-field.mjs";
import {planSampledControlAssemblyV2} from "./sampled-control-allocation-v2.mjs";
export function planSampledControlMeshV1(q={}){
 if(!Array.isArray(q.rect)||q.rect.length!==4||!q.rect.every(v=>Number.isSafeInteger(v*2))||
 !Array.isArray(q.axisScale)||q.axisScale.length!==2||q.axisScale.some(v=>v!==1)||
 !["circular","continuous"].includes(q.cornerCurve))
  throw RangeError("Explicit identity-scale half-point control and corner curve required");
 const p=planSampledControlAssemblyV2(q),f=Math.fround,[x,y,w,h]=q.rect,[tw,th]=p.textureSize;
 const halfExtents=[f(w/2),f(h/2)],radius=f(Math.max(.01,Math.min(q.radius,...halfExtents)));
 const m=nativeSdfMaterialize({mode:4,shapeFlags:q.cornerCurve==="continuous"?1:0,scale:1,halfExtents,radius});
 const extent=f(m.extent),whole=m.extent>=Math.max(...halfExtents);
 const fx=f(x-Math.floor(x-9)+1),fy=f(Math.ceil(y+h+9)-(y+h)+1);
 const cx=f(fx+halfExtents[0]),cy=f(fy+halfExtents[1]),ex=f(fx+f(2*halfExtents[0])),ey=f(fy+f(2*halfExtents[1]));
 const cutx=Math.min(extent,halfExtents[0]),cuty=Math.min(extent,halfExtents[1]);
 const xs=whole?[f(fx-9),f(ex+9)]:[f(fx-9),f(fx+cutx),f(ex-cutx),f(ex+9)];
 const ys=whole?[f(fy-9),f(ey+9)]:[f(fy-9),f(fy+cuty),f(ey-cuty),f(ey+9)];
 const n=xs.length,vertices=new Float32Array(n*n*8);
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const x=xs[i],y=ys[j];
  vertices.set([f(f(f(2*x)/tw)-1),f(1-f(f(2*y)/th)),0,1,f(x-cx),f(cy-y),0,0],(j*n+i)*8);
 }
 const indices=cells=>Uint16Array.from(cells.flatMap(a=>[a,a+1,a+n+1,a+n+1,a+n,a]));
 const draws=whole?[{op:21,indices:indices([0])}]:[{op:21,indices:indices([0,2,8,10])},{op:20,indices:indices([1,4,5,6,9])}];
 return Object.freeze({textureSize:p.textureSize,faceRect:Object.freeze([fx,fy,w,h]),halfExtents:Object.freeze(halfExtents),shapeLanes:m.lanes,cornerExtent:m.extent,normalMatrix:Object.freeze([1,0,0,1]),normalBlend:0,vertexStride:32,vertices,draws:Object.freeze(draws.map(Object.freeze)),clearColor:Object.freeze([0,0,0,0]),storage:"lossy-rgba16float-required",appearance:p.appearance});
}

// Candidate for exactly the zero-footprint branch; no optical change intended.
export function specializePointSampling(source){
 const anchor="fn diamondSource(center:vec2<f32>,pitch:vec2<f32>,cell:vec2<i32>)->vec4<f32>{";
 const call="integrateSource(center+vec2<f32>(f32(x),f32(y))*p,vec2<f32>(0.0),cell)";
 if(source.split(anchor).length!==2||source.split(call).length!==2)throw Error("Pinned shader shape changed");
 const point=`// Portable optimization of the existing mathematical point reconstruction, not a native law.
fn pointSource(center:vec2<f32>,cell:vec2<i32>)->vec4<f32>{
 let n=vec2<u32>(scene.grid.xy);
 let base=cell+vec2<i32>(floor(center));let p=fract(center);
 let start=vec2<u32>(indexFloor(n.x,p.x,base.x),indexFloor(n.y,p.y,base.y));
 let end=vec2<u32>(indexCeil(n.x,p.x,base.x),indexCeil(n.y,p.y,base.y));
 let wx0=axisWeight(n.x,start.x,p.x,p.x,base.x);
 let wy0=axisWeight(n.y,start.y,p.y,p.y,base.y);
 var out=vec4<f32>(0.0);
 out+=texels[start.y*n.x+start.x]*(wx0*wy0);
 if(end.x!=start.x){
  let wx1=axisWeight(n.x,end.x,p.x,p.x,base.x);
  out+=texels[start.y*n.x+end.x]*(wx1*wy0);
 }
 if(end.y!=start.y){
  let wy1=axisWeight(n.y,end.y,p.y,p.y,base.y);
  out+=texels[end.y*n.x+start.x]*(wx0*wy1);
  if(end.x!=start.x){
   let wx1=axisWeight(n.x,end.x,p.x,p.x,base.x);
   out+=texels[end.y*n.x+end.x]*(wx1*wy1);
  }
 }
 return out;
}
`;
 return source.replace(anchor,point+anchor).replace(call,"pointSource(center+vec2<f32>(f32(x),f32(y))*p,cell)");
}

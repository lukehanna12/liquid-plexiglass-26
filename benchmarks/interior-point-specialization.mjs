// Candidate: exact interior support. Border/degenerate grids use original logic.
export function specializeInteriorPoint(source){
 const start=source.indexOf("fn pointSource("),end=source.indexOf("fn diamondSource(",start);
 if(start<0||end<0)throw Error("Point source missing");
 const body=source.slice(start,end);
 const anchor=" let base=cell+vec2<i32>(floor(center));let p=fract(center);";
 if(body.split(anchor).length!==2)throw Error("Point source structure changed");
 const candidate=body.replace(anchor,anchor+`
 // For an interior cell, clamping and integer conversion are identities.
 // Use the same weight expressions and accumulation order as the generic route.
 if(all(base>=vec2<i32>(0))&&all(base<vec2<i32>(n)-vec2<i32>(1))&&all(p>vec2<f32>(0.0))&&all(p<vec2<f32>(1.0))){
  let x=u32(base.x);let y=u32(base.y);
  let wx0=max(0.0,1.0-abs(p.x));let wx1=max(0.0,1.0-abs(p.x-1.0));
  let wy0=max(0.0,1.0-abs(p.y));let wy1=max(0.0,1.0-abs(p.y-1.0));
  var out=vec4<f32>(0.0);
  out+=texels[y*n.x+x]*(wx0*wy0);
  out+=texels[y*n.x+x+1u]*(wx1*wy0);
  out+=texels[(y+1u)*n.x+x]*(wx0*wy1);
  out+=texels[(y+1u)*n.x+x+1u]*(wx1*wy1);
  return out;
 }`);
 return source.slice(0,start)+candidate+source.slice(end);
}

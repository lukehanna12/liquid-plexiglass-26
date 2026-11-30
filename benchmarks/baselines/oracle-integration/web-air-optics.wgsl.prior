// Independent f32 continuous counterpart of explicit LPH no-bleed base stages.
// Mip texels and private parameters supplied by caller; no native ISA claim.
struct Query { point:vec4<f32>, shape:vec4<f32>, normalMatrix:vec4<f32>,
 face0:vec4<f32>,face1:vec4<f32>,face2:vec4<f32>,shadow0:vec4<f32>,shadow1:vec4<f32>,shadow2:vec4<f32>,
 weights:vec4<f32>,distances:vec4<f32>,lens:vec4<f32>,blurShadow:vec4<f32>,
 opacity:vec4<f32>,outer:vec4<f32>,holding:vec4<f32>,output:vec4<f32>,flags:vec4<f32> }
struct Result {rgba:vec4<f32>,diagnostics:vec4<f32>,status:vec4<f32>}
@group(0) @binding(0) var<storage,read> queries:array<Query>;
@group(0) @binding(1) var<storage,read> texels:array<vec4<f32>>;
@group(0) @binding(2) var<storage,read> levels:array<vec4<u32>>;
@group(0) @binding(3) var<storage,read_write> results:array<Result>;
const EPS:f32=1678.0/16777216.0;
fn sat(x:f32)->f32{return clamp(x,0.0,1.0);}
fn envelope(d:f32,a:f32,h:f32)->f32{let t=sat(-d/h);let v=1.0-t;return a*v*v/(1.0+sqrt(t*(2.0-t)));}
fn lod(x:f32)->f32{let v=select(x,.5*x+1.0,x<2.0);if(v<=0.0){return -2.0;}return max(0.0,log2(v));}
fn mipAt(uv:vec2<f32>,index:u32)->vec4<f32>{
 let l=levels[index];let dim=vec2<f32>(l.xy);let xy=clamp(uv*dim-.5,vec2<f32>(0.0),dim-1.0);
 let a=vec2<u32>(floor(xy));let b=min(a+vec2<u32>(1u),l.xy-vec2<u32>(1u));let t=fract(xy);
 let v0=mix(texels[l.z+a.y*l.x+a.x],texels[l.z+a.y*l.x+b.x],t.x);
 let v1=mix(texels[l.z+b.y*l.x+a.x],texels[l.z+b.y*l.x+b.x],t.x);
 return mix(v0,v1,t.y);
}
fn sampleMip(uv:vec2<f32>,z:f32)->vec4<f32>{
 let last=arrayLength(&levels)-1u;let t=clamp(z,0.0,f32(last));let a=u32(floor(t));let b=min(a+1u,last);
 return mix(mipAt(uv,a),mipAt(uv,b),fract(t));
}
fn snap(x:vec3<f32>)->vec3<f32>{return select(x,vec3<f32>(0.0),abs(x)<vec3<f32>(EPS));}
fn distribution(d:f32,q:Query)->f32{
 var w=q.weights.x;for(var i=0u;i<3u;i++){let a=q.weights[i+1u];if(a!=0.0){w-=a*sat((d-q.distances[i])/(q.distances[i+1u]-q.distances[i]));}}return w;
}
fn evaluate(q:Query)->Result{
 let d=q.shape.x;let coverage=q.shape.z;let n=vec2<f32>(dot(q.normalMatrix.xy,q.point.zw),dot(q.normalMatrix.zw,q.point.zw));
 var shadow=vec4<f32>(0.0);var face=vec4<f32>(0.0);var diag=vec4<f32>(-1.0,-1.0,-1.0,0.0);
 if(coverage<1.0){
  let offset=envelope(d+q.blurShadow.w,q.blurShadow.y,q.blurShadow.z);
  let t=4.0*sat(.25*q.opacity.x*q.shape.y+.5)-2.0;let z=t*t;
  let w=((((.0029544830322265625*z-.034454345703125)*z+.168212890625)*z-.560546875)*t+.5)*q.shape.w*q.opacity.w;
  diag.w=w;
  if(w<EPS&&coverage==0.0){return Result(vec4<f32>(0.0),diag,vec4<f32>(1.0,1.0,0.0,0.0));}
  var rgb=vec3<f32>(q.shadow0.w,q.shadow1.w,q.shadow2.w);var alpha=q.outer.y;
  if(q.outer.x>EPS){
   let z0=lod(q.opacity.y);diag.z=z0;let src=sampleMip(q.point.xy+n*offset,z0);
   let c=snap(src.rgb/max(src.a,EPS));
   rgb+=q.outer.x*vec3<f32>(dot(q.shadow0.xyz,c),dot(q.shadow1.xyz,c),dot(q.shadow2.xyz,c));
   alpha=mix(q.outer.y,1.0,q.outer.x);
  }
  shadow=vec4<f32>(rgb,alpha)*w;
 }
 if(coverage>0.0){
  var src=vec4<f32>(0.0);
  if(q.holding.y==1.0){
   let offset=envelope(d,q.lens.x,q.lens.y);let z0=lod(q.blurShadow.x*distribution(d+offset,q));
   if(z0<0.0){return Result(vec4<f32>(0.0),diag,vec4<f32>(0.0));}
   diag.x=z0;let a=sampleMip(q.point.xy+n*offset,z0);src=vec4<f32>(snap(a.rgb),a.a);
   if(q.outer.z>0.0){
    let s=envelope(d,q.lens.z,q.lens.w);let z1=lod(q.blurShadow.x*distribution(d+s,q));
    if(z1<0.0){return Result(vec4<f32>(0.0),diag,vec4<f32>(0.0));}
    diag.y=z1;let b=sampleMip(q.point.xy+n*s,z1);let t=q.outer.z*sat((d-q.outer.w)/(q.holding.x-q.outer.w));
    src=mix(src,vec4<f32>(snap(b.rgb),b.a),t);
   }
  }else{
   let z0=lod(q.blurShadow.x);diag.x=z0;let a=sampleMip(q.point.xy,z0);src=vec4<f32>(snap(a.rgb),a.a);
  }
  let rgb=src.rgb/max(src.a,EPS);
  let mapped=vec3<f32>(dot(q.face0.xyz,rgb)+q.face0.w,dot(q.face1.xyz,rgb)+q.face1.w,dot(q.face2.xyz,rgb)+q.face2.w);
  face=vec4<f32>(mix(rgb,mapped,q.opacity.z),1.0);
 }
 var m=mix(shadow,face,coverage);
 if(q.holding.z>0.0){
  var ramp=0.0;if(d<q.holding.w){ramp=1.0;}else if(d<q.output.x){ramp=1.0-(d-q.holding.w)/(q.output.x-q.holding.w);}
  let alpha=sat(m.a);let candidate=vec4<f32>(q.output.y*m.rgb*alpha/max(m.a,EPS),alpha);
  m=mix(m,candidate,ramp*q.holding.z);
 }
 if(q.output.z>0.0){
  var rgb=m.rgb/max(m.a,EPS);
  if(q.flags.x==1.0){let peak=max(rgb.x,max(rgb.y,rgb.z));if(peak>q.output.z){rgb*=q.output.z/peak;}}
  else{rgb=clamp(rgb,vec3<f32>(-.75),vec3<f32>(q.output.z));}
  m=vec4<f32>(rgb*m.a,m.a);
 }
 return Result(vec4<f32>(m.rgb*q.output.w,m.a),diag,vec4<f32>(0.0,1.0,0.0,0.0));
}
@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) gid:vec3<u32>){if(gid.x<arrayLength(&queries)){results[gid.x]=evaluate(queries[gid.x]);}}

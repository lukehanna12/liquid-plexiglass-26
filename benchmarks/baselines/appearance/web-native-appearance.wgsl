// Independent continuous f32 counterpart of retained QuartzCore AIR helpers.
// Explicit operands only; no inferred half packing, derivative or shader selection.
struct Query { lanes:array<vec4<f32>,10> }
struct Output { rgba:vec4<f32>, flags:vec4<f32> }
@group(0) @binding(0) var<storage,read> queries:array<Query>;
@group(0) @binding(1) var<storage,read_write> results:array<Output>;
const EPS:f32=1678.0/16777216.0;
fn sat(x:f32)->f32{return clamp(x,0.0,1.0);}
fn lane(q:Query,i:u32)->f32{return q.lanes[i/4u][i%4u];}
fn vibrant(q:Query)->Output{
 let sampled=q.lanes[1];let dest=q.lanes[2];let rgb=sampled.rgb/max(sampled.a,EPS);
 let v=vec4<f32>(rgb,sampled.a);var m=vec4<f32>(0.0);
 for(var i=0u;i<4u;i++){
  let k=12u+5u*i;
  m[i]=dot(vec4<f32>(lane(q,k),lane(q,k+1u),lane(q,k+2u),lane(q,k+3u)),v)+lane(q,k+4u);
 }
 let alpha=sat(m.a)*q.lanes[0].y;var color=m.rgb*alpha;
 let limit=q.lanes[0].z;
 if(limit>0.0){
  var straight=color/max(alpha,EPS);
  if(q.lanes[0].w>0.0){let peak=max(straight.r,max(straight.g,straight.b));if(peak>limit){straight*=limit/peak;}}
  else{straight=clamp(straight,vec3<f32>(-.75),vec3<f32>(limit));}
  color=straight*alpha;
 }
 return Output(vec4<f32>(color,alpha)+(1.0-alpha)*dest,vec4<f32>(0.0));
}
fn weight(d:f32,w:f32,n:vec2<f32>,width:f32,threshold:f32,dir:vec2<f32>,falloff:f32)->f32{
 if(d< -5.0){return 0.0;}
 let q=sat(d/width);let gate=mix(select(0.0,1.0,q<1.0),1.0-q,falloff);
 return sat(d/w+.5)*gate*sat((width-d)/w+.5)*sat((dot(dir,n)-threshold)/max(1.0-threshold,EPS));
}
fn highlight(q:Query)->Output{
 let f=q.lanes[1];let k=q.lanes[2];let t=q.lanes[3];let s=q.lanes[4];
 let len=length(f.yz);if(len==0.0){return Output(vec4<f32>(0.0),vec4<f32>(-1.0));}
 let d=-(f.x+s.w)/len;let n=f.yz/len;let w=max(q.lanes[0].y,.0001);
 let a=weight(d,w,n,k.x,k.y,vec2<f32>(k.w,t.x),s.z);
 let b=weight(d,w,n,t.y,t.z,s.xy,s.z);
 if(a+b<EPS){return Output(vec4<f32>(0.0),vec4<f32>(1.0,0.0,0.0,0.0));}
 let u=a/max(1.0+(1.0-a)*k.z,EPS);let v=b/max(1.0+(1.0-b)*t.w,EPS);
 return Output(u*q.lanes[5]+v*q.lanes[6],vec4<f32>(0.0));
}
@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) gid:vec3<u32>){
 if(gid.x>=arrayLength(&queries)){return;}
 let q=queries[gid.x];
 if(q.lanes[0].x==0.0){results[gid.x]=vibrant(q);}else{results[gid.x]=highlight(q);}
}

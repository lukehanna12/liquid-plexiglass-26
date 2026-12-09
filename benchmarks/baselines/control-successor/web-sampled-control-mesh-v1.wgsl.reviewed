enable f16;
fn sat(x:f32)->f32{return clamp(x,0.0,1.0);}
fn corner(p:vec2<f32>,ext:vec2<f32>,radius:f32,b:vec2<f32>)->vec3<f16>{
 let r=abs(radius);
 let k=r*1.5286649465560913;
 let adj=mix(k,r,max(b.x,b.y));
 let h=p-ext+adj;
 let n=abs(max(vec2<f32>(0.0),(p-ext+k)/k));
 let rad=sqrt(dot(n,n));
 let big=max(n.x,n.y);
 let u=select(sat(min(n.x,n.y)/big),0.0,big==0.0);
 let poly=((((3.1560099124908447-.9260540008544922*u)*u-3.6412200927734375)*u+1.268030047416687)*u+.2685309946537018);
 let round=rad+1.0-1.0/(1.0-u*u*sat(rad)*poly);
 let v=max(vec2<f32>(0.0),n*1.5286649465560913-.5286650061607361);
 let smoothValue=sqrt(dot(v,v))*.6541655659675598+.3458344340324402;
 let s=select(-1.0,1.0,n.y>n.x);
 let distance=min(max(f16(h.x),f16(h.y)),0.0h)+f16(k*f32(f16(mix(mix(round,smoothValue,b.x),mix(round,smoothValue,b.y),sat(s*u+(.5-s)))-1.0)));
 let z=max(vec2<f32>(0),h);
 var norm=vec2<f16>(z*inverseSqrt(dot(z,z)));
 norm=select(select(vec2<f16>(0,1),vec2<f16>(1,0),h.x>h.y),norm,norm.x+norm.y>0.0h);
 return vec3<f16>(distance,norm);
}

struct Uniforms { ext:vec4<f32>, matrix:vec4<f32>, lanes:vec4<f32> }
@group(0) @binding(0) var<uniform> u:Uniforms;
struct VertexOut { @builtin(position) position:vec4<f32>, @location(0) point:vec2<f32> }
@vertex fn vert(@location(0) position:vec4<f32>, @location(1) point:vec2<f32>)->VertexOut{
 return VertexOut(position,point);
}
fn finish(p:vec2<f32>,z:vec3<f16>)->vec4<f16>{
 let radial=vec2<f32>(p.x,p.y*u.ext.x/u.ext.y);
 var n=mix(z.yz,vec2<f16>(radial*inverseSqrt(dot(radial,radial))),vec2<f16>(f16(u.ext.w)));
 n*=inverseSqrt(dot(n,n));
 return vec4<f16>(z.x,f16(dot(vec2<f32>(n),u.matrix.xy)),f16(dot(vec2<f32>(n),u.matrix.zw)),1.0h);
}
@fragment fn f20(in:VertexOut)->@location(0) vec4<f16>{
 let p=in.point;let e=vec2<f16>(abs(p)-u.ext.xy);
 let n=select(vec2<f16>(0,select(-1.0h,1.0h,p.y>=0.0)),vec2<f16>(select(-1.0h,1.0h,p.x>=0.0),0),e.x>e.y);
 return finish(p,vec3<f16>(max(e.x,e.y),n));
}
@fragment fn f21(in:VertexOut)->@location(0) vec4<f16>{
 let p=in.point;let z=corner(abs(p),u.ext.xy,u.lanes.z,u.lanes.xy);
 return finish(p,vec3<f16>(z.x,z.yz*select(vec2<f16>(-1),vec2<f16>(1),p>=vec2<f32>(0))));
}

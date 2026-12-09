enable f16;
@group(0) @binding(0) var<storage,read> input:array<vec4<f32>>;
@group(0) @binding(1) var<storage,read_write> output:array<vec4<f16>>;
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
fn factor(r:f32,h:f32)->f32{return select(1.0,sat((-1.5286649465560913-h/r)*-1.891557216644287),r<0.0);}
@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) id:vec3<u32>){
 let i=id.x;if(i>=arrayLength(&output)){return;}
 let a=input[4*i];let b=input[4*i+1];let m=input[4*i+2];let c=input[4*i+3];
 let p=a.xy;let ext=a.zw;let op=i32(c.x);var z:vec3<f16>;
 if(op==20){
 let e=vec2<f16>(abs(p)-ext);
 z=vec3<f16>(max(e.x,e.y),select(vec2<f16>(0,select(-1.0h,1.0h,p.y>=0.0)),vec2<f16>(select(-1.0h,1.0h,p.x>=0.0),0),e.x>e.y));
 }else if(op==21){
 z=corner(abs(p),ext,b.z,b.xy);
 z=vec3<f16>(z.x,z.yz*select(vec2<f16>(-1),vec2<f16>(1),p>=vec2<f32>(0)));
 }else{
 let f=vec4<f32>(factor((b.x+b.y)*.5,ext.x),factor((b.x+b.w)*.5,ext.y),factor((b.w+b.z)*.5,ext.x),factor((b.y+b.z)*.5,ext.y));
 z=corner(p,ext,b.y,f.xw);
 var v=corner(p*vec2<f32>(-1,1),ext,b.x,f.xy);v.y=-v.y;if(v.x>z.x){z=v;}
 v=corner(p*vec2<f32>(1,-1),ext,b.z,f.zw);v.z=-v.z;if(v.x>z.x){z=v;}
 v=corner(-p,ext,b.w,f.zy);v=vec3<f16>(v.x,-v.yz);if(v.x>z.x){z=v;}
 }
 let radial=vec2<f32>(p.x,p.y*ext.x/ext.y);var n=z.yz;
 if(c.y!=0.0){n=mix(n,vec2<f16>(radial*inverseSqrt(dot(radial,radial))),vec2<f16>(f16(c.y)));}
 n*=inverseSqrt(dot(n,n));
 output[i]=vec4<f16>(z.x,f16(dot(vec2<f32>(n),m.xy)),f16(dot(vec2<f32>(n),m.zw)),1);
}

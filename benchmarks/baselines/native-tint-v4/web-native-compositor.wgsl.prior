// Explicit retained C-stage successor arithmetic. No native raster or display claim.
// Signed products and sums use three u32 limbs on the exact 2^-48 grid.
// First successor's half product is exactly representable in f32; final sum rounds to f32.
struct Query { a:vec4<u32>, b:vec4<u32>, c:vec4<u32>, d:vec4<u32> }
struct Output { color0:vec4<u32>, color1:vec4<u32> }
@group(0) @binding(0) var<storage,read> rows:array<Query>;
@group(0) @binding(1) var<storage,read_write> outputs:array<Output>;
fn value(w:u32)->f32{return unpack2x16float(w).x;}
fn bits(x:f32)->u32{
 let raw=bitcast<u32>(x);let sign=(raw>>16u)&0x8000u;
 let ex=(raw>>23u)&255u;let e=i32(ex)-127;
 if(ex==255u){return sign|select(0x7c00u,0x7e00u,(raw&0x7fffffu)!=0u);}
 if(e>15){return sign|0x7c00u;}
 if(e< -25){return sign;}
 let subnormal=e< -14;let shift=select(13u,u32(-e-1),subnormal);
 let n=select(raw&0x7fffffu,(raw&0x7fffffu)|0x800000u,subnormal);
 let q=n>>shift;let rem=n&((1u<<shift)-1u);let halfway=1u<<(shift-1u);
 let rounded=q+select(0u,1u,rem>halfway||(rem==halfway&&(q&1u)==1u));
 return sign|(select(u32(e+15)<<10u,0u,subnormal)+rounded);
}
fn sig(w:u32)->u32{return (w&1023u)+select(0u,1024u,((w>>10u)&31u)!=0u);}
fn expShift(w:u32)->u32{return max(1u,(w>>10u)&31u)-1u;}
fn shifted(m:u32,s:u32)->vec3<u32>{
 var r=vec3<u32>(0u);let k=s/32u;let b=s%32u;
 r[k]=m<<b;
 if(b>0u&&k<2u){r[k+1u]=m>>(32u-b);}
 return r;
}
fn add(a:vec3<u32>,b:vec3<u32>)->vec3<u32>{
 let lo=a.x+b.x;let carry=select(0u,1u,lo<a.x);
 let mid0=a.y+b.y;let mid=mid0+carry;
 let c=select(0u,1u,mid0<a.y||mid<mid0);
 return vec3<u32>(lo,mid,a.z+b.z+c);
}
fn less(a:vec3<u32>,b:vec3<u32>)->bool{
 return a.z<b.z||(a.z==b.z&&(a.y<b.y||(a.y==b.y&&a.x<b.x)));
}
fn sub(a:vec3<u32>,b:vec3<u32>)->vec3<u32>{
 let lo=a.x-b.x;let carry=select(0u,1u,a.x<b.x);
 let mid=a.y-b.y-carry;let c=select(0u,1u,a.y<b.y||(a.y==b.y&&carry==1u));
 return vec3<u32>(lo,mid,a.z-b.z-c);
}
fn right(a:vec3<u32>,s:u32)->u32{
 let k=s/32u;let b=s%32u;var r=a[k]>>b;
 if(b>0u&&k<2u){r|=a[k+1u]<<(32u-b);}
 return r;
}
fn sticky(a:vec3<u32>,s:u32)->bool{
 let k=s/32u;let b=s%32u;
 for(var i=0u;i<k;i++){if(a[i]!=0u){return true;}}
 return b>0u&&(a[k]&((1u<<b)-1u))!=0u;
}
fn nearest(a:vec3<u32>,s:u32)->u32{
 let q=right(a,s);let guard=(right(a,s-1u)&1u)!=0u;
 return q+select(0u,1u,guard&&(sticky(a,s-1u)||(q&1u)!=0u));
}
fn pack48(a:vec3<u32>,sign:u32)->u32{
 if(all(a==vec3<u32>(0u))){return 0u;}
 var leading=firstLeadingBit(a.x);
 if(a.z!=0u){leading=64u+firstLeadingBit(a.z);}
 else if(a.y!=0u){leading=32u+firstLeadingBit(a.y);}
 var e=i32(leading)-48;
 if(e< -14){return sign|nearest(a,24u);}
 if(e>15){return sign|0x7c00u;}
 var m=nearest(a,u32(e+38));
 if(m==2048u){e+=1;m=1024u;}
 if(e>15){return sign|0x7c00u;}
 return sign|(u32(e+15)<<10u)|(m-1024u);
}
fn fused(inv:u32,d:u32,s:u32)->u32{
 let a=shifted(sig(inv)*sig(d),expShift(inv)+expShift(d));
 let b=shifted(sig(s),expShift(s)+24u);
 let sa=(inv^d)&0x8000u;let sb=s&0x8000u;
 if(sa==sb){return pack48(add(a,b),sa);}
 if(less(a,b)){return pack48(sub(b,a),sb);}
 return pack48(sub(a,b),sa);
}
// Inactive opaque tint center: derive the neutral matrix from scheme,
// not a host-supplied arbitrary matrix. Exact dyadic half FMA.
fn tintFused(a:u32,b:u32,c:u32)->u32{
 // Exact-zero RNE FMA preserves negative zero only when both summands are negative zero.
 if(((a&0x7fffu)==0u||(b&0x7fffu)==0u)&&(c&0x7fffu)==0u){
  return ((a^b)&c)&0x8000u;
 }
 return fused(a,b,c);
}
fn inactiveTint(q:Query)->Output{
 let d=q.b;let a=q.a.z;let dark=q.a.y!=0u;
 if((a&0x7fffu)==0u){return Output(d,vec4<u32>(0u));}
 let mr=array<u32,9>(0x3f438716u,0x3e5ba804u,0x3cb1dd2eu,0x3d82a470u,0x3f6a2071u,0x3cb16024u,0x3d828c18u,0x3e5bbf20u,0x3f38beb6u);
 let inv=bits(1.0-value(a));
 var out=d;
 for(var i=0u;i<3u;i++){
  let bias=select(0xbdccccd0u,select(0x3dccccc8u,0x3dccccd0u,i==0u),dark);
  var v=bits(bitcast<f32>(bias));
  v=tintFused(bits(bitcast<f32>(mr[i*3u+1u])),d.y,v);
  v=tintFused(bits(bitcast<f32>(mr[i*3u])),d.x,v);
  v=tintFused(bits(bitcast<f32>(mr[i*3u+2u])),d.z,v);
  let srcBits=bits(value(v)*value(a));
  let src=select(srcBits,(v^a)&0x8000u,(srcBits&0x7fffu)==0u);
  out[i]=tintFused(inv,d[i],src);
 }
 return Output(out,vec4<u32>(0u));
}
// Static qualified face rows, independently selected in the shader.
fn inactiveUniformTint(q:Query)->Output{
 var r=array<u32,12>(0x3898u,0xb417u,0xa698u,0x3966u,0xacddu,0x364fu,0xa69du,0x3966u,0xacdeu,0xb417u,0x38feu,0x3966u);
 if(q.a.y==1u){r=array<u32,12>(0x3889u,0xb477u,0xa732u,0x3029u,0xad4eu,0x35f0u,0xa736u,0x3029u,0xad4fu,0xb476u,0x38fau,0x3029u);}
 if(q.a.w==1u){
  r=array<u32,12>(0x3ad1u,0xb127u,0xa424u,0x347bu,0xaa1fu,0x39eau,0xa42au,0x347bu,0xaa21u,0xb126u,0x3b12u,0x347bu);
  if(q.a.y==1u){r=array<u32,12>(0x3b32u,0xb170u,0xa45fu,0x2e3du,0xaa76u,0x3a3eu,0xa465u,0x2e3du,0xaa78u,0xb16fu,0x3b76u,0x2e3du);}
 }
 var face=vec4<u32>(0x3c00u);
 for(var i=0u;i<3u;i++){
  var v=0u;
  for(var j=0u;j<3u;j++){v=tintFused(r[i*4u+j],q.b[j],v);}
  face[i]=bits(clamp(value(bits(value(v)+value(r[i*4u+3u]))),-0.75,1.0));
 }
 return inactiveTint(Query(q.a,face,q.c,q.d));
}
fn evaluate(q:Query)->Output{
 let mode=q.a.x;
 if(mode==2u){return inactiveTint(q);}
 if(mode==3u){return inactiveUniformTint(q);}
 let s=vec4<u32>(q.a.yzw,q.b.x);let d=vec4<u32>(q.b.yzw,q.c.x);
 let other=vec4<u32>(q.c.yzw,q.d.x);
 var out=d;
 if(mode==0u){
  let inv=value(bits(1.0-value(s.a)));
  for(var i=0u;i<4u;i++){
   var v=fma(value(d[i]),inv,value(s[i]));
   if(i==3u){v=clamp(v,0.0,1.0);}
   out[i]=bits(v);
  }
  return Output(out,vec4<u32>(0u));
 }
 if(q.d.z==0u){return Output(d,other);}
 let mask=value(q.d.y);var src=vec4<u32>(0u);
 for(var i=0u;i<4u;i++){src[i]=bits(mask*value(s[i]));}
 let inv=bits(1.0-value(src.a));
 for(var i=0u;i<4u;i++){out[i]=fused(inv,d[i],src[i]);}
 if((out.a&0x8000u)!=0u){out.a=0u;}else if(out.a>0x3c00u){out.a=0x3c00u;}
 return Output(out,other);
}
@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) gid:vec3<u32>){
 if(gid.x<arrayLength(&rows)){outputs[gid.x]=evaluate(rows[gid.x]);}
}

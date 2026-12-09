// Independent candidate for the observed reference-white consumer, not
// system display shader. Float32 pow accuracy is adapter dependent.
@group(0) @binding(0) var<storage,read> input:array<f32>;
@group(0) @binding(1) var<storage,read_write> output:array<vec4<f32>>;
// Reuse the previously qualified finite integer add/mul/divide arithmetic
// from native/feedback-v1/Reducer.wgsl to preserve separate roundings.
struct Parts { m:u32,e:i32 }
fn parts(w:u32)->Parts {
 let exp=(w>>23u)&255u;let frac=w&0x7fffffu;
 if(exp!=0u){return Parts(frac|0x800000u,i32(exp)-127);}
 let shift=countLeadingZeros(frac)-8u;
 return Parts(frac<<shift,-126-i32(shift));
}
// Correctly rounded finite binary32 division of supplied words. This is a
// mathematical reference, not an assertion of the GPU's division lowering.
fn divide(n:u32,d:u32)->u32{
 let sign=n&0x80000000u;let absn=n&0x7fffffffu;
 if(absn==0u){return sign;}
 let a=parts(absn);let b=parts(d);
 var e=a.e-b.e;var m=a.m;
 if(m<b.m){m*=2u;e-=1;}
 if(e>127){return sign|0x7f800000u;}
 if(e< -150){return sign;}
 if(e== -150){
  // Normalized quotient is in [1,2); exact 1 is the tie to zero.
  return sign|select(0u,1u,m>b.m);
 }
 let count=select(u32(e+149),23u,e>= -126);
 var q=1u;var r=m-b.m;
 for(var i=0u;i<count;i++){r*=2u;q*=2u;if(r>=b.m){r-=b.m;q+=1u;}}
 if(r*2u>b.m||(r*2u==b.m&&(q&1u)==1u)){q+=1u;}
 if(e< -126){return sign|q;}
 return sign|((u32(e+127)<<23u)+(q-0x800000u));
}
// Independent integer binary32 addition/multiplication with guard,
// round and sticky bits; prevents backend algebraic reassociation.
fn jam(x:u32,d:u32)->u32{
 if(d==0u){return x;}
 if(d>=32u){return select(0u,1u,x!=0u);}
 return (x>>d)|select(0u,1u,(x&((1u<<d)-1u))!=0u);
}
fn pack(sign:u32,e0:i32,m0:u32)->u32{
 if(m0==0u){return sign;}
 var e=e0;var m=m0;
 if(e< -126){m=jam(m,u32(-126-e));e=-126;}
 let rem=m&7u;var q=m>>3u;
 if(rem>4u||(rem==4u&&(q&1u)!=0u)){q+=1u;}
 if(q>=0x1000000u){q>>=1u;e+=1;}
 if(e>127){return sign|0x7f800000u;}
 if(q<0x800000u){return sign|q;}
 return sign|(u32(e+127)<<23u)|(q&0x7fffffu);
}
fn add(x0:u32,y0:u32)->u32{
 var x=x0;var y=y0;
 if((x&0x7fffffffu)<(y&0x7fffffffu)){x=y0;y=x0;}
 let sx=x&0x80000000u;let sy=y&0x80000000u;
 if((y&0x7fffffffu)==0u){if((x&0x7fffffffu)==0u){return sx&sy;}return x;}
 let a=parts(x&0x7fffffffu);let b=parts(y&0x7fffffffu);
 var e=a.e;var m=a.m<<3u;let n=jam(b.m<<3u,u32(a.e-b.e));
 if(sx==sy){
  m+=n;if(m>=0x8000000u){m=jam(m,1u);e+=1;}
 }else{
  m-=n;if(m==0u){return 0u;}
  let shift=countLeadingZeros(m)-5u;m<<=shift;e-=i32(shift);
 }
 return pack(sx,e,m);
}
fn mul(x:u32,y:u32)->u32{
 let sign=(x^y)&0x80000000u;
 if((x&0x7fffffffu)==0u||(y&0x7fffffffu)==0u){return sign;}
 let a=parts(x&0x7fffffffu);let b=parts(y&0x7fffffffu);
 let al=a.m&4095u;let ah=a.m>>12u;let bl=b.m&4095u;let bh=b.m>>12u;
 let p0=al*bl;let t=(p0>>12u)+ah*bl+al*bh;let u=(t>>12u)+ah*bh;
 let lo=(p0&4095u)|((t&4095u)<<12u)|((u&255u)<<24u);let hi=u>>8u;
 let top=(hi&32768u)!=0u;let shift=select(20u,21u,top);
 let m=(hi<<(32u-shift))|(lo>>shift)|select(0u,1u,(lo&((1u<<shift)-1u))!=0u);
 return pack(sign,a.e+b.e+select(0,1,top),m);
}

fn fm(a:f32,b:f32)->f32{return bitcast<f32>(mul(bitcast<u32>(a),bitcast<u32>(b)));}
fn fa(a:f32,b:f32)->f32{return bitcast<f32>(add(bitcast<u32>(a),bitcast<u32>(b)));}
fn fd(a:f32,b:f32)->f32{return bitcast<f32>(divide(bitcast<u32>(a),bitcast<u32>(b)));}
@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) id:vec3<u32>){
 let j=id.x;if(j>=arrayLength(&output)){return;}
 let i=j*20u;
 let x=vec3<f32>(fm(input[i],input[i+3u]),fm(input[i+1u],input[i+3u]),fm(input[i+2u],input[i+3u]));
 let m=max(max(max(x.x,x.y),x.z),input[i+19u]);
 var y:f32;
 if(m<=input[i+10u]){y=fm(m,input[i+4u]);}
 else if(m>=input[i+5u]){y=fma(input[i+8u],m,input[i+7u]);}
 else{
  let t=fm(fa(sqrt(fma(input[i+14u],m,input[i+15u])),input[i+16u]),input[i+17u]);
  let u=fa(1.0,-t);
  let z=fm(fm(fa(u,u),t),input[i+12u]);
  y=fma(fm(t,t),input[i+13u],fma(fm(u,u),input[i+11u],z));
 }
 let g=input[i+9u];
 if(g!=1.0){y=fm(fm(fm(y,input[i+18u]),exp(fm(fa(g,-1.0),log(fm(y,input[i+18u]))))),input[i+6u]);}
 let ratio=fd(y,m);
 output[j]=vec4<f32>(fm(x.x,ratio),fm(x.y,ratio),fm(x.z,ratio),0.0);
}

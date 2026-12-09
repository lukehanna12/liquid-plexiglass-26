// Independent candidate for the observed reference-white consumer, not
// system display shader. Finite integer/dyadic candidate; no global equivalence claim.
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

// Unsigned 64-bit two-limb and 96-bit three-limb arithmetic. Used only for
// resolved finite reference-white arithmetic, never for spatial sampling.
fn wshl(a:vec2<u32>,n:u32)->vec2<u32>{
 if(n==0u){return a;}if(n>=64u){return vec2<u32>(0u);}
 if(n>=32u){return vec2<u32>(0u,a.x<<(n-32u));}
 return vec2<u32>(a.x<<n,(a.y<<n)|(a.x>>(32u-n)));
}
fn wshr(a:vec2<u32>,n:u32)->vec2<u32>{
 if(n==0u){return a;}if(n>=64u){return vec2<u32>(0u);}
 if(n>=32u){return vec2<u32>(a.y>>(n-32u),0u);}
 return vec2<u32>((a.x>>n)|(a.y<<(32u-n)),a.y>>n);
}
fn wjam(a:vec2<u32>,n:u32)->vec2<u32>{
 let r=wshr(a,n);let lost=any(wshl(r,n)!=a);
 return vec2<u32>(r.x|select(0u,1u,lost),r.y);
}
fn wadd(a:vec2<u32>,b:vec2<u32>)->vec2<u32>{
 let lo=a.x+b.x;return vec2<u32>(lo,a.y+b.y+select(0u,1u,lo<a.x));
}
fn wsub(a:vec2<u32>,b:vec2<u32>)->vec2<u32>{
 return vec2<u32>(a.x-b.x,a.y-b.y-select(0u,1u,a.x<b.x));
}
fn wless(a:vec2<u32>,b:vec2<u32>)->bool{return a.y<b.y||(a.y==b.y&&a.x<b.x);}
fn wbit(a:vec2<u32>,n:i32)->u32{
 if(n<0||n>=64){return 0u;}if(n<32){return (a.x>>u32(n))&1u;}
 return (a.y>>u32(n-32))&1u;
}
fn product48(a:vec2<u32>,b:vec2<u32>)->vec3<u32>{
 let x=array<u32,3>(a.x&65535u,a.x>>16u,a.y&65535u);
 let y=array<u32,3>(b.x&65535u,b.x>>16u,b.y&65535u);
 var v:array<u32,6>;
 for(var i=0u;i<3u;i++){
  var carry=0u;
  for(var j=0u;j<3u;j++){let q=v[i+j]+x[i]*y[j]+carry;v[i+j]=q&65535u;carry=q>>16u;}
  v[i+3u]=carry;
 }
 return vec3<u32>(v[0]|(v[1]<<16u),v[2]|(v[3]<<16u),v[4]|(v[5]<<16u));
}
fn pshr(p:vec3<u32>,n:u32)->vec2<u32>{
 // This consumer uses shifts 47 and 48 only.
 let s=n-32u;return vec2<u32>((p.y>>s)|(p.z<<(32u-s)),p.z>>s);
}
fn pack55(sign:u32,e0:i32,m0:vec2<u32>)->u32{
 if(all(m0==vec2<u32>(0u))){return sign;}
 var m=m0;var e=e0;
 let lead=select(i32(firstLeadingBit(m.x)),32+i32(firstLeadingBit(m.y)),m.y!=0u);
 if(lead>55){m=wjam(m,u32(lead-55));e+=lead-55;}
 else if(lead<55){m=wshl(m,u32(55-lead));e-=55-lead;}
 if(e< -126){m=wjam(m,u32(-126-e));e=-126;}
 var q=m.y;
 if(m.x>0x80000000u||(m.x==0x80000000u&&(q&1u)!=0u)){q+=1u;}
 if(q>=0x1000000u){q>>=1u;e+=1;}
 if(e>127){return sign|0x7f800000u;}
 if(q<0x800000u){return sign|q;}
 return sign|(u32(e+127)<<23u)|(q&0x7fffffu);
}
fn exactFma(a:u32,b:u32,c:u32)->u32{
 if((a&0x7fffffffu)==0u||(b&0x7fffffffu)==0u){
  if((c&0x7fffffffu)==0u){return (a^b)&c&0x80000000u;}return c;
 }
 if((c&0x7fffffffu)==0u){return mul(a,b);}
 let aa=parts(a&0x7fffffffu);let bb=parts(b&0x7fffffffu);let cc=parts(c&0x7fffffffu);
 let p=product48(vec2<u32>(aa.m,0u),vec2<u32>(bb.m,0u));
 let top=(p.y&32768u)!=0u;var ep=aa.e+bb.e+select(0,1,top);var ec=cc.e;
 var x=wshl(p.xy,select(9u,8u,top));var z=vec2<u32>(0u,cc.m);
 let sp=(a^b)&0x80000000u;let sc=c&0x80000000u;
 if(ep<ec){x=wjam(x,u32(ec-ep));ep=ec;}else{z=wjam(z,u32(ep-ec));ec=ep;}
 if(sp==sc){return pack55(sp,ep,wadd(x,z));}
 if(all(x==z)){return 0u;}
 if(wless(x,z)){return pack55(sc,ep,wsub(z,x));}
 return pack55(sp,ep,wsub(x,z));
}
fn ff(a:f32,b:f32,c:f32)->f32{return bitcast<f32>(exactFma(bitcast<u32>(a),bitcast<u32>(b),bitcast<u32>(c)));}
struct Normal {m:vec2<u32>,e:i32}
struct Root {n:Normal,remainder:bool}
fn norm47(a:u32)->Normal{
 let v=parts(a);return Normal(wshl(vec2<u32>(v.m,0u),24u),v.e);
}
fn root47(a:Normal)->Root{
 let parity=u32(a.e&1);let shift=47+i32(parity);
 var r=vec2<u32>(0u);var q=vec2<u32>(0u);
 // Restoring integer square root of the exact shifted mantissa.
 for(var i=47;i>=0;i--){
  let pair=(wbit(a.m,2*i+1-shift)<<1u)|wbit(a.m,2*i-shift);
  r=wadd(wshl(r,2u),vec2<u32>(pair,0u));let trial=wadd(wshl(q,2u),vec2<u32>(1u,0u));
  q=wshl(q,1u);
  if(!wless(r,trial)){r=wsub(r,trial);q.x|=1u;}
 }
 return Root(Normal(q,(a.e-i32(parity))/2),any(r!=vec2<u32>(0u)));
}
fn multiply47(a:Normal,b:Normal)->Normal{
 let p=product48(a.m,b.m);let top=(p.z&0x80000000u)!=0u;
 return Normal(pshr(p,select(47u,48u,top)),a.e+b.e+select(0,1,top));
}
fn pack47(a:Normal)->f32{return bitcast<f32>(pack55(0u,a.e,wshl(a.m,8u)));}
fn exactSqrt(x:f32)->f32{
 if(x==0.0){return x;}
 let a=root47(norm47(bitcast<u32>(x)));var n=a.n;if(a.remainder){n.m.x|=1u;}
 return pack47(n);
}
// Positive normal base; the admitted GPU exponent is in [0.5,1].
// Use its exact dyadic exponent and a 48-bit normalized root/product
// reduction. No sampled values or hardware logarithm/power approximation.
fn fractionalPower(x:f32,g:f32)->f32{
 if(g==1.0||x==1.0){return x;}
 let exponent=parts(bitcast<u32>(g)).m;
 var base=norm47(bitcast<u32>(x));var acc=Normal(vec2<u32>(0u,32768u),0);
 for(var i=23;i>=0;i--){base=root47(base).n;if(((exponent>>u32(i))&1u)!=0u){acc=multiply47(acc,base);}}
 return pack47(acc);
}

@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) id:vec3<u32>){
 let j=id.x;if(j>=arrayLength(&output)){return;}
 let i=j*20u;
 let x=vec3<f32>(fm(input[i],input[i+3u]),fm(input[i+1u],input[i+3u]),fm(input[i+2u],input[i+3u]));
 let m=max(max(max(x.x,x.y),x.z),input[i+19u]);
 var y:f32;
 if(m<=input[i+10u]){y=fm(m,input[i+4u]);}
 else if(m>=input[i+5u]){y=ff(input[i+8u],m,input[i+7u]);}
 else{
  let t=fm(fa(exactSqrt(ff(input[i+14u],m,input[i+15u])),input[i+16u]),input[i+17u]);
  let u=fa(1.0,-t);
  let z=fm(fm(fa(u,u),t),input[i+12u]);
  y=ff(fm(t,t),input[i+13u],ff(fm(u,u),input[i+11u],z));
 }
 let g=input[i+9u];
 if(g!=1.0){y=fm(fractionalPower(fm(y,input[i+18u]),g),input[i+6u]);}
 let ratio=fd(y,m);
 output[j]=vec4<f32>(fm(x.x,ratio),fm(x.y,ratio),fm(x.z,ratio),0.0);
}

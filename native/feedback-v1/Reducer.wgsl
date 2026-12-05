// Explicit finite resolved tile reduction witness. No footprint or scheduler.
// Input raw words, count and scale; output native Float32 callback word.
struct Query { start:u32,count:u32,scale:u32,pad:u32 }
@group(0) @binding(0) var<storage,read> tiles:array<vec2<u32>>;
@group(0) @binding(1) var<storage,read> queries:array<Query>;
@group(0) @binding(2) var<storage,read_write> result:array<u32>;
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
fn add2(a:vec2<u32>,b:vec2<u32>)->vec2<u32>{return vec2<u32>(add(a.x,b.x),add(a.y,b.y));}
@compute @workgroup_size(64)
fn reduceTiles(@builtin(global_invocation_id) gid:vec3<u32>){
 let i=gid.x;if(i>=arrayLength(&queries)){return;}
 let q=queries[i];var s:array<vec2<u32>,8>;
 for(var j=0u;j<q.count/8u*8u;j++){s[j%8u]=add2(s[j%8u],tiles[q.start+j]);}
 let sum=add2(add2(add2(s[0],s[5]),add2(s[1],s[4])),add2(add2(s[3],s[7]),add2(s[2],s[6])));
 if((sum.y&0x80000000u)!=0u||sum.y==0u){result[i]=0xbf800000u;return;}
 result[i]=divide(mul(q.scale,sum.x),sum.y);
}

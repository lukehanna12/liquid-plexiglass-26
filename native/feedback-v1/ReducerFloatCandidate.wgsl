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
@compute @workgroup_size(64)
fn reduceTiles(@builtin(global_invocation_id) gid:vec3<u32>){
 let i=gid.x;if(i>=arrayLength(&queries)){return;}
 let q=queries[i];var s:array<vec2<f32>,8>;
 for(var j=0u;j<q.count/8u*8u;j++){s[j%8u]+=bitcast<vec2<f32>>(tiles[q.start+j]);}
 let sum=((s[0]+s[5])+(s[1]+s[4]))+((s[3]+s[7])+(s[2]+s[6]));
 if(sum.y<=0.0){result[i]=0xbf800000u;return;}
 let n=bitcast<f32>(q.scale)*sum.x;
 result[i]=divide(bitcast<u32>(n),bitcast<u32>(sum.y));
}

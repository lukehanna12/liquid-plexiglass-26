// Owned finite portable arithmetic constraints; no native instruction identity.
@group(0) @binding(0) var<storage,read> inp:array<u32>;
@group(0) @binding(1) var<storage,read_write> out:array<u32>;
@compute @workgroup_size(64)
fn probe(@builtin(global_invocation_id) gid:vec3<u32>){
 let i=gid.x;if(i>=arrayLength(&inp)/5u){return;}
 let a=bitcast<f32>(inp[i*5u]);let b=bitcast<f32>(inp[i*5u+1u]);let c=bitcast<f32>(inp[i*5u+2u]);let v=bitcast<f32>(inp[i*5u+4u]);let o=i*16u;
 out[o]=bitcast<u32>(a+b);out[o+1u]=bitcast<u32>(a-b);out[o+2u]=bitcast<u32>(a*b);
 out[o+3u]=bitcast<u32>(fma(a,b,c));out[o+4u]=bitcast<u32>(a*b+c);
 out[o+5u]=bitcast<u32>(min(a,b));out[o+6u]=bitcast<u32>(max(a,b));out[o+7u]=bitcast<u32>(abs(a));
 out[o+8u]=select(0u,1u,a<b)|select(0u,2u,a==b)|select(0u,4u,a>b)|select(0u,8u,a!=b);
 out[o+9u]=pack2x16float(vec2<f32>(a,0.0))&65535u;
 out[o+10u]=bitcast<u32>(floor(a));out[o+11u]=bitcast<u32>(ceil(a));out[o+12u]=bitcast<u32>(trunc(a));out[o+13u]=bitcast<u32>(round(a));
 out[o+14u]=bitcast<u32>(i32(v));out[o+15u]=bitcast<u32>(fract(v));
}

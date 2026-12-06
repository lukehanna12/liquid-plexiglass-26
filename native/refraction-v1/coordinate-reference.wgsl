// Diagnostic binary16 boundaries, using explicit packing (no shader-f16 feature).
// Candidate only; not native G14G lowering. Rows: 18 f32 inputs, 7 u32 half words.
@group(0) @binding(0) var<storage,read> input:array<f32>;
@group(0) @binding(1) var<storage,read_write> output:array<u32>;
fn bits(x:f32)->u32 {return pack2x16float(vec2<f32>(x,0.0)) & 65535u;}
fn h(x:f32)->f32 {return unpack2x16float(bits(x)).x;}
fn sat(x:f32)->f32 {return clamp(x,0.0,1.0);}
fn env(d:f32,a:f32,inv:f32)->f32 {
 let t=sat(h(-h(d)*h(inv)));
 let r=sat(h(sqrt(h(h(2.0-t)*t))));
 return h(h(a)-h(r*h(a)));
}
fn coords(d:f32,uv:vec2<f32>,n:vec2<f32>,a:f32,inv:f32)->vec3<f32>{
 let s=env(d,a,inv);
 return vec3<f32>(s,h(h(uv.x)+h(s*n.x)),h(h(uv.y)+h(s*n.y)));
}
@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) id:vec3<u32>){
 let i=id.x*18u;
 if(i+17u>=arrayLength(&input)){return;}
 let d=input[i]; let uv=vec2<f32>(input[i+1u],input[i+2u]);
 let nx=input[i+3u]; let ny=input[i+4u];
 let n=vec2<f32>(h(input[i+5u]*nx+input[i+6u]*ny),h(input[i+7u]*nx+input[i+8u]*ny));
 let a=coords(d,uv,n,input[i+9u],input[i+10u]);
 let b=coords(d,uv,n,input[i+11u],input[i+12u]);
 var w=0.0;
 if(input[i+16u]>0.0&&input[i+15u]>0.0){
  let start=input[i+13u]; let den=input[i+14u]-start;
  w=h(input[i+15u]*h(sat(fma(h(d),1.0/den,-start/den))));
 }
 let o=id.x*7u;
 output[o]=bits(a.x);output[o+1u]=bits(a.y);output[o+2u]=bits(a.z);
 output[o+3u]=bits(b.x);output[o+4u]=bits(b.y);output[o+5u]=bits(b.z);output[o+6u]=bits(w);
}

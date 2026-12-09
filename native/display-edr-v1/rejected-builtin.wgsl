// Independent candidate for the observed reference-white consumer, not
// system display shader. Float32 pow accuracy is adapter dependent.
@group(0) @binding(0) var<storage,read> input:array<f32>;
@group(0) @binding(1) var<storage,read_write> output:array<vec4<f32>>;
@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) id:vec3<u32>){
 let j=id.x;if(j>=arrayLength(&output)){return;}
 let i=j*20u;
 let x=vec3<f32>(input[i],input[i+1u],input[i+2u])*input[i+3u];
 let m=max(max(max(x.x,x.y),x.z),input[i+19u]);
 var y:f32;
 if(m<=input[i+10u]){y=m*input[i+4u];}
 else if(m>=input[i+5u]){y=fma(input[i+8u],m,input[i+7u]);}
 else{
  let t=(sqrt(fma(input[i+14u],m,input[i+15u]))+input[i+16u])*input[i+17u];
  let u=1.0-t;
  let z=((u+u)*t)*input[i+12u];
  y=fma(t*t,input[i+13u],fma(u*u,input[i+11u],z));
 }
 let g=input[i+9u];
 if(g!=1.0){y=pow(y*input[i+18u],g)*input[i+6u];}
 output[j]=vec4<f32>(x*(y/m),0.0);
}

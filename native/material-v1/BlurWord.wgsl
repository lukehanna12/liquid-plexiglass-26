// Explicit binary32 input lanes; no emulation of the upstream Double affine.
struct Input { radius: u32, scaleProduct: u32 }
@group(0) @binding(0) var<storage,read> inputs: array<Input>;
@group(0) @binding(1) var<storage,read_write> outputs: array<vec2<u32>>;
@compute @workgroup_size(64)
fn materialWord(@builtin(global_invocation_id) gid:vec3<u32>){
 let i=gid.x;
 if(i>=arrayLength(&inputs)){return;}
 let r=bitcast<f32>(inputs[i].radius);
 let s=bitcast<f32>(inputs[i].scaleProduct);
 let factor=s*1.6f;
 outputs[i]=vec2<u32>(bitcast<u32>(factor),bitcast<u32>(r*factor));
}

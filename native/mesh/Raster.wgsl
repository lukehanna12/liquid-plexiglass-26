// Owned independent WGSL final-sample diagnostic, not QuartzCore AIR.
struct VIn {
 @location(0) p: vec4f,
 @location(1) sdf: vec2f,
 @location(2) uv: vec2f,
}
struct VOut {
 @builtin(position) p: vec4f,
 @location(0) sdf: vec2f,
 @location(1) uv: vec2f,
}
@group(0) @binding(0) var<uniform> mvp: mat4x4f;
@vertex fn vs(v: VIn) -> VOut {
 return VOut(mvp*v.p, v.sdf, v.uv);
}
struct Out {
 @location(0) value: vec4f,
 @location(1) derivative: vec4f,
}
@fragment fn fs(v: VOut) -> Out {
 return Out(vec4f(v.sdf,v.uv), vec4f(dpdx(v.sdf),dpdy(v.sdf)));
}
@fragment fn count() -> @location(0) f32 {return 1.0;}

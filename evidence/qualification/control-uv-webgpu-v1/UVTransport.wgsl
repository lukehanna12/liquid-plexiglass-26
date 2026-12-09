struct Out {
 @builtin(position) position:vec4<f32>,
 @location(0) uv0:vec2<f32>,
 @location(1) uv1:vec2<f32>,
}
struct Transform { m:mat4x4<f32>, uv0:vec4<f32>,uv1:vec4<f32> }
@group(0) @binding(0) var<uniform> t:Transform;
@vertex fn vert(@location(0) p:vec4<f32>,@location(1) u:vec2<f32>,@location(2) v:vec2<f32>)->Out {
 return Out(t.m*p,u*t.uv0.xy+t.uv0.zw,v*t.uv1.xy+t.uv1.zw);
}
@fragment fn uv(p:Out)->@location(0) vec4<f32>{return vec4<f32>(p.uv0,p.uv1);}
@fragment fn deriv(p:Out)->@location(0) vec4<f32>{return vec4<f32>(dpdx(p.uv0),dpdy(p.uv0));}

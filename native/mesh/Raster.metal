#include <metal_stdlib>
using namespace metal;
struct In { float4 p [[attribute(0)]]; float2 sdf [[attribute(1)]]; float2 uv [[attribute(2)]]; };
struct V { float4 p [[position]]; float2 sdf; float2 uv; };
vertex V owned_vertex(In a [[stage_in]],constant float4x4 &mvp [[buffer(2)]]) {
 return {mvp*a.p,a.sdf,a.uv};
}
struct Out { float4 values [[color(0)]]; float4 derivatives [[color(1)]]; half count [[color(2)]]; float4 nonlinear [[color(3)]]; };
fragment Out owned_varyings(V a [[stage_in]]) {
 half h=half(a.sdf.x*a.sdf.y);
 return {float4(a.sdf,a.uv),float4(dfdx(a.sdf),dfdy(a.sdf)),half(1),float4(float(h),float(dfdx(h)),float(dfdy(h)),float(fwidth(h)))};
}
fragment half coverage_only() { return half(1); }

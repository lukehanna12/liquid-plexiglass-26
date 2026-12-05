#include <metal_stdlib>
using namespace metal;
kernel void half_unary(device const uint *in [[buffer(0)]], device uint *out [[buffer(1)]], uint i [[thread_position_in_grid]]) {
    half h=as_type<half>(ushort(in[i]));
    device uint *o=out+i*8;
    #define H(n,x) o[n]=uint(as_type<ushort>(half(x)))
    H(0,h); H(1,sqrt(h)); H(2,rsqrt(h)); H(3,log2(h)); H(4,half(1)/h); H(5,abs(h)); H(6,-h);
    o[7]=as_type<uint>(float(h));
}
kernel void vector_ops(device const uint *in [[buffer(0)]], device uint *out [[buffer(1)]], uint i [[thread_position_in_grid]]) {
    device const uint *p=in+i*8; device uint *o=out+i*32;
    float a=as_type<float>(p[0]), b=as_type<float>(p[1]), c=as_type<float>(p[2]);
    float t=as_type<float>(p[3]), v=as_type<float>(p[4]);
    half h=as_type<half>(ushort(p[5])), j=as_type<half>(ushort(p[6])), k=as_type<half>(ushort(p[7])), q=half(v), ht=half(t);
    #define F(n,x) o[n]=as_type<uint>(float(x))
    F(0,dot(float2(a,b),float2(b,c))); F(1,dot(float3(a,b,c),float3(b,c,v)));
    H(2,dot(half2(h,j),half2(j,k))); H(3,dot(half3(h,j,k),half3(half(a),half(b),half(c))));
    F(4,mix(a,b,t));
    float4 f=mix(float4(a,b,c,v),float4(b,c,v,a),float4(t));
    F(5,f.x); F(6,f.y); F(7,f.z); F(8,f.w);
    H(9,mix(h,j,ht));
    half4 m=mix(half4(h,j,k,q),half4(j,k,q,h),half4(ht));
    H(10,m.x); H(11,m.y); H(12,m.z); H(13,m.w);
    half3 hc=clamp(half3(h,j,k),half3(-1),half3(1));
    H(14,hc.x); H(15,hc.y); H(16,hc.z);
    float3 fc=clamp(float3(a,b,c),float3(-1),float3(1));
    F(17,fc.x); F(18,fc.y); F(19,fc.z);
    o[20]=uint(bool(a)); o[21]=as_type<uint>(int(v)); F(22,float(int(v))); o[23]=uint(abs(int(v)));
    half2 n=half2(float2(a,b)); H(24,n.x); H(25,n.y);
    float3 w=float3(half3(h,j,k)); F(26,w.x); F(27,w.y); F(28,w.z);
    half3 z=abs(half3(h,j,k)); H(29,z.x); H(30,z.y); H(31,z.z);
}

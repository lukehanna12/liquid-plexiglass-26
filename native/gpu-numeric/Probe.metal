#include <metal_stdlib>
using namespace metal;
kernel void primitives(device const uint *in [[buffer(0)]], device uint *out [[buffer(1)]], uint i [[thread_position_in_grid]]) {
    device const uint *p=in+i*8; device uint *o=out+i*40;
    float a=as_type<float>(p[0]), b=as_type<float>(p[1]), c=as_type<float>(p[2]);
    float u=as_type<float>(p[3]), v=as_type<float>(p[4]);
    half h=as_type<half>(ushort(p[5])), j=as_type<half>(ushort(p[6])), k=as_type<half>(ushort(p[7]));
    #define F(n,x) o[n]=as_type<uint>(float(x))
    #define H(n,x) o[n]=uint(as_type<ushort>(half(x)))
    F(0,a); F(1,a+b); F(2,a-b); F(3,a*b); F(4,a/b); F(5,fma(a,b,c)); F(6,a*b+c);
    F(7,min(a,b)); F(8,max(a,b)); F(9,abs(a)); F(10,saturate(a));
    o[11]=uint(a<b)|uint(a==b)<<1|uint(a>b)<<2|uint(a!=b)<<3;
    H(12,half(a)); F(13,floor(a)); F(14,ceil(a)); F(15,trunc(a)); F(16,rint(a)); F(17,round(a));
    F(18,sqrt(u)); F(19,rsqrt(u)); F(20,exp2(v)); F(21,log2(u)); F(22,sin(v)); F(23,cos(v)); F(24,powr(u,v));
    F(25,float(h)); H(26,h+j); H(27,h-j); H(28,h*j); H(29,h/j); H(30,fma(h,j,k)); H(31,h*j+k);
    H(32,min(h,j)); H(33,max(h,j)); o[34]=uint(h<j)|uint(h==j)<<1|uint(h>j)<<2|uint(h!=j)<<3;
    H(35,-h); F(36,-a); o[37]=as_type<uint>(int(v)); F(38,v-floor(v)); F(39,abs(v));
}
kernel void narrow(device const uint *in [[buffer(0)]],device uint *out [[buffer(1)]],uint i [[thread_position_in_grid]]) {
    half h=half(as_type<float>(in[i])); out[i*2]=uint(as_type<ushort>(h)); out[i*2+1]=as_type<uint>(float(h));
}

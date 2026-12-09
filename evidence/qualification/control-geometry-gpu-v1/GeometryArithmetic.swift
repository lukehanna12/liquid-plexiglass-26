import Foundation
import Metal
let d=MTLCreateSystemDefaultDevice()!,q=d.makeCommandQueue()!
precondition(d.name=="Apple M2")
let source="""
#include <metal_stdlib>
using namespace metal;
half3 corner(float2 p,float2 ext,float r,float2 b) {
 r=abs(r);
 float k=r*1.5286649465560913f;
 float adj=mix(k,r,max(b.x,b.y));
 float2 h=p-ext+adj;
 float2 n=abs(max(float2(0),(p-ext+k)/k));
 float rad=fast::sqrt(dot(n,n));
 float big=max(n.x,n.y),u=big==0?0:saturate(min(n.x,n.y)/big);
 float poly=((((3.1560099124908447f-.9260540008544922f*u)*u-3.6412200927734375f)*u+1.268030047416687f)*u+.2685309946537018f);
 float round=rad+1.0f-1.0f/(1.0f-u*u*saturate(rad)*poly);
 float2 v=max(float2(0),n*1.5286649465560913f-.5286650061607361f);
 float smooth=fast::sqrt(dot(v,v))*.6541655659675598f+.3458344340324402f;
 float s=n.y>n.x?1.0f:-1.0f;
 half distance=half(min(max(half(h.x),half(h.y)),half(0)))+half(k*float(half(mix(mix(round,smooth,b.x),mix(round,smooth,b.y),saturate(s*u+(.5f-s)))-1)));
 float2 z=max(float2(0),h);
 half2 norm=half2(z*fast::rsqrt(dot(z,z)));
 norm=norm.x+norm.y>0?norm:(h.x>h.y?half2(1,0):half2(0,1));
 return half3(distance,norm);
}
float factor(float r,float h){return r<0?saturate((-1.5286649465560913f-h/r)*-1.891557216644287f):1.0f;}
kernel void geom(device const float4* inp [[buffer(0)]],device half4* out [[buffer(1)]],uint i [[thread_position_in_grid]]) {
 float4 a=inp[4*i],b=inp[4*i+1],m=inp[4*i+2],c=inp[4*i+3];
 float2 p=a.xy,ext=a.zw;int op=int(c.x);half3 z;
 if(op==20) {
 half2 e=half2(abs(p)-ext);
 z=half3(max(e.x,e.y),e.x>e.y?half2(p.x>=0?1:-1,0):half2(0,p.y>=0?1:-1));
 }else if(op==21){z=corner(abs(p),ext,b.z,b.xy);z.yz*=half2(p.x>=0?1:-1,p.y>=0?1:-1);}
 else{
 float4 f=float4(factor((b.x+b.y)*.5f,ext.x),factor((b.x+b.w)*.5f,ext.y),factor((b.w+b.z)*.5f,ext.x),factor((b.y+b.z)*.5f,ext.y));
 z=corner(p,ext,b.y,f.xw);
 half3 v=corner(p*float2(-1,1),ext,b.x,f.xy);v.y=-v.y;if(v.x>z.x)z=v;
 v=corner(p*float2(1,-1),ext,b.z,f.zw);v.z=-v.z;if(v.x>z.x)z=v;
 v=corner(-p,ext,b.w,f.zy);v.yz=-v.yz;if(v.x>z.x)z=v;
 }
 float2 radial=float2(p.x,p.y*ext.x/ext.y);
 half2 n=z.yz;
 if(c.y!=0) n=mix(n,half2(radial*fast::rsqrt(dot(radial,radial))),half(c.y));
 n*=rsqrt(dot(n,n));
 out[i]=half4(z.x,half(dot(float2(n),m.xy)),half(dot(float2(n),m.zw)),1);
}
"""
let options=MTLCompileOptions();options.mathMode = .fast
let lib=try d.makeLibrary(source:source,options:options),pipe=try d.makeComputePipelineState(function:lib.makeFunction(name:"geom")!)
let raw=try Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1]))
precondition(raw.count%64==0)
let n=raw.count/64,ib=raw.withUnsafeBytes{d.makeBuffer(bytes:$0.baseAddress!,length:$0.count,options:.storageModeShared)!},ob=d.makeBuffer(length:n*8,options:.storageModeShared)!
let cb=q.makeCommandBuffer()!,e=cb.makeComputeCommandEncoder()!
e.setComputePipelineState(pipe);e.setBuffer(ib,offset:0,index:0);e.setBuffer(ob,offset:0,index:1);e.dispatchThreads(MTLSize(width:n,height:1,depth:1),threadsPerThreadgroup:MTLSize(width:64,height:1,depth:1));e.endEncoding();cb.commit();cb.waitUntilCompleted();precondition(cb.status == .completed)
try Data(bytes:ob.contents(),count:n*8).write(to:URL(fileURLWithPath:CommandLine.arguments[2]))

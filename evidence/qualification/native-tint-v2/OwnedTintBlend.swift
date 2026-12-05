import Foundation
import Metal
let args=CommandLine.arguments
guard let device=MTLCreateSystemDefaultDevice(),device.name=="Apple M2",let queue=device.makeCommandQueue() else {fatalError("Target GPU required")}
let source="""
#include <metal_stdlib>
using namespace metal;
struct Input {float4 d;float4 m[5];};
vertex float4 vtx(uint i [[vertex_id]]) {
 const float2 p[3]={float2(-1,-1),float2(3,-1),float2(-1,3)};
 return float4(p[i],0,1);
}
fragment half4 halfFrag(float4 p [[position]],constant Input *inputs [[buffer(0)]],constant uint &mode [[buffer(1)]]) {
 Input q=inputs[uint(p.x)];
 half4 d=half4(q.d),m0=half4(q.m[0]),m1=half4(q.m[1]),m2=half4(q.m[2]),m3=half4(q.m[3]),m4=half4(q.m[4]);
 half4 v;
 if(mode==0){v=d.r*m0+d.g*m1+d.b*m2+d.a*m3+m4;}
 else if(mode==1){v=fma(d.a,m3,fma(d.b,m2,fma(d.g,m1,d.r*m0)))+m4;}
 else if(mode==2){v=fma(d.a,m3,fma(d.b,m2,fma(d.g,m1,fma(d.r,m0,m4))));}
 else {v=half4(float(d.r)*float4(m0)+float(d.g)*float4(m1)+float(d.b)*float4(m2)+float(d.a)*float4(m3)+float4(m4));}
 half a=saturate(v.a);
 return half4(v.rgb*a,a);
}
fragment float4 floatFrag(float4 p [[position]],constant Input *inputs [[buffer(0)]]) {
 Input q=inputs[uint(p.x)];
 float4 d=q.d,v=d.r*q.m[0]+d.g*q.m[1]+d.b*q.m[2]+d.a*q.m[3]+q.m[4];
 float a=saturate(v.a);return float4(v.rgb*a,a);
}
"""
let data=try Data(contentsOf:URL(fileURLWithPath:args[1]))
precondition(data.count>0 && data.count%96==0)
let n=data.count/96
let input=data.withUnsafeBytes{device.makeBuffer(bytes:$0.baseAddress!,length:data.count,options:.storageModeShared)!}
let pixels=try Data(contentsOf:URL(fileURLWithPath:args[2]))
precondition(pixels.count==4*n)
for math in ["safe","fast"] {
 let options=MTLCompileOptions();options.mathMode = math=="safe" ? .safe:.fast
 let lib=try device.makeLibrary(source:source,options:options)
 for f in ["halfFrag","floatFrag"] {for mode in 0..<(f=="halfFrag" ? 4:1) {for targetName in ["bgra","rgba16"] {for blend in [false,true] {
  let format:MTLPixelFormat=targetName=="bgra" ? .bgra8Unorm:.rgba16Float
  if targetName=="rgba16" && blend {continue}
  let desc=MTLRenderPipelineDescriptor();desc.vertexFunction=lib.makeFunction(name:"vtx");desc.fragmentFunction=lib.makeFunction(name:f)
  let a=desc.colorAttachments[0]!;a.pixelFormat=format;a.isBlendingEnabled=blend;a.sourceRGBBlendFactor = .one;a.destinationRGBBlendFactor = .oneMinusSourceAlpha;a.sourceAlphaBlendFactor = .one;a.destinationAlphaBlendFactor = .oneMinusSourceAlpha
  let pipe=try device.makeRenderPipelineState(descriptor:desc)
  let td=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:format,width:n,height:1,mipmapped:false);td.storageMode = .shared;td.usage=[.renderTarget]
  let tex=device.makeTexture(descriptor:td)!
  if blend {pixels.withUnsafeBytes{tex.replace(region:MTLRegionMake2D(0,0,n,1),mipmapLevel:0,withBytes:$0.baseAddress!,bytesPerRow:4*n)}}
  let pass=MTLRenderPassDescriptor();pass.colorAttachments[0].texture=tex;pass.colorAttachments[0].loadAction=blend ? .load:.dontCare;pass.colorAttachments[0].storeAction = .store
  let cb=queue.makeCommandBuffer()!,e=cb.makeRenderCommandEncoder(descriptor:pass)!;e.setRenderPipelineState(pipe);e.setFragmentBuffer(input,offset:0,index:0);var m=UInt32(mode);e.setFragmentBytes(&m,length:4,index:1);e.drawPrimitives(type:.triangle,vertexStart:0,vertexCount:3);e.endEncoding();cb.commit();cb.waitUntilCompleted();precondition(cb.status == .completed)
  let stride=targetName=="bgra" ? 4:8;var out=Data(count:n*stride);out.withUnsafeMutableBytes{tex.getBytes($0.baseAddress!,bytesPerRow:n*stride,from:MTLRegionMake2D(0,0,n,1),mipmapLevel:0)}
  try out.write(to:URL(fileURLWithPath:args[3]+"/"+[math,f,String(mode),targetName,blend ? "blend":"raw"].joined(separator:"-")+".bin"))
 }}}}
}

import Foundation
import Metal
import simd
// Replay only actual, already retained, owned RGBA16Float mip words in
// separately allocated textures. Explicit UV/LOD controls are not claimed to
// be the original vertex interpolation or actual shader sample locations.
struct Case:Decodable{let name:String;let width:Int;let height:Int;let levels:[String];let points:[[Float]]}
let d=MTLCreateSystemDefaultDevice()!,q=d.makeCommandQueue()!
precondition(d.name=="Apple M2")
let lib=try d.makeLibrary(source:"""
#include <metal_stdlib>
using namespace metal;
kernel void sampleWords(texture2d<half,access::sample> t [[texture(0)]], device const float4* p [[buffer(0)]], device half4* result [[buffer(1)]], uint i [[thread_position_in_grid]]){
 constexpr sampler s(coord::normalized,address::clamp_to_edge,filter::linear,mip_filter::linear);
 result[i]=t.sample(s,p[i].xy,level(p[i].z));
}
""",options:nil)
let pipeline=try d.makeComputePipelineState(function:lib.makeFunction(name:"sampleWords")!)
let args=CommandLine.arguments
let cases=try JSONDecoder().decode([Case].self,from:Data(contentsOf:URL(fileURLWithPath:args[1])))
let root=URL(fileURLWithPath:args[2],isDirectory:true)
let dest=URL(fileURLWithPath:args[3],isDirectory:true)
for c in cases{
 let td=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba16Float,width:c.width,height:c.height,mipmapped:true)
 td.mipmapLevelCount=c.levels.count;td.storageMode = .shared;td.usage=[.shaderRead]
 let t=d.makeTexture(descriptor:td)!
 for (i,path) in c.levels.enumerated(){
  let w=max(1,c.width>>i),h=max(1,c.height>>i),data=try Data(contentsOf:root.appendingPathComponent(path))
  precondition(data.count==w*h*8)
  data.withUnsafeBytes{t.replace(region:MTLRegionMake2D(0,0,w,h),mipmapLevel:i,withBytes:$0.baseAddress!,bytesPerRow:w*8)}
  var check=Data(count:data.count);check.withUnsafeMutableBytes{t.getBytes($0.baseAddress!,bytesPerRow:w*8,from:MTLRegionMake2D(0,0,w,h),mipmapLevel:i)}
  precondition(check==data)
 }
 let points=c.points.map{SIMD4<Float>($0[0],$0[1],$0[2],0)}
 let input=points.withUnsafeBytes{d.makeBuffer(bytes:$0.baseAddress!,length:$0.count,options:.storageModeShared)!}
 let out=d.makeBuffer(length:points.count*8,options:.storageModeShared)!
 let cb=q.makeCommandBuffer()!,e=cb.makeComputeCommandEncoder()!
 e.setComputePipelineState(pipeline);e.setTexture(t,index:0);e.setBuffer(input,offset:0,index:0);e.setBuffer(out,offset:0,index:1)
 e.dispatchThreads(MTLSizeMake(points.count,1,1),threadsPerThreadgroup:MTLSizeMake(64,1,1));e.endEncoding();cb.commit();cb.waitUntilCompleted()
 precondition(cb.status == .completed)
 try Data(bytes:out.contents(),count:points.count*8).write(to:dest.appendingPathComponent(c.name+".bin"))
}
print("sampled",cases.count)

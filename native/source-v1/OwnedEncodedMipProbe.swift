// Independent held-out owned public format operands, no private capture access.
import Foundation
import Metal
import simd
let dev=MTLCreateSystemDefaultDevice()!,queue=dev.makeCommandQueue()!
let lib=try dev.makeLibrary(source:"""
#include <metal_stdlib>
using namespace metal;
kernel void sampleEncoded(texture2d<float,access::sample> tf [[texture(0)]],texture2d<half,access::sample> th [[texture(1)]],
 device const float4* p [[buffer(0)]],device uint4* f [[buffer(1)]],device ushort4* h [[buffer(2)]],uint i [[thread_position_in_grid]]) {
 constexpr sampler s(coord::normalized,address::clamp_to_edge,filter::linear,mip_filter::linear);
 f[i]=as_type<uint4>(tf.sample(s,p[i].xy,level(p[i].z)));
 h[i]=as_type<ushort4>(th.sample(s,p[i].xy,level(p[i].z)));
}
""",options:nil)
let pipeline=try dev.makeComputePipelineState(function:lib.makeFunction(name:"sampleEncoded")!)
func hex(_ b:[UInt8])->String {b.map{String(format:"%02x",$0)}.joined()}
let heldout=CommandLine.arguments.contains("--heldout")
for format:MTLPixelFormat in [.bgra8Unorm,.bgra8Unorm_srgb,.bgra10_xr,.bgra10_xr_srgb] {
 for (w,h) in (heldout ? [(9,13),(31,7),(65,17),(2,27),(127,3)]:[(7,5),(17,11),(63,31),(1,19),(33,2)]) {
  let xr=format == .bgra10_xr || format == .bgra10_xr_srgb
  let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:format,width:w,height:h,mipmapped:true)
  d.storageMode = .shared;d.usage=[.shaderRead]
  let tex=dev.makeTexture(descriptor:d)!
  var rng=UInt32(heldout ? 0x911bdc02:0x27bf79ca)^UInt32(w*173+h*3229)
  func next()->UInt32{rng ^= rng<<13;rng ^= rng>>17;rng ^= rng<<5;return rng}
  var levels=[[String:Any]]()
  for i in 0..<tex.mipmapLevelCount {
   let a=max(1,w>>i),b=max(1,h>>i),bpp=xr ? 8:4
   var bytes=[UInt8]()
   for _ in 0..<(a*b*4) {
    let code=next() & (xr ? 1023:255)
    if xr {let v=UInt16(code<<6);bytes += [UInt8(v&255),UInt8(v>>8)]}
    else{bytes.append(UInt8(code))}
   }
   bytes.withUnsafeBytes{tex.replace(region:MTLRegionMake2D(0,0,a,b),mipmapLevel:i,withBytes:$0.baseAddress!,bytesPerRow:a*bpp)}
   var back=[UInt8](repeating:0,count:bytes.count)
   back.withUnsafeMutableBytes{tex.getBytes($0.baseAddress!,bytesPerRow:a*bpp,from:MTLRegionMake2D(0,0,a,b),mipmapLevel:i)}
   precondition(back==bytes)
   levels.append(["width":a,"height":b,"hex":hex(back)])
  }
  var points=[SIMD4<Float>]()
  for i in 0..<1024 {
   let u=Float(Int(next()%4096)-1024)/2048,v=Float(Int(next()%4096)-1024)/2048
   let q=Float(Int(next()%UInt32(tex.mipmapLevelCount*4096+8192))-4096)/4096
   points.append(SIMD4(u,v,i%3==0 ? q.nextDown:i%3==1 ? q:q.nextUp,0))
  }
  let a=points.withUnsafeBytes{dev.makeBuffer(bytes:$0.baseAddress!,length:$0.count,options:.storageModeShared)!}
  let f=dev.makeBuffer(length:points.count*16,options:.storageModeShared)!,hh=dev.makeBuffer(length:points.count*8,options:.storageModeShared)!
  let c=queue.makeCommandBuffer()!,e=c.makeComputeCommandEncoder()!
  e.setComputePipelineState(pipeline);e.setTexture(tex,index:0);e.setTexture(tex,index:1)
  e.setBuffer(a,offset:0,index:0);e.setBuffer(f,offset:0,index:1);e.setBuffer(hh,offset:0,index:2)
  e.dispatchThreads(MTLSizeMake(points.count,1,1),threadsPerThreadgroup:MTLSizeMake(64,1,1));e.endEncoding();c.commit();c.waitUntilCompleted();precondition(c.status == .completed)
  let row:[String:Any]=["heldout":heldout,"format":format.rawValue,"width":w,"height":h,"levels":levels,"pointHex":points.withUnsafeBytes{hex(Array($0))},"floatHex":hex(Array(UnsafeBufferPointer(start:f.contents().assumingMemoryBound(to:UInt8.self),count:points.count*16))),"halfHex":hex(Array(UnsafeBufferPointer(start:hh.contents().assumingMemoryBound(to:UInt8.self),count:points.count*8))),"device":dev.name,"gpuStart":c.gpuStartTime,"gpuEnd":c.gpuEndTime]
  print(String(data:try! JSONSerialization.data(withJSONObject:row,options:.sortedKeys),encoding:.utf8)!)
 }
}

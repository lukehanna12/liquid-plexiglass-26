// Direct public owned texture sample return, every code for BGRA8/sRGB and XR.
// No native Glass source format selection or private texture inspection.
import Foundation
import Metal
import simd
let dev=MTLCreateSystemDefaultDevice()!,queue=dev.makeCommandQueue()!
let lib=try dev.makeLibrary(source:"""
#include <metal_stdlib>
using namespace metal;
kernel void sampleFormats(texture2d<float,access::sample> tf [[texture(0)]],
 texture2d<half,access::sample> th [[texture(1)]],
 device const float2* p [[buffer(0)]], device uint4* f [[buffer(1)]],
 device ushort4* h [[buffer(2)]],uint i [[thread_position_in_grid]]) {
 constexpr sampler s(coord::normalized,address::clamp_to_edge,filter::linear);
 f[i]=as_type<uint4>(tf.sample(s,p[i]));
 h[i]=as_type<ushort4>(th.sample(s,p[i]));
}
""",options:nil)
let pipeline=try dev.makeComputePipelineState(function:lib.makeFunction(name:"sampleFormats")!)
func hex(_ b:[UInt8])->String {b.map{String(format:"%02x",$0)}.joined()}
for format:MTLPixelFormat in [.bgra8Unorm,.bgra8Unorm_srgb,.bgra10_xr,.bgra10_xr_srgb,.rgba16Float] {
 let half=format == .rgba16Float
 let xr=format == .bgra10_xr || format == .bgra10_xr_srgb
 let n=half ? 16:xr ? 1024:256,bpp=xr || half ? 8:4
 var bytes=[UInt8]()
 for i in 0..<n {
  if half {
   let ws:[UInt16]=[0,32768,1,32769,2,32770,3,32771,0x3c00,0xbc00,0x7bff,0xfbff,0x0400,0x8400,0x03ff,0x83ff]
   for c in 0..<4 {let w=ws[(i+c*3)%n];bytes += [UInt8(w&255),UInt8(w>>8)]}
  }else{
   for c in 0..<4 {
    let code=(i+c*73)%n
    if xr {let w=UInt16(code<<6);bytes += [UInt8(w&255),UInt8(w>>8)]}
    else{bytes.append(UInt8(code))}
   }
  }
 }
 let desc=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:format,width:n,height:1,mipmapped:false)
 desc.storageMode = .shared;desc.usage=[.shaderRead]
 let tex=dev.makeTexture(descriptor:desc)!
 bytes.withUnsafeBytes{tex.replace(region:MTLRegionMake2D(0,0,n,1),mipmapLevel:0,withBytes:$0.baseAddress!,bytesPerRow:n*bpp)}
 var points=[SIMD2<Float>]()
 for i in 0..<n {
  // center, exact half-way, quarter, and out-of-bounds clamps
  for d:Float in [0.5,0.75,1.0,1.25] {points.append(SIMD2((Float(i)+d)/Float(n),0.5))}
 }
 points += [SIMD2(-1,0.5),SIMD2(2,0.5)]
 let a=points.withUnsafeBytes{dev.makeBuffer(bytes:$0.baseAddress!,length:$0.count,options:.storageModeShared)!}
 let f=dev.makeBuffer(length:points.count*16,options:.storageModeShared)!
 let h=dev.makeBuffer(length:points.count*8,options:.storageModeShared)!
 let cmd=queue.makeCommandBuffer()!,enc=cmd.makeComputeCommandEncoder()!
 enc.setComputePipelineState(pipeline);enc.setTexture(tex,index:0);enc.setTexture(tex,index:1)
 enc.setBuffer(a,offset:0,index:0);enc.setBuffer(f,offset:0,index:1);enc.setBuffer(h,offset:0,index:2)
 enc.dispatchThreads(MTLSizeMake(points.count,1,1),threadsPerThreadgroup:MTLSizeMake(64,1,1))
 enc.endEncoding();cmd.commit();cmd.waitUntilCompleted();precondition(cmd.status == .completed)
 let row:[String:Any]=["format":format.rawValue,"width":n,"sourceHex":hex(bytes),
 "pointHex":points.withUnsafeBytes{hex(Array($0))},
 "floatHex":hex(Array(UnsafeBufferPointer(start:f.contents().assumingMemoryBound(to:UInt8.self),count:points.count*16))),
 "halfHex":hex(Array(UnsafeBufferPointer(start:h.contents().assumingMemoryBound(to:UInt8.self),count:points.count*8))),
 "device":dev.name,"gpuStart":cmd.gpuStartTime,"gpuEnd":cmd.gpuEndTime]
 print(String(data:try! JSONSerialization.data(withJSONObject:row,options:.sortedKeys),encoding:.utf8)!)
}

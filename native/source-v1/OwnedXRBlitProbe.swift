// Separate single-level public blits and direct samples on owned generated textures.
import Foundation
import Metal
import simd
let dev=MTLCreateSystemDefaultDevice()!,queue=dev.makeCommandQueue()!
let lib=try dev.makeLibrary(source:"""
#include <metal_stdlib>
using namespace metal;
kernel void sampleStages(texture2d<float,access::sample> tex [[texture(0)]],
 device const float4* p [[buffer(0)]], device float4* output [[buffer(1)]], uint i [[thread_position_in_grid]]) {
 constexpr sampler s(coord::normalized,address::clamp_to_edge,filter::linear,mip_filter::linear);
 output[i]=tex.sample(s,p[i].xy,level(p[i].z));
}
""",options:nil)
let pipeline=try dev.makeComputePipelineState(function:lib.makeFunction(name:"sampleStages")!)
func decode(_ s:String)->[UInt8] { stride(from:0,to:s.count,by:2).map { j in
 let a=s.index(s.startIndex,offsetBy:j);return UInt8(s[a..<s.index(a,offsetBy:2)],radix:16)!
 }}
func hex(_ b:[UInt8])->String {b.map{String(format:"%02x",$0)}.joined()}
func make(_ f:MTLPixelFormat,_ w:Int,_ h:Int,_ count:Int)->MTLTexture {
 let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:f,width:w,height:h,mipmapped:true)
 d.mipmapLevelCount=count;d.storageMode = .shared;d.usage=[.shaderRead,.shaderWrite]
 return dev.makeTexture(descriptor:d)!
}
func upload(_ t:MTLTexture,_ i:Int,_ w:Int,_ h:Int,_ bpp:Int,_ bytes:[UInt8]) {
 bytes.withUnsafeBytes{t.replace(region:MTLRegionMake2D(0,0,w,h),mipmapLevel:i,withBytes:$0.baseAddress!,bytesPerRow:w*bpp)}
}
func read(_ t:MTLTexture,_ i:Int,_ w:Int,_ h:Int,_ bpp:Int)->[UInt8] {
 var out=[UInt8](repeating:0,count:w*h*bpp)
 out.withUnsafeMutableBytes{t.getBytes($0.baseAddress!,bytesPerRow:w*bpp,from:MTLRegionMake2D(0,0,w,h),mipmapLevel:i)}
 return out
}
func blit(_ t:MTLTexture) {
 let c=queue.makeCommandBuffer()!,e=c.makeBlitCommandEncoder()!
 e.generateMipmaps(for:t);e.endEncoding();c.commit();c.waitUntilCompleted()
 precondition(c.status == .completed)
}
func sample(_ t:MTLTexture,_ points:[SIMD4<Float>])->[UInt8]{
 let a=points.withUnsafeBytes{dev.makeBuffer(bytes:$0.baseAddress!,length:$0.count,options:.storageModeShared)!}
 let b=dev.makeBuffer(length:points.count*16,options:.storageModeShared)!
 let c=queue.makeCommandBuffer()!,e=c.makeComputeCommandEncoder()!
 e.setComputePipelineState(pipeline);e.setTexture(t,index:0);e.setBuffer(a,offset:0,index:0);e.setBuffer(b,offset:0,index:1)
 e.dispatchThreads(MTLSizeMake(points.count,1,1),threadsPerThreadgroup:MTLSizeMake(64,1,1));e.endEncoding();c.commit();c.waitUntilCompleted()
 precondition(c.status == .completed)
 return Array(UnsafeBufferPointer(start:b.contents().assumingMemoryBound(to:UInt8.self),count:points.count*16))
}
let input=try String(contentsOfFile:CommandLine.arguments[1],encoding:.utf8)
for line in input.split(separator:"\n") { autoreleasepool {
 let r=try! JSONSerialization.jsonObject(with:Data(line.utf8)) as! [String:Any]
 let f=MTLPixelFormat(rawValue:r["format"] as! UInt)!
 if f != .bgra10_xr && f != .bgra10_xr_srgb {return}
 let bpp=8
 let levels=r["levels"] as! [[String:Any]]
 let w=r["width"] as! Int,h=r["height"] as! Int
 let full=make(f,w,h,levels.count)
 upload(full,0,w,h,bpp,decode(levels[0]["hex"] as! String));blit(full)
 let actualLevels=(0..<levels.count).map{i -> [String:Any] in
  let a=max(1,w>>i),b=max(1,h>>i)
  return ["width":a,"height":b,"hex":hex(read(full,i,a,b,bpp))]
 }
 var stages=[[String:Any]]()
 for i in 1..<levels.count {
  let a=actualLevels[i-1],b=actualLevels[i],aw=a["width"] as! Int,ah=a["height"] as! Int,bw=b["width"] as! Int,bh=b["height"] as! Int
  let src=decode(a["hex"] as! String)
  let one=make(f,aw,ah,2);upload(one,0,aw,ah,bpp,src);blit(one)
  var points=[SIMD4<Float>]()
  for y in 0..<bh {for x in 0..<bw {points.append(SIMD4((Float(x)+0.5)/Float(bw),(Float(y)+0.5)/Float(bh),0,0))}}
  let actual=read(one,1,bw,bh,bpp)
  stages.append(["level":i,"singleHex":hex(actual),"fullRepeatHex":hex(read(full,i,bw,bh,bpp)),"centerFloatHex":hex(sample(one,points))])
 }
 // All mip levels, distinct coordinates, boundary LODs and clamp-edge.
 var points=[SIMD4<Float>]()
 var rng:UInt32=UInt32(w*1009+h*10007+(r["heldout"] as! Bool ? 829:0))
 func next()->UInt32{rng=rng &* 1664525 &+ 1013904223;return rng}
 for i in 0..<128 {
  let u=Float(Int(next()>>16)%1536-256)/1024
  let v=Float(Int(next()>>16)%1536-256)/1024
  let q=Float(Int(next()>>16)%(64*levels.count+128)-64)/64
  let z = i%3==0 ? q.nextDown : i%3==1 ? q : q.nextUp
  points.append(SIMD4(u,v,z,0))
 }
 let pointHex=points.withUnsafeBytes{hex(Array($0))}
 let out:[String:Any]=["format":f.rawValue,"width":w,"height":h,"heldout":r["heldout"]!,"levels":actualLevels,"stages":stages,"pointHex":pointHex,"sampleFloatHex":hex(sample(full,points))]
 print(String(data:try! JSONSerialization.data(withJSONObject:out,options:.sortedKeys),encoding:.utf8)!)
}}

// Owned public color resolution and explicitly declared host premultiplication.
// This is not an observation of an automatic native compositor color producer.
import Foundation
import SwiftUI
import Metal
@main struct Synthetic {
 static func main() throws {
  let args=CommandLine.arguments,root=URL(fileURLWithPath:args[1])
  let d=MTLCreateSystemDefaultDevice()!
  precondition(d.name=="Apple M2")
  let q=d.makeCommandQueue()!,boundary=try OutputBoundary(d,q)
  let env=EnvironmentValues()
  let cases=try String(contentsOfFile:args[2],encoding:.utf8).split(separator:"\n")
  let spaces:[Color.RGBColorSpace]=[.sRGB,.sRGBLinear,.displayP3]
  var pixels=[SIMD4<Float>](), resolved=[SIMD4<Float>]()
  for row in cases {
   let a=row.split(separator:" ")
   precondition(a.count==5)
   let x=a.dropFirst().map{Double(bitPattern:UInt64($0,radix:16)!)}
   let v=Color(spaces[Int(a[0])!],red:x[0],green:x[1],blue:x[2],opacity:x[3]).resolveHDR(in:env)
   let r=SIMD4(v.linearRed,v.linearGreen,v.linearBlue,v.opacity)
   resolved.append(r)
   pixels.append(SIMD4(r.x*r.w,r.y*r.w,r.z*r.w,r.w))
  }
  precondition(pixels.count%256==0)
  let w=256,h=pixels.count/w
  let td=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba32Float,width:w,height:h,mipmapped:false)
  td.storageMode = .shared;td.usage=[.shaderRead]
  let source=d.makeTexture(descriptor:td)!
  pixels.withUnsafeBytes{source.replace(region:MTLRegionMake2D(0,0,w,h),mipmapLevel:0,withBytes:$0.baseAddress!,bytesPerRow:w*16)}
  try boundary.capture(source,root.appendingPathComponent("public"))
  try resolved.withUnsafeBytes{try Data($0).write(to:root.appendingPathComponent("resolved.bin"))}
  try pixels.withUnsafeBytes{try Data($0).write(to:root.appendingPathComponent("premultiplied.bin"))}
  // Independently generated finite half words, all signs/exponents, mixed
  // channel order, alpha zero / signed / extended. No color metadata.
  let half=try Data(contentsOf:URL(fileURLWithPath:args[3]))
  precondition(half.count%(256*8)==0)
  let hh=half.count/(256*8)
  let hd=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba16Float,width:256,height:hh,mipmapped:false)
  hd.storageMode = .shared;hd.usage=[.shaderRead]
  let hs=d.makeTexture(descriptor:hd)!
  half.withUnsafeBytes{hs.replace(region:MTLRegionMake2D(0,0,256,hh),mipmapLevel:0,withBytes:$0.baseAddress!,bytesPerRow:256*8)}
  try boundary.capture(hs,root.appendingPathComponent("half"))
  let raw=try Data(contentsOf:URL(fileURLWithPath:args[4]))
  precondition(raw.count%(256*16)==0)
  let rh=raw.count/(256*16)
  let rd=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba32Float,width:256,height:rh,mipmapped:false)
  rd.storageMode = .shared;rd.usage=[.shaderRead]
  let rs=d.makeTexture(descriptor:rd)!
  raw.withUnsafeBytes{rs.replace(region:MTLRegionMake2D(0,0,256,rh),mipmapLevel:0,withBytes:$0.baseAddress!,bytesPerRow:256*16)}
  try boundary.capture(rs,root.appendingPathComponent("float32"))
  print("public",pixels.count,"half",half.count/8,"float32",raw.count/16)
 }
}

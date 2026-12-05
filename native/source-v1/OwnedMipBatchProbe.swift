// Owned public textures and same-resource two-level views. Distinguishes
// batch generation from storage/readback; never inspects private resources.
import Foundation
import Metal
let dev=MTLCreateSystemDefaultDevice()!,queue=dev.makeCommandQueue()!
func hex(_ b:[UInt8])->String {b.map{String(format:"%02x",$0)}.joined()}
func unhex(_ s:String)->[UInt8] {let a=Array(s.utf8);return stride(from:0,to:a.count,by:2).map{UInt8(String(bytes:a[$0...($0+1)],encoding:.ascii)!,radix:16)!}}
func make(_ f:MTLPixelFormat,_ w:Int,_ h:Int,_ count:Int)->MTLTexture {
 let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:f,width:w,height:h,mipmapped:true)
 d.mipmapLevelCount=count;d.storageMode = .shared;d.usage=[.shaderRead,.shaderWrite,.pixelFormatView]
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
let input=try String(contentsOfFile:CommandLine.arguments[1],encoding:.utf8)
for line in input.split(separator:"\n") { autoreleasepool {
 let r=try! JSONSerialization.jsonObject(with:Data(line.utf8)) as! [String:Any]
 let levels=r["levels"] as! [[String:Any]],f=MTLPixelFormat(rawValue:r["format"] as! UInt)!
 let w=r["width"] as! Int,h=r["height"] as! Int,p=r["pattern"] as! Int
 // Only discriminating deeper chains, all six patterns on both splits.
 if levels.count<4{return}
 let bpp=f == .rgba16Float ? 8:4,src=unhex(levels[0]["hex"] as! String)
 var partial=[[String]]()
 for count in 2...levels.count{
  let tex=make(f,w,h,count);upload(tex,0,w,h,bpp,src);blit(tex)
  partial.append((1..<count).map{hex(read(tex,$0,max(1,w>>$0),max(1,h>>$0),bpp))})
 }
 let tex=make(f,w,h,levels.count);upload(tex,0,w,h,bpp,src)
 var views=[String]()
 for i in 0..<levels.count-1 {
  guard let view=tex.makeTextureView(pixelFormat:f,textureType:.type2D,levels:i..<i+2,slices:0..<1) else{fatalError("public mip view unsupported")}
  blit(view)
  views.append(hex(read(tex,i+1,max(1,w>>(i+1)),max(1,h>>(i+1)),bpp)))
 }
 let out:[String:Any]=["label":r["label"]!,"partial":partial,"views":views,"pattern":p,"device":dev.name]
 print(String(data:try! JSONSerialization.data(withJSONObject:out,options:.sortedKeys),encoding:.utf8)!)
}}

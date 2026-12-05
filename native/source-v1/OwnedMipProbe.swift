// Owned public Metal blit textures only. No Glass capture or private resource inspection.
import Foundation
import Metal
let dev = MTLCreateSystemDefaultDevice()!, queue = dev.makeCommandQueue()!
let split = Int(CommandLine.arguments[1])!
let shapes = split == 0 ? [(2,1),(2,2),(3,3),(5,3),(7,5),(9,7),(17,11),(16,8),(1,9),(11,1)] : [(3,1),(1,3),(4,6),(7,9),(13,11),(31,17),(63,31),(2,19),(19,2),(32,32)]
var rng: UInt32 = split == 0 ? 0x584721cd : 0x81932fa7
func next()->UInt32 {rng = rng &* 1664525 &+ 1013904223; return rng}
func hex(_ bytes:[UInt8])->String { bytes.map {String(format:"%02x",$0)}.joined() }
for (w,h) in shapes {
 for format:MTLPixelFormat in [.rgba16Float,.bgra8Unorm,.bgra8Unorm_srgb] {
  let bpp = format == .rgba16Float ? 8 : 4
  for pattern in 0..<6 { autoreleasepool {
   let descriptor = MTLTextureDescriptor.texture2DDescriptor(pixelFormat:format,width:w,height:h,mipmapped:true)
   descriptor.storageMode = .shared;descriptor.usage=[.shaderRead,.shaderWrite]
   let texture = dev.makeTexture(descriptor:descriptor)!
   var bytes=[UInt8]()
   for y in 0..<h {for x in 0..<w {for c in 0..<4 {
    let r=next()
    if bpp == 8 {
     let word: UInt16
     switch pattern {
      case 0: word=Float16(Double((x+2*y+3*c)%41-20)/16).bitPattern
      case 1: word=Float16(x==w-1 && y==h-1 ? (c==3 ? 1 : -2) : 0).bitPattern
      case 2: word=Float16((x+y+c)%2==0 ? 1 : -1).bitPattern
      case 3: word=UInt16((r>>16)&0x8000)|UInt16((r>>5)%30+1)<<10|UInt16(r&1023)
      case 4: word=UInt16((r>>16)&0x8000)|UInt16(r&2047)
      default: word=Float16(c==3 ? Double((x+y)%3)/2 : Double((x*13+y*7+c*11)%63-31)/4).bitPattern
     }
     bytes.append(UInt8(word&255));bytes.append(UInt8(word>>8))
    } else {
     let v:Int
     switch pattern {
      case 0:v=(x*13+y*7+c*31)%256
      case 1:v=x==w-1 && y==h-1 ? 255:0
      case 2:v=(x+y+c)%2==0 ? 255:0
      case 3:v=Int(r>>24)
      case 4:v=Int(r>>24)%9+120
      default:v=c==3 ? ((x+y)%3)*127 : (x*37+y*11+c*71)%256
     }
     bytes.append(UInt8(v))
    }
   }}}
   texture.label="owned-mip-\(split)-\(w)-\(h)-\(format.rawValue)-\(pattern)"
   bytes.withUnsafeBytes{texture.replace(region:MTLRegionMake2D(0,0,w,h),mipmapLevel:0,withBytes:$0.baseAddress!,bytesPerRow:w*bpp)}
   let cmd=queue.makeCommandBuffer()!,blit=cmd.makeBlitCommandEncoder()!
   blit.generateMipmaps(for:texture);blit.endEncoding();cmd.commit();cmd.waitUntilCompleted()
   guard cmd.status == .completed else {fatalError(String(describing:cmd.error))}
   var levels=[[String:Any]]()
   for i in 0..<texture.mipmapLevelCount {
    let a=max(1,w>>i),b=max(1,h>>i)
    var out=[UInt8](repeating:0,count:a*b*bpp)
    out.withUnsafeMutableBytes{texture.getBytes($0.baseAddress!,bytesPerRow:a*bpp,from:MTLRegionMake2D(0,0,a,b),mipmapLevel:i)}
    if i==0 {precondition(out==bytes)}
    levels.append(["width":a,"height":b,"hex":hex(out)])
   }
   let row:[String:Any]=["split":split,"format":format.rawValue,"width":w,"height":h,"pattern":pattern,"levels":levels,"allocatedBytes":texture.allocatedSize,"levelCount":texture.mipmapLevelCount,"gpuStart":cmd.gpuStartTime,"gpuEnd":cmd.gpuEndTime,"label":texture.label!,"device":dev.name]
   print(String(data:try! JSONSerialization.data(withJSONObject:row,options:.sortedKeys),encoding:.utf8)!)
  }}
 }
}

import Foundation
import Metal
let d=MTLCreateSystemDefaultDevice()!,q=d.makeCommandQueue()!
precondition(d.name=="Apple M2")
let code="""
#include <metal_stdlib>
using namespace metal;
struct V{float4 position [[position]];};
vertex V vert(uint i [[vertex_id]]){
 float2 p[3]={float2(-1,1),float2(3,1),float2(-1,-3)};
 return V{float4(p[i],0,1)};
}
fragment half4 frag(V v [[stage_in]],device const half4* data [[buffer(0)]],constant uint& width [[buffer(1)]]) {
 uint2 p=uint2(v.position.xy);return data[p.y*width+p.x];
}
"""
let lib=try d.makeLibrary(source:code,options:nil),pd=MTLRenderPipelineDescriptor()
pd.vertexFunction=lib.makeFunction(name:"vert");pd.fragmentFunction=lib.makeFunction(name:"frag");pd.colorAttachments[0].pixelFormat = .rgba16Float
let pipe=try d.makeRenderPipelineState(descriptor:pd)
struct Case:Decodable{let name:String;let width:Int;let height:Int;let file:String}
let cases=try JSONDecoder().decode([Case].self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1])))
let dir=URL(fileURLWithPath:CommandLine.arguments[2]);try FileManager.default.createDirectory(at:dir,withIntermediateDirectories:true)
for c in cases{
 let w=c.width,h=c.height,row=((w*8+255)/256)*256
 let data=try Data(contentsOf:URL(fileURLWithPath:c.file));precondition(data.count==w*h*8)
 let ib=data.withUnsafeBytes{d.makeBuffer(bytes:$0.baseAddress!,length:$0.count,options:.storageModeShared)!}
 for mode in [MTLTextureCompressionType.lossless,.lossy]{
  let td=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba16Float,width:w,height:h,mipmapped:false)
  td.storageMode = .private;td.usage=[.renderTarget,.shaderRead];td.compressionType=mode
  let t=d.makeTexture(descriptor:td)!;precondition(t.compressionType==mode)
  let rb=d.makeBuffer(length:row*h,options:.storageModeShared)!
  let rp=MTLRenderPassDescriptor();rp.colorAttachments[0].texture=t;rp.colorAttachments[0].loadAction = .clear;rp.colorAttachments[0].storeAction = .store
  let cb=q.makeCommandBuffer()!,e=cb.makeRenderCommandEncoder(descriptor:rp)!
  e.setRenderPipelineState(pipe);e.setFragmentBuffer(ib,offset:0,index:0);var ww=UInt32(w);e.setFragmentBytes(&ww,length:4,index:1);e.drawPrimitives(type:.triangle,vertexStart:0,vertexCount:3);e.endEncoding()
  let b=cb.makeBlitCommandEncoder()!;b.copy(from:t,sourceSlice:0,sourceLevel:0,sourceOrigin:MTLOriginMake(0,0,0),sourceSize:MTLSizeMake(w,h,1),to:rb,destinationOffset:0,destinationBytesPerRow:row,destinationBytesPerImage:row*h);b.endEncoding();cb.commit();cb.waitUntilCompleted();precondition(cb.status == .completed)
  var out=Data();for y in 0..<h{out.append(Data(bytes:rb.contents().advanced(by:y*row),count:w*8))}
  try out.write(to:dir.appendingPathComponent("\(c.name)-\(mode.rawValue).bin"))
 }
}

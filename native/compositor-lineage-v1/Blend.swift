import Foundation
import Metal
// Independently isolate observed public pipeline descriptor blend factors.
// Owned per-pixel half source, actual hardware blending, separate readback
// after each ordered scissored draw. No inferred native shader inputs.
struct Case:Decodable{let name:String;let width:Int;let height:Int;let initial:[UInt16];let secondary:[UInt16];let stages:[Stage]}
struct Stage:Decodable{let mode:String;let scissor:[Int];let source:[UInt16]}
let d=MTLCreateSystemDefaultDevice()!,q=d.makeCommandQueue()!
precondition(d.name=="Apple M2")
let code="""
#include <metal_stdlib>
using namespace metal;
struct O { half4 primary [[color(0)]];half4 secondary [[color(1)]]; };
vertex float4 v(uint id [[vertex_id]]) {return float4(id==1?3:-1,id==2?3:-1,0,1);}
fragment O f(float4 p [[position]],texture2d<half,access::read> t [[texture(0)]]){return {t.read(uint2(p.xy)),half4(1,0,1,1)};}
"""
let lib=try d.makeLibrary(source:code,options:nil)
func pipe(_ mode:String)throws->MTLRenderPipelineState{
 let pd=MTLRenderPipelineDescriptor()
 pd.vertexFunction=lib.makeFunction(name:"v");pd.fragmentFunction=lib.makeFunction(name:"f")
 let a=pd.colorAttachments[0]!
 a.pixelFormat = .rgba16Float
 a.isBlendingEnabled=true;a.rgbBlendOperation = .add;a.alphaBlendOperation = .add
 a.sourceRGBBlendFactor = mode=="over" ? .one:.zero;a.sourceAlphaBlendFactor = a.sourceRGBBlendFactor
 a.destinationRGBBlendFactor = mode=="over" ? .oneMinusSourceAlpha:.sourceAlpha;a.destinationAlphaBlendFactor = a.destinationRGBBlendFactor
 pd.colorAttachments[1].pixelFormat = .rgba16Float;pd.colorAttachments[1].writeMask=[]
 return try d.makeRenderPipelineState(descriptor:pd)
}
let over=try pipe("over"),inside=try pipe("in")
let cases=try JSONDecoder().decode([Case].self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1])))
let root=URL(fileURLWithPath:CommandLine.arguments[2],isDirectory:true)
for c in cases{
 let w=c.width,h=c.height
 func texture(_ data:[UInt16],_ target:Bool)->MTLTexture{
  let td=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba16Float,width:w,height:h,mipmapped:false)
  td.storageMode = .shared;td.usage=target ? [.renderTarget,.shaderRead]:[.shaderRead]
  let t=d.makeTexture(descriptor:td)!
  precondition(data.count==w*h*4)
  data.withUnsafeBytes{t.replace(region:MTLRegionMake2D(0,0,w,h),mipmapLevel:0,withBytes:$0.baseAddress!,bytesPerRow:w*8)}
  return t
 }
 func read(_ t:MTLTexture)->Data{
  var b=Data(count:w*h*8)
  b.withUnsafeMutableBytes{t.getBytes($0.baseAddress!,bytesPerRow:w*8,from:MTLRegionMake2D(0,0,w,h),mipmapLevel:0)}
  return b
 }
 let dst=texture(c.initial,true),secondary=texture(c.secondary,true)
 let out=root.appendingPathComponent(c.name,isDirectory:true)
 try FileManager.default.createDirectory(at:out,withIntermediateDirectories:true)
 for (i,s) in c.stages.enumerated(){
  let src=texture(s.source,false)
  let rp=MTLRenderPassDescriptor()
  for (j,t) in [dst,secondary].enumerated(){rp.colorAttachments[j].texture=t;rp.colorAttachments[j].loadAction = .load;rp.colorAttachments[j].storeAction = .store}
  let cb=q.makeCommandBuffer()!,e=cb.makeRenderCommandEncoder(descriptor:rp)!
  e.setRenderPipelineState(s.mode=="over" ? over:inside)
  e.setFragmentTexture(src,index:0)
  e.setScissorRect(MTLScissorRect(x:s.scissor[0],y:s.scissor[1],width:s.scissor[2],height:s.scissor[3]))
  e.drawPrimitives(type:.triangle,vertexStart:0,vertexCount:3);e.endEncoding();cb.commit();cb.waitUntilCompleted()
  precondition(cb.status == .completed,String(describing:cb.error))
  try (read(dst)+read(secondary)).write(to:out.appendingPathComponent("stage-\(i).bin"))
 }
}
print("completed",cases.count)

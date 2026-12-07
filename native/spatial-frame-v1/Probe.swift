// Owned native optical shaders and real ordered render-attachment blending.
// Explicit independently declared vertex/uniform/source ABI, no mounted buffer access.
import Foundation
import Metal
struct Stage:Decodable{let kind:String;let uniform:String;let vertices:[Float];let edr:Float;let bleed:Bool;let scissor:[Int];let source:Int}
struct Case:Decodable{let name:String;let initial:[UInt16];let stages:[Stage];let sources:[String]}
func bytes(_ s:String)->Data{var r=Data();var i=s.startIndex;while i<s.endIndex{let j=s.index(i,offsetBy:2);r.append(UInt8(s[i..<j],radix:16)!);i=j};return r}
let args=CommandLine.arguments,d=MTLCreateSystemDefaultDevice()!
precondition(d.name=="Apple M2")
let queue=d.makeCommandQueue()!,lib=try d.makeLibrary(URL:URL(fileURLWithPath:"/System/Library/Frameworks/QuartzCore.framework/Resources/default.metallib"))
let vd=MTLVertexDescriptor()
for (i,fmt,off) in [(0,MTLVertexFormat.float4,0),(1,.float2,16),(2,.float2,24)]{vd.attributes[i].format=fmt;vd.attributes[i].offset=off;vd.attributes[i].bufferIndex=30}
vd.layouts[30].stride=32
func pipeline(_ fn:String)throws->MTLRenderPipelineState{
 let p=MTLRenderPipelineDescriptor();p.vertexDescriptor=vd;p.vertexFunction=lib.makeFunction(name:"sdf_filter_vert_lph")!
 p.fragmentFunction=lib.makeFunction(name:fn)!
 let a=p.colorAttachments[0]!;a.pixelFormat = .rgba16Float;a.isBlendingEnabled=true
 a.sourceRGBBlendFactor = .one;a.destinationRGBBlendFactor = .oneMinusSourceAlpha;a.sourceAlphaBlendFactor = .one;a.destinationAlphaBlendFactor = .oneMinusSourceAlpha
 return try d.makeRenderPipelineState(descriptor:p)
}
let pipes=try ["background":pipeline("glass_background_sdf_no_bleed_lph"),"bleed":pipeline("glass_background_sdf_lph"),"foreground":pipeline("glass_foreground_sdf_lph")]
let cases=try JSONDecoder().decode([Case].self,from:Data(contentsOf:URL(fileURLWithPath:args[1])))
let root=URL(fileURLWithPath:args[2]),out=URL(fileURLWithPath:args[3])
let w=64,h=4
let identity:[Float]=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],tm:[Float]=[1,0,0,1]
let indices:[UInt16]=[0,1,2,2,3,0],index=indices.withUnsafeBytes{d.makeBuffer(bytes:$0.baseAddress!,length:$0.count,options:.storageModeShared)!}
for c in cases{
 let dir=out.appendingPathComponent(c.name);try FileManager.default.createDirectory(at:dir,withIntermediateDirectories:true)
 let src=try c.sources.map{n -> MTLTexture in
  let td=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba16Float,width:32,height:32,mipmapped:true);td.mipmapLevelCount=3;td.storageMode = .shared;td.usage=[.shaderRead]
  let t=d.makeTexture(descriptor:td)!
  for i in 0..<3{let size=32>>i,b=try Data(contentsOf:root.appendingPathComponent(n).appendingPathComponent("level-\(i).bin"));precondition(b.count==size*size*8)
   b.withUnsafeBytes{t.replace(region:MTLRegionMake2D(0,0,size,size),mipmapLevel:i,withBytes:$0.baseAddress!,bytesPerRow:size*8)}
   var read=Data(count:b.count);read.withUnsafeMutableBytes{t.getBytes($0.baseAddress!,bytesPerRow:size*8,from:MTLRegionMake2D(0,0,size,size),mipmapLevel:i)};precondition(read==b)
  };return t
 }
 let td=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba16Float,width:w,height:h,mipmapped:false);td.storageMode = .shared;td.usage=[.renderTarget,.shaderRead]
 let target=d.makeTexture(descriptor:td)!
 c.initial.withUnsafeBytes{target.replace(region:MTLRegionMake2D(0,0,w,h),mipmapLevel:0,withBytes:$0.baseAddress!,bytesPerRow:w*8)}
 for (i,s) in c.stages.enumerated(){
  let rp=MTLRenderPassDescriptor();rp.colorAttachments[0].texture=target;rp.colorAttachments[0].loadAction = .load;rp.colorAttachments[0].storeAction = .store
  let cb=queue.makeCommandBuffer()!,e=cb.makeRenderCommandEncoder(descriptor:rp)!
  e.setRenderPipelineState(pipes[s.kind=="foreground" ? "foreground" : s.bleed ? "bleed" : "background"]!)
  e.setScissorRect(MTLScissorRect(x:s.scissor[0],y:s.scissor[1],width:s.scissor[2],height:s.scissor[3]))
  e.setVertexBytes(s.vertices,length:s.vertices.count*4,index:30);e.setVertexBytes(identity,length:64,index:2);e.setVertexBytes(tm,length:16,index:3)
  let u=bytes(s.uniform),edr:[Float16]=[Float16(s.edr),0,0,0,0,0,0,0]
  u.withUnsafeBytes{e.setFragmentBytes($0.baseAddress!,length:$0.count,index:1)}
  e.setFragmentBytes(edr,length:16,index:6);e.setFragmentTexture(src[s.source],index:3)
  e.drawIndexedPrimitives(type:.triangle,indexCount:6,indexType:.uint16,indexBuffer:index,indexBufferOffset:0)
  e.endEncoding();cb.commit();cb.waitUntilCompleted();precondition(cb.status == .completed,String(describing:cb.error))
  var b=Data(count:w*h*8);b.withUnsafeMutableBytes{target.getBytes($0.baseAddress!,bytesPerRow:w*8,from:MTLRegionMake2D(0,0,w,h),mipmapLevel:0)}
  try b.write(to:dir.appendingPathComponent("stage-\(i).bin"))
 }
}
print("completed",cases.count)

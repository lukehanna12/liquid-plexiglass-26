// Owned native optical shaders and real ordered render-attachment blending.
// Explicit independently declared vertex/uniform/source ABI, no mounted buffer access.
import Foundation
import Metal
struct Stage:Decodable{let kind:String;let uniform:String;let vertices:[Float];let edr:Float;let bleed:Bool;let scissor:[Int];let source:Int;let captureBase:[Int]?;let prefix:[Float];let coverage:Float?}
struct Case:Decodable{let name:String;let initial:[UInt16];let stages:[Stage];let sources:[String];let width:Int?;let height:Int?}
func bytes(_ s:String)->Data{var r=Data();var i=s.startIndex;while i<s.endIndex{let j=s.index(i,offsetBy:2);r.append(UInt8(s[i..<j],radix:16)!);i=j};return r}
let args=CommandLine.arguments,d=MTLCreateSystemDefaultDevice()!
precondition(d.name=="Apple M2")
let queue=d.makeCommandQueue()!,lib=try d.makeLibrary(URL:URL(fileURLWithPath:"/System/Library/Frameworks/QuartzCore.framework/Resources/default.metallib"))
let vd=MTLVertexDescriptor()
for (i,fmt,off) in [(0,MTLVertexFormat.float4,0),(1,.float2,16),(2,.float2,24)]{vd.attributes[i].format=fmt;vd.attributes[i].offset=off;vd.attributes[i].bufferIndex=30}
vd.layouts[30].stride=32
func pipeline(_ fn:String,_ blend:Bool=true)throws->MTLRenderPipelineState{
 let p=MTLRenderPipelineDescriptor();p.vertexDescriptor=vd;p.vertexFunction=lib.makeFunction(name:"sdf_filter_vert_lph")!
 p.fragmentFunction=lib.makeFunction(name:fn)!
 let a=p.colorAttachments[0]!;a.pixelFormat = .rgba16Float;a.isBlendingEnabled=blend
 a.sourceRGBBlendFactor = .one;a.destinationRGBBlendFactor = .oneMinusSourceAlpha;a.sourceAlphaBlendFactor = .one;a.destinationAlphaBlendFactor = .oneMinusSourceAlpha
 return try d.makeRenderPipelineState(descriptor:p)
}
let pipes=try ["background":pipeline("glass_background_sdf_no_bleed_lph"),"bleed":pipeline("glass_background_sdf_lph"),"foreground":pipeline("glass_foreground_sdf_lph")]
let rawPipes=try ["background":pipeline("glass_background_sdf_no_bleed_lph",false),"bleed":pipeline("glass_background_sdf_lph",false),"foreground":pipeline("glass_foreground_sdf_lph",false)]
let vertexSource="""
#include <metal_stdlib>
using namespace metal;
struct V { float4 position [[position]]; half4 color_lin [[center_no_perspective]]; float2 texcoord0A_lin [[center_no_perspective]]; };
vertex V ownedVertex(uint i [[vertex_id]], constant half4& c [[buffer(0)]]) {
 float2 p=float2(i==1?3.0f:-1.0f,i==2?3.0f:-1.0f);
 return {float4(p,0,1),c,float2((p.x+1)*0.5f,(1-p.y)*0.5f)};
}
fragment half4 maskFragment(V in [[stage_in]],texture2d<half,access::sample> t [[texture(3)]],sampler s [[sampler(0)]]){return half4(t.sample(s,in.texcoord0A_lin).a);}
"""
let vlib=try d.makeLibrary(source:vertexSource,options:nil)
func appearancePipeline(_ kind:String)throws->MTLRenderPipelineState{
 let pd=MTLRenderPipelineDescriptor();pd.vertexFunction=vlib.makeFunction(name:"ownedVertex")!
 if kind=="mask"{pd.fragmentFunction=vlib.makeFunction(name:"maskFragment")!}
 else{
  let field=kind=="highlight",fc=MTLFunctionConstantValues()
  func b(_ i:Int,_ x:Bool){var v=x;fc.setConstantValue(&v,type:.bool,index:i)}
  func u(_ i:Int,_ x:UInt8){var v=x;fc.setConstantValue(&v,type:.uchar,index:i)}
  for i in [0,4,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,37,38,39,40,41,42,43,46]{b(i,i==12 && !field || i==13 && kind=="backdrop" || i==15 && field)}
  u(3,0);u(5,1);u(28,field ? 66:0);u(29,kind=="vibrant" ? 43:kind=="backdrop" ? 42:62);u(31,0);u(32,field ? 1:0);u(34,0);u(35,0);u(36,0);u(47,0);u(49,0);u(51,field ? 1:0);u(53,field ? 1:0);u(65,0)
  pd.fragmentFunction=try lib.makeFunction(name:"fixed_frag_lph_cph",constantValues:fc)
 }
 let a=pd.colorAttachments[0]!;a.pixelFormat = .rgba16Float
 if kind=="highlight" || kind=="mask"{
  a.isBlendingEnabled=true;a.sourceRGBBlendFactor=kind=="mask" ? .zero:.one;a.sourceAlphaBlendFactor=a.sourceRGBBlendFactor
  a.destinationRGBBlendFactor=kind=="mask" ? .sourceAlpha:.oneMinusSourceAlpha;a.destinationAlphaBlendFactor=a.destinationRGBBlendFactor
 }
 return try d.makeRenderPipelineState(descriptor:pd)
}
let appearancePipes=try Dictionary(uniqueKeysWithValues:["vibrant","backdrop","highlight","mask"].map{($0,try appearancePipeline($0))})
let sd=MTLSamplerDescriptor();sd.minFilter = .nearest;sd.magFilter = .nearest
let nearest=d.makeSamplerState(descriptor:sd)!
let cases=try JSONDecoder().decode([Case].self,from:Data(contentsOf:URL(fileURLWithPath:args[1])))
let root=URL(fileURLWithPath:args[2]),out=URL(fileURLWithPath:args[3])
let identity:[Float]=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],tm:[Float]=[1,0,0,1]
let indices:[UInt16]=[0,1,2,2,3,0],index=indices.withUnsafeBytes{d.makeBuffer(bytes:$0.baseAddress!,length:$0.count,options:.storageModeShared)!}
for c in cases{
 let w=c.width ?? 64,h=c.height ?? 4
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
 var target=d.makeTexture(descriptor:td)!
 c.initial.withUnsafeBytes{target.replace(region:MTLRegionMake2D(0,0,w,h),mipmapLevel:0,withBytes:$0.baseAddress!,bytesPerRow:w*8)}
 let original=d.makeTexture(descriptor:td)!
 c.initial.withUnsafeBytes{original.replace(region:MTLRegionMake2D(0,0,w,h),mipmapLevel:0,withBytes:$0.baseAddress!,bytesPerRow:w*8)}
 func read(_ t:MTLTexture,_ level:Int=0)->Data{
  let ww=max(1,t.width>>level),hh=max(1,t.height>>level);var b=Data(count:ww*hh*8)
  b.withUnsafeMutableBytes{t.getBytes($0.baseAddress!,bytesPerRow:ww*8,from:MTLRegionMake2D(0,0,ww,hh),mipmapLevel:level)};return b
 }
 for (i,s) in c.stages.enumerated(){
  if ["vibrant","backdrop","highlight","mask"].contains(s.kind){
   let previous=target
   if s.kind=="vibrant" || s.kind=="backdrop"{
    target=d.makeTexture(descriptor:td)!
    let cb=queue.makeCommandBuffer()!,blit=cb.makeBlitCommandEncoder()!
    blit.copy(from:previous,sourceSlice:0,sourceLevel:0,sourceOrigin:MTLOriginMake(0,0,0),sourceSize:MTLSizeMake(w,h,1),to:target,destinationSlice:0,destinationLevel:0,destinationOrigin:MTLOriginMake(0,0,0));blit.endEncoding();cb.commit();cb.waitUntilCompleted();precondition(cb.status == .completed)
   }
   let rp=MTLRenderPassDescriptor();rp.colorAttachments[0].texture=target;rp.colorAttachments[0].loadAction = .load;rp.colorAttachments[0].storeAction = .store
   let cb=queue.makeCommandBuffer()!,e=cb.makeRenderCommandEncoder(descriptor:rp)!
   e.setRenderPipelineState(appearancePipes[s.kind]!)
   e.setScissorRect(MTLScissorRect(x:s.scissor[0],y:s.scissor[1],width:s.scissor[2],height:s.scissor[3]))
   let color:[Float16]=[0,0,0,Float16(s.coverage ?? 1)]
   e.setVertexBytes(color,length:8,index:0)
   let u=bytes(s.uniform);u.withUnsafeBytes{e.setFragmentBytes($0.baseAddress!,length:$0.count,index:1)}
   if s.kind=="vibrant" || s.kind=="backdrop" {
    e.setFragmentTexture(previous,index:0);if s.kind=="backdrop"{e.setFragmentTexture(original,index:1)}
   }else{
    let field=d.makeTexture(descriptor:td)!
    func dist(_ x:Int)->Float16{
     let raw=Float(s.vertices[4]+(s.vertices[12]-s.vertices[4])*(Float(x)+0.5)/Float(w)-24)
     let k:Float=4*1.5286649465560913,n=max(0,(raw+k)/k),q=max(0,n*1.5286649465560913-0.5286650061607361)
     let z=Float16((q*0.6541655659675598+0.3458344340324402)-1)
     return Float16(Float16(min(0,raw+4))+Float16(k*Float(z)))
    }
    var vals=[Float16]();vals.reserveCapacity(w*h*4)
    for _ in 0..<h{for x in 0..<w{
     let dis=dist(x),fw=abs(dist(x^1)-dis),cov=Float16(max(0,min(1,Float(0.5+Float16(-Float(dis)/max(Float(fw),Float(Float16(bitPattern:0x068e))))))))
     vals += [dis,Float16(s.prefix[4]),Float16(s.prefix[6]),Float16(cov*Float16(s.coverage ?? 1))]
    }}
    vals.withUnsafeBytes{field.replace(region:MTLRegionMake2D(0,0,w,h),mipmapLevel:0,withBytes:$0.baseAddress!,bytesPerRow:w*8)}
    e.setFragmentTexture(field,index:3);e.setFragmentSamplerState(nearest,index:0)
   }
   e.drawPrimitives(type:.triangle,vertexStart:0,vertexCount:3);e.endEncoding();cb.commit();cb.waitUntilCompleted();precondition(cb.status == .completed,String(describing:cb.error))
   try read(target).write(to:dir.appendingPathComponent("stage-\(i).bin"));continue
  }
  let resource:MTLTexture
  if let base=s.captureBase{
   resource=LPFrameCapture(d,queue,lib,target,Int16(base[0]),Int16(base[1]))
   for level in 0..<3{try read(resource,level).write(to:dir.appendingPathComponent("capture-\(i)-\(level).bin"))}
  }else{resource=src[s.source]}
  do {
   let unblended=d.makeTexture(descriptor:td)!
  let rp=MTLRenderPassDescriptor();rp.colorAttachments[0].texture=unblended;rp.colorAttachments[0].loadAction = .clear;rp.colorAttachments[0].clearColor=MTLClearColorMake(0,0,0,0);rp.colorAttachments[0].storeAction = .store
  let cb=queue.makeCommandBuffer()!,e=cb.makeRenderCommandEncoder(descriptor:rp)!
  e.setRenderPipelineState(rawPipes[s.kind=="foreground" ? "foreground" : s.bleed ? "bleed" : "background"]!)
  e.setScissorRect(MTLScissorRect(x:s.scissor[0],y:s.scissor[1],width:s.scissor[2],height:s.scissor[3]))
  e.setVertexBytes(s.vertices,length:s.vertices.count*4,index:30);e.setVertexBytes(identity,length:64,index:2);e.setVertexBytes(tm,length:16,index:3)
  let u=bytes(s.uniform),edr:[Float16]=[Float16(s.edr),0,0,0,0,0,0,0]
  u.withUnsafeBytes{e.setFragmentBytes($0.baseAddress!,length:$0.count,index:1)}
  e.setFragmentBytes(edr,length:16,index:6);e.setFragmentTexture(resource,index:3)
  e.drawIndexedPrimitives(type:.triangle,indexCount:6,indexType:.uint16,indexBuffer:index,indexBufferOffset:0)
  e.endEncoding();cb.commit();cb.waitUntilCompleted();precondition(cb.status == .completed,String(describing:cb.error))
   try read(unblended).write(to:dir.appendingPathComponent("fragment-\(i).bin"))
  }
  let rp=MTLRenderPassDescriptor();rp.colorAttachments[0].texture=target;rp.colorAttachments[0].loadAction = .load;rp.colorAttachments[0].storeAction = .store
  let cb=queue.makeCommandBuffer()!,e=cb.makeRenderCommandEncoder(descriptor:rp)!
  e.setRenderPipelineState(pipes[s.kind=="foreground" ? "foreground" : s.bleed ? "bleed" : "background"]!)
  e.setScissorRect(MTLScissorRect(x:s.scissor[0],y:s.scissor[1],width:s.scissor[2],height:s.scissor[3]))
  e.setVertexBytes(s.vertices,length:s.vertices.count*4,index:30);e.setVertexBytes(identity,length:64,index:2);e.setVertexBytes(tm,length:16,index:3)
  let u=bytes(s.uniform),edr:[Float16]=[Float16(s.edr),0,0,0,0,0,0,0]
  u.withUnsafeBytes{e.setFragmentBytes($0.baseAddress!,length:$0.count,index:1)}
  e.setFragmentBytes(edr,length:16,index:6);e.setFragmentTexture(resource,index:3)
  e.drawIndexedPrimitives(type:.triangle,indexCount:6,indexType:.uint16,indexBuffer:index,indexBufferOffset:0)
  e.endEncoding();cb.commit();cb.waitUntilCompleted();precondition(cb.status == .completed,String(describing:cb.error))
  var b=Data(count:w*h*8);b.withUnsafeMutableBytes{target.getBytes($0.baseAddress!,bytesPerRow:w*8,from:MTLRegionMake2D(0,0,w,h),mipmapLevel:0)}
  try b.write(to:dir.appendingPathComponent("stage-\(i).bin"))
 }
}
print("completed",cases.count)

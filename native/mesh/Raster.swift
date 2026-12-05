import Foundation
import Metal
struct Draw:Decodable { let indices:[UInt16];let prefix:String }
struct Case:Decodable { let name:String;let vertices:String;let draws:[Draw];let mvp:[Float];let width:Int;let height:Int;let shadow:Bool }
func bytes(_ s:String)->Data {
 precondition(s.count%2==0)
 var a=[UInt8]();var i=s.startIndex
 while i<s.endIndex { let j=s.index(i,offsetBy:2);a.append(UInt8(s[i..<j],radix:16)!);i=j }
 return Data(a)
}
let a=CommandLine.arguments
let dev=MTLCreateSystemDefaultDevice()!;precondition(dev.name=="Apple M2")
let q=dev.makeCommandQueue()!
let own=try dev.makeLibrary(URL:URL(fileURLWithPath:a[1]))
let native=try dev.makeLibrary(URL:URL(fileURLWithPath:"/System/Library/Frameworks/QuartzCore.framework/Resources/default.metallib"))
let cases=try JSONDecoder().decode([Case].self,from:Data(contentsOf:URL(fileURLWithPath:a[2])))
let dir=URL(fileURLWithPath:a[3])
let template=try Data(contentsOf:URL(fileURLWithPath:a[4]));precondition(template.count==272)
let shadowTemplate=try Data(contentsOf:URL(fileURLWithPath:a[5]));precondition(shadowTemplate.count==272)
let vd=MTLVertexDescriptor()
for (i,fmt,off) in [(0,MTLVertexFormat.float4,0),(1,.float2,16),(2,.float2,24)] {
 vd.attributes[i].format=fmt;vd.attributes[i].offset=off;vd.attributes[i].bufferIndex=30
}
vd.layouts[30].stride=32
func additive(_ c:MTLRenderPipelineColorAttachmentDescriptor){
 c.isBlendingEnabled=true;c.sourceRGBBlendFactor = .one;c.destinationRGBBlendFactor = .one
 c.sourceAlphaBlendFactor = .one;c.destinationAlphaBlendFactor = .one
}
func pipeline(_ v:MTLFunction,_ f:MTLFunction,_ formats:[MTLPixelFormat],_ samples:Int, _ additiveIndex:Int?)->MTLRenderPipelineState{
 let p=MTLRenderPipelineDescriptor();p.vertexFunction=v;p.fragmentFunction=f;p.vertexDescriptor=vd;p.rasterSampleCount=samples
 for (i,fmt) in formats.enumerated(){p.colorAttachments[i].pixelFormat=fmt}
 if let i=additiveIndex{additive(p.colorAttachments[i]!)}
 return try! dev.makeRenderPipelineState(descriptor:p)
}
let pv=pipeline(own.makeFunction(name:"owned_vertex")!,own.makeFunction(name:"owned_varyings")!,[.rgba32Float,.rgba32Float,.r16Float,.rgba32Float],1,2)
let v=native.makeFunction(name:"sdf_filter_vert_lph")!
let p1=pipeline(v,own.makeFunction(name:"coverage_only")!,[.r16Float],1,0)
let p4=pipeline(v,own.makeFunction(name:"coverage_only")!,[.r16Float],4,0)
let owned4=pipeline(own.makeFunction(name:"owned_vertex")!,own.makeFunction(name:"coverage_only")!,[.r16Float],4,0)
let glass=pipeline(v,native.makeFunction(name:"glass_background_sdf_no_bleed_lph")!,[.rgba16Float],1,nil)
let tm:[Float]=[1,0,0,1]
func texture(_ w:Int,_ h:Int,_ fmt:MTLPixelFormat,_ samples:Int=1)->MTLTexture{
 let td=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:fmt,width:w,height:h,mipmapped:false)
 td.usage = [.renderTarget];td.storageMode = samples==1 ? .shared:.private
 td.sampleCount=samples;if samples>1{td.textureType = .type2DMultisample}
 return dev.makeTexture(descriptor:td)!
}
func write(_ t:MTLTexture,_ name:String,_ bpp:Int)throws{
 var data=Data(count:t.width*t.height*bpp)
 data.withUnsafeMutableBytes{p in t.getBytes(p.baseAddress!,bytesPerRow:t.width*bpp,from:MTLRegionMake2D(0,0,t.width,t.height),mipmapLevel:0)}
 try data.write(to:dir.appendingPathComponent(name))
}
func run(_ c:Case,_ suffix:String,_ ps:MTLRenderPipelineState,_ formats:[MTLPixelFormat],_ sample:Int,_ nativeGlass:Bool=false,_ seed:Int=0)throws {
 let data=bytes(c.vertices);precondition(data.count%32==0)
 let vb=data.withUnsafeBytes{dev.makeBuffer(bytes:$0.baseAddress!,length:$0.count,options:.storageModeShared)!}
 let rp=MTLRenderPassDescriptor();var outputs=[MTLTexture]()
 for (i,fmt) in formats.enumerated(){
  let out=texture(c.width,c.height,fmt);outputs.append(out)
  let r=rp.colorAttachments[i]!;r.texture=sample==1 ? out:texture(c.width,c.height,fmt,sample)
  r.loadAction = .clear;r.clearColor=MTLClearColorMake(0,0,0,0)
  r.storeAction=sample==1 ? .store:.multisampleResolve
  if sample>1{r.resolveTexture=out}
 }
 let cb=q.makeCommandBuffer()!,e=cb.makeRenderCommandEncoder(descriptor:rp)!
 e.setRenderPipelineState(ps);e.setCullMode(.none);e.setFrontFacing(.counterClockwise)
 e.setViewport(MTLViewport(originX:0,originY:0,width:Double(c.width),height:Double(c.height),znear:0,zfar:1))
 e.setVertexBuffer(vb,offset:0,index:30)
 e.setVertexBytes(c.mvp,length:64,index:2);e.setVertexBytes(tm,length:16,index:3)
 var src:MTLTexture?=nil
 if nativeGlass{
  let td=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba16Float,width:16,height:16,mipmapped:true)
  td.usage = [.shaderRead];td.storageMode = .shared;src=dev.makeTexture(descriptor:td)!
  let col:[Float16]=seed==0 ? [0.25,0.5,0.75,1]:[0.75,0.125,0.375,1]
  for l in 0..<src!.mipmapLevelCount{let n=max(1,16>>l);let pix=Array(repeating:col,count:n*n).flatMap{$0};src!.replace(region:MTLRegionMake2D(0,0,n,n),mipmapLevel:l,withBytes:pix,bytesPerRow:n*8)}
  e.setFragmentTexture(src,index:3);let edr:[Float16]=[1,0,0,0,0,0,0,0];e.setFragmentBytes(edr,length:16,index:6)
 }
 for draw in c.draws{
  precondition(draw.indices.allSatisfy{Int($0)<data.count/32} && draw.indices.count%3==0)
  let ib=draw.indices.withUnsafeBytes{dev.makeBuffer(bytes:$0.baseAddress!,length:$0.count,options:.storageModeShared)!}
  if nativeGlass{
   var u=c.shadow ? shadowTemplate:template;let prefix=bytes(draw.prefix);precondition(prefix.count==48);u.replaceSubrange(0..<48,with:prefix)
   u.withUnsafeBytes{e.setFragmentBytes($0.baseAddress!,length:272,index:1)}
  }
  e.drawIndexedPrimitives(type:.triangle,indexCount:draw.indices.count,indexType:.uint16,indexBuffer:ib,indexBufferOffset:0)
 }
 e.endEncoding();cb.commit();cb.waitUntilCompleted()
 precondition(cb.status == .completed,"command failed \(String(describing:cb.error))")
 for (i,t) in outputs.enumerated(){let bpp=formats[i] == .rgba32Float ? 16:formats[i] == .rgba16Float ? 8:2;try write(t,c.name+"-"+suffix+"-\(i).bin",bpp)}
 print("completed",c.name,suffix,cb.status.rawValue)
}
let s1=dev.getDefaultSamplePositions(sampleCount:1)
let s4=dev.getDefaultSamplePositions(sampleCount:4)
let positions=["1":s1.map{[$0.x,$0.y]},"4":s4.map{[$0.x,$0.y]}]
try JSONSerialization.data(withJSONObject:positions,options:[.sortedKeys]).write(to:dir.appendingPathComponent("samples.json"))
for c in cases {
 try run(c,"owned",pv,[.rgba32Float,.rgba32Float,.r16Float,.rgba32Float],1)
 try run(c,"native1",p1,[.r16Float],1)
 try run(c,"native4",p4,[.r16Float],4)
 try run(c,"owned4",owned4,[.r16Float],4)
 if c.name.hasPrefix("mesh") {
  for seed in 0...1 {try run(c,"glass\(seed)",glass,[.rgba16Float],1,true,seed)}
 }
}

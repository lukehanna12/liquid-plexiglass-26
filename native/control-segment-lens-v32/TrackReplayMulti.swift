import Foundation
import Metal
let d=MTLCreateSystemDefaultDevice()!,q=d.makeCommandQueue()!
let lib=try d.makeLibrary(URL:URL(fileURLWithPath:"/System/Library/Frameworks/QuartzCore.framework/Resources/default.metallib"))
let vertex=lib.makeFunction(name:"sdf_filter_vert_lph")!,fragment=lib.makeFunction(name:"glass_background_sdf_no_bleed_lph")!
let diagnostic=try d.makeLibrary(source:"""
#include <metal_stdlib>
using namespace metal;
struct In {float4 pos [[position]];float2 sdf_uv;float2 src_uv;};
fragment float4 interpolants(In in [[stage_in]]){return float4(in.sdf_uv,in.src_uv);}
""",options:nil)
let obj=try JSONSerialization.jsonObject(with:Data(contentsOf:URL(fileURLWithPath:"replay.json"))) as! [String:Any]
let w=521,h=200,region=MTLRegionMake2D(0,0,w,h)
func read(_ k:String)throws->Data{try Data(contentsOf:URL(fileURLWithPath:obj[k] as! String))}
func texture(_ w:Int,_ h:Int,_ format:MTLPixelFormat,_ mip:Bool=false)->MTLTexture{let td=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:format,width:w,height:h,mipmapped:mip);td.mipmapLevelCount=mip ? 2:1;td.storageMode = .shared;td.usage=[.shaderRead,.renderTarget];return d.makeTexture(descriptor:td)!}
func upload(_ t:MTLTexture,_ data:Data,_ level:Int=0){let w=t.width>>level,h=t.height>>level;data.withUnsafeBytes{t.replace(region:MTLRegionMake2D(0,0,w,h),mipmapLevel:level,withBytes:$0.baseAddress!,bytesPerRow:w*8)}}
let size=obj["sourceSize"] as! [Int];let src=texture(size[0],size[1],.rgba16Float,true);upload(src,try read("base"));upload(src,try read("mip"),1)
let vd=MTLVertexDescriptor()
for (i,fmt,off) in [(0,MTLVertexFormat.float4,0),(1,.float2,16),(2,.float2,24),(3,.half4,32)]{vd.attributes[i].format=fmt;vd.attributes[i].offset=off;vd.attributes[i].bufferIndex=1};vd.layouts[1].stride=48
func pipeline(_ f:MTLFunction,_ format:MTLPixelFormat,_ blend:Bool)throws->MTLRenderPipelineState{let p=MTLRenderPipelineDescriptor();p.vertexFunction=vertex;p.fragmentFunction=f;p.vertexDescriptor=vd;p.colorAttachments[0].pixelFormat=format
if blend{let a=p.colorAttachments[0]!;a.isBlendingEnabled=true;a.sourceRGBBlendFactor = .one;a.destinationRGBBlendFactor = .oneMinusSourceAlpha;a.sourceAlphaBlendFactor = .one;a.destinationAlphaBlendFactor = .oneMinusSourceAlpha}
return try d.makeRenderPipelineState(descriptor:p)}
let pipe=try pipeline(fragment,.rgba16Float,true),unblend=try pipeline(fragment,.rgba16Float,false),ipipe=try pipeline(diagnostic.makeFunction(name:"interpolants")!,.rgba32Float,false)
let dest=texture(w,h,.rgba16Float);upload(dest,try read("root"))
let draws=obj["draws"] as! [[String:Any]],sc=obj["scissor"] as! [Int]
func draw(_ e:MTLRenderCommandEncoder,_ a:[String:Any],_ optical:Bool){
 func b(_ k:String)->Data{Data(base64Encoded:a[k] as! String)!}
 for (k,n) in [("vertices",1),("projection",2),("transform",3)]{b(k).withUnsafeBytes{e.setVertexBytes($0.baseAddress!,length:$0.count,index:n)}}
 if optical{
  var bind=b("binding");bind.append(Data(repeating:0,count:8));bind.withUnsafeBytes{e.setFragmentBytes($0.baseAddress!,length:$0.count,index:1)}
  b("edr").withUnsafeBytes{e.setFragmentBytes($0.baseAddress!,length:$0.count,index:6)};e.setFragmentTexture(src,index:3)
 }
 if a["indices"] is String{let ids=b("indices"),ib=ids.withUnsafeBytes{d.makeBuffer(bytes:$0.baseAddress!,length:$0.count,options:.storageModeShared)!};e.drawIndexedPrimitives(type:.triangle,indexCount:ids.count/2,indexType:.uint16,indexBuffer:ib,indexBufferOffset:0)}
 else{e.drawPrimitives(type:.triangle,vertexStart:0,vertexCount:a["count"] as! Int)}
}
func render(_ target:MTLTexture,_ p:MTLRenderPipelineState,_ a:[String:Any],_ optical:Bool,_ clear:Bool)throws{
 let rp=MTLRenderPassDescriptor();rp.colorAttachments[0].texture=target;rp.colorAttachments[0].loadAction=clear ? .clear:.load;rp.colorAttachments[0].clearColor=MTLClearColorMake(0,0,0,0);rp.colorAttachments[0].storeAction = .store
 let cb=q.makeCommandBuffer()!,e=cb.makeRenderCommandEncoder(descriptor:rp)!;e.setRenderPipelineState(p);e.setScissorRect(MTLScissorRect(x:sc[0],y:sc[1],width:sc[2],height:sc[3]));draw(e,a,optical);e.endEncoding();cb.commit();cb.waitUntilCompleted();guard cb.status == .completed else{throw cb.error!}
}
func save(_ t:MTLTexture,_ name:String)throws->Data{let bpp=t.pixelFormat == .rgba32Float ? 16:8;var a=Data(count:w*h*bpp);a.withUnsafeMutableBytes{t.getBytes($0.baseAddress!,bytesPerRow:w*bpp,from:region,mipmapLevel:0)};try a.write(to:URL(fileURLWithPath:name));return a}
for (i,a) in draws.enumerated(){
 try render(dest,pipe,a,true,false);_ = try save(dest,"native-stage-\(i).bin")
 let srcOut=texture(w,h,.rgba16Float);try render(srcOut,unblend,a,true,true);_ = try save(srcOut,"native-source-\(i).bin")
 let uvOut=texture(w,h,.rgba32Float);try render(uvOut,ipipe,a,false,true);_ = try save(uvOut,"interpolants-\(i).bin")
}
let actual=try save(dest,"native-replay.bin"),expected=try read("expected")
let aa=actual.withUnsafeBytes{Array($0.bindMemory(to:UInt16.self))},bb=expected.withUnsafeBytes{Array($0.bindMemory(to:UInt16.self))}
print("native replay words",aa.count,"differences",zip(aa,bb).filter{$0 != $1}.count)

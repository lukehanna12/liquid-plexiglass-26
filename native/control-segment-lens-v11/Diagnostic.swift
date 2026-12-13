import Foundation
import Metal
let d=MTLCreateSystemDefaultDevice()!,q=d.makeCommandQueue()!
let lib=try d.makeLibrary(URL:URL(fileURLWithPath:"/System/Library/Frameworks/QuartzCore.framework/Resources/default.metallib"))
let authored=try d.makeLibrary(source:"""
#include <metal_stdlib>
using namespace metal;
struct In { float4 position [[position]]; float2 texcoord0; float2 texcoord1; };
struct U { float4 mat; float2 clampUV; float2 offset; };
fragment float4 coords(In i [[stage_in]]) { return float4(i.texcoord0,i.texcoord1); }
fragment float4 sampledField(In i [[stage_in]], texture2d<half> field [[texture(4)]]) {
 constexpr sampler s(coord::normalized, address::clamp_to_edge, filter::linear);
 return float4(field.sample(s,i.texcoord1));
}
fragment float4 warped(In i [[stage_in]], texture2d<half> field [[texture(4)]], constant U &u [[buffer(1)]]) {
 constexpr sampler s(coord::normalized, address::clamp_to_edge, filter::linear);
 half4 f=field.sample(s,i.texcoord1);
 float2 delta=float2(f.xy)-u.offset;
 float2 uv=min(u.clampUV,i.texcoord0+float2(dot(delta,u.mat.xy),dot(delta,u.mat.zw)));
 return float4(uv, float(f.z), 1);
}
fragment float4 sampledSource(In i [[stage_in]], texture2d<half> src [[texture(3)]], texture2d<half> field [[texture(4)]], constant U &u [[buffer(1)]]) {
 constexpr sampler s(coord::normalized, address::clamp_to_edge, filter::linear);
 half4 f=field.sample(s,i.texcoord1);
 float2 delta=float2(f.xy)-u.offset;
 float2 uv=min(u.clampUV,i.texcoord0+float2(dot(delta,u.mat.xy),dot(delta,u.mat.zw)));
 return float4(src.sample(s,uv));
}
""",options:nil)
let cases=try JSONSerialization.jsonObject(with:Data(contentsOf:URL(fileURLWithPath:"cases.json"))) as! [[String:Any]]
func texture(_ w:Int,_ h:Int,_ raw:Data?) -> MTLTexture {
 let td=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba16Float,width:w,height:h,mipmapped:false)
 td.storageMode = .shared;td.usage=[.renderTarget,.shaderRead]
 let t=d.makeTexture(descriptor:td)!
 if let raw=raw{raw.withUnsafeBytes{t.replace(region:MTLRegionMake2D(0,0,w,h),mipmapLevel:0,withBytes:$0.baseAddress!,bytesPerRow:w*8)}}
 return t
}
func file(_ name:String)throws->Data{try Data(contentsOf:URL(fileURLWithPath:name))}
for c in cases{
 let enc=c["enc"] as! Int,w=c["width"] as! Int,h=c["height"] as! Int
 let exp=try file(c["expected"] as! String), name=c["name"] as! String, blend=c["blend"] as! Bool
 let dest=blend ? try file(c["destination"] as! String):nil
 func input(_ key:String)throws->MTLTexture{let m=c[key] as! [String:Any];return texture(m["width"] as! Int,m["height"] as! Int,try file(m["file"] as! String))}
 let src=try input("source"),field=try input("field")
 func b(_ k:String)->Data{Data(base64Encoded:c[k] as! String)!}
 let vd=MTLVertexDescriptor();for (i,f,o) in [(0,MTLVertexFormat.float4,0),(1,.float2,16),(2,.float2,24)]{vd.attributes[i].format=f;vd.attributes[i].offset=o;vd.attributes[i].bufferIndex=1};vd.layouts[1].stride=48
 let idx=b("indices"),ib=idx.withUnsafeBytes{d.makeBuffer(bytes:$0.baseAddress!,length:$0.count,options:.storageModeShared)!}
 for mode in ["coords","sampledField","warped","sampledSource"]{
  let pd=MTLRenderPipelineDescriptor();pd.vertexFunction=lib.makeFunction(name:"variable_blur_vert_lph")!
  pd.fragmentFunction=authored.makeFunction(name:mode)!
  pd.vertexDescriptor=vd;let attachment=pd.colorAttachments[0]!;attachment.pixelFormat = .rgba32Float
  if false{attachment.isBlendingEnabled=true;attachment.sourceRGBBlendFactor = .one;attachment.destinationRGBBlendFactor = .oneMinusSourceAlpha;attachment.sourceAlphaBlendFactor = .one;attachment.destinationAlphaBlendFactor = .oneMinusSourceAlpha}
  let p=try d.makeRenderPipelineState(descriptor:pd)
  let td=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba32Float,width:w,height:h,mipmapped:false);td.storageMode = .shared;td.usage=[.renderTarget,.shaderRead];let t=d.makeTexture(descriptor:td)!,rp=MTLRenderPassDescriptor();rp.colorAttachments[0].texture=t;rp.colorAttachments[0].loadAction = .clear;rp.colorAttachments[0].clearColor=MTLClearColorMake(0,0,0,0);rp.colorAttachments[0].storeAction = .store
  let cb=q.makeCommandBuffer()!,e=cb.makeRenderCommandEncoder(descriptor:rp)!
  e.setRenderPipelineState(p)
  let v=c["viewport"] as! [Double],s=c["scissor"] as! [Int]
  e.setViewport(MTLViewport(originX:v[0],originY:v[1],width:v[2],height:v[3],znear:v[4],zfar:v[5]))
  e.setScissorRect(MTLScissorRect(x:s[0],y:s[1],width:s[2],height:s[3]))
  for i in 1...3{b("vertex/\(i)").withUnsafeBytes{e.setVertexBytes($0.baseAddress!,length:$0.count,index:i)}}
  for i in [1,6]{b("fragment/\(i)").withUnsafeBytes{e.setFragmentBytes($0.baseAddress!,length:$0.count,index:i)}}
  e.setFragmentTexture(src,index:3);e.setFragmentTexture(field,index:4)
  e.drawIndexedPrimitives(type:.triangle,indexCount:idx.count/2,indexType:.uint16,indexBuffer:ib,indexBufferOffset:0)
  e.endEncoding();cb.commit();cb.waitUntilCompleted();precondition(cb.status == .completed,String(describing:cb.error))
  var data=Data(count:w*h*16);data.withUnsafeMutableBytes{t.getBytes($0.baseAddress!,bytesPerRow:w*16,from:MTLRegionMake2D(0,0,w,h),mipmapLevel:0)}
  try data.write(to:URL(fileURLWithPath:"replay-\(name)-\(mode).bin"))
  print(name,mode,data.count)
 }
}

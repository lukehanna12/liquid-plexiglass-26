import Foundation
import Metal
let d=MTLCreateSystemDefaultDevice()!,q=d.makeCommandQueue()!
let lib=try d.makeLibrary(source:"""
#include <metal_stdlib>
using namespace metal;
struct In {float4 position [[attribute(0)]];float2 tex [[attribute(1)]];float2 circle [[attribute(2)]];half4 color [[attribute(3)]];};
struct Out {float4 position [[position]];float2 tex [[center_no_perspective]];float2 circle [[center_no_perspective]];half4 color [[center_no_perspective]];};
vertex Out vert(In in [[stage_in]],constant float4x4 &m [[buffer(2)]],constant float4 *t [[buffer(3)]]) {
 return {m*in.position, fma(in.tex,t[0].xy,t[0].zw),fma(in.circle,t[1].xy,t[1].zw),in.color};
}
half coverage(float2 uv){float len=fast::sqrt(dot(uv,uv));return half(saturate((1-len)/max(fwidth(len),.0001f)+.5f));}
fragment half4 composite(Out in [[stage_in]], texture2d<half> tex [[texture(3)]],constant float4 &bounds [[buffer(1)]]) {
 constexpr sampler s(coord::normalized,address::clamp_to_edge,filter::linear);
 return tex.sample(s,clamp(in.tex,bounds.xy,bounds.zw))*in.color*coverage(in.circle);
}
fragment float4 deriv(Out in [[stage_in]]) {float l=fast::sqrt(dot(in.circle,in.circle));return float4(l,dfdx(l),dfdy(l),fwidth(l));}
fragment float4 coord(Out in [[stage_in]]) {return float4(in.circle,dfdx(in.circle.x),dfdy(in.circle.y));}
fragment float4 mask(Out in [[stage_in]]) {return float4(float(coverage(in.circle)));}
fragment half4 sampleSource(Out in [[stage_in]],texture2d<half> tex [[texture(3)]],constant float4 &bounds [[buffer(1)]]) {constexpr sampler s(coord::normalized,address::clamp_to_edge,filter::linear);return tex.sample(s,clamp(in.tex,bounds.xy,bounds.zw));}
""",options:nil)
let vd=MTLVertexDescriptor()
for (i,fmt,off) in [(0,MTLVertexFormat.float4,0),(1,.float2,16),(2,.float2,24),(3,.half4,32)]{vd.attributes[i].format=fmt;vd.attributes[i].offset=off;vd.attributes[i].bufferIndex=1};vd.layouts[1].stride=48
let rows=try JSONSerialization.jsonObject(with:Data(contentsOf:URL(fileURLWithPath:"cases.json"))) as! [[String:Any]]
for c in rows {
 let name=c["name"] as! String,size=c["size"] as! [Int],srcSize=c["sourceSize"] as! [Int],sc=c["scissor"] as! [Int],w=size[0],h=size[1]
 func raw(_ k:String)throws->Data{try Data(contentsOf:URL(fileURLWithPath:c[k] as! String))}
 func b(_ k:String)->Data{Data(base64Encoded:c[k] as! String)!}
 func texture(_ a:[Int],_ data:Data?) -> MTLTexture{let td=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba16Float,width:a[0],height:a[1],mipmapped:false);td.storageMode = .shared;td.usage=[.shaderRead,.renderTarget];let t=d.makeTexture(descriptor:td)!;if let data=data{data.withUnsafeBytes{t.replace(region:MTLRegionMake2D(0,0,a[0],a[1]),mipmapLevel:0,withBytes:$0.baseAddress!,bytesPerRow:a[0]*8)}};return t}
 let source=texture(srcSize,try raw("source")),before=try raw("before"),expected=try raw("after"),idx=b("indices"),ib=idx.withUnsafeBytes{d.makeBuffer(bytes:$0.baseAddress!,length:$0.count,options:.storageModeShared)!}
 for mode in ["deriv","coord","mask"]{
  let td=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba32Float,width:w,height:h,mipmapped:false);td.storageMode = .shared;td.usage=[.renderTarget];let target=d.makeTexture(descriptor:td)!,pd=MTLRenderPipelineDescriptor();pd.vertexFunction=lib.makeFunction(name:"vert");pd.fragmentFunction=lib.makeFunction(name:mode);pd.vertexDescriptor=vd;pd.colorAttachments[0].pixelFormat = .rgba32Float
  if mode=="composite"{let a=pd.colorAttachments[0]!;a.isBlendingEnabled=true;a.sourceRGBBlendFactor = .one;a.destinationRGBBlendFactor = .oneMinusSourceAlpha;a.sourceAlphaBlendFactor = .one;a.destinationAlphaBlendFactor = .oneMinusSourceAlpha}
  let p=try d.makeRenderPipelineState(descriptor:pd),rp=MTLRenderPassDescriptor();rp.colorAttachments[0].texture=target;rp.colorAttachments[0].loadAction=mode=="composite" ? .load:.clear;rp.colorAttachments[0].clearColor=MTLClearColorMake(0,0,0,0);rp.colorAttachments[0].storeAction = .store
  let cb=q.makeCommandBuffer()!,e=cb.makeRenderCommandEncoder(descriptor:rp)!;e.setRenderPipelineState(p);e.setScissorRect(MTLScissorRect(x:sc[0],y:sc[1],width:sc[2],height:sc[3]))
  for (key,n) in [("vertices",1),("projection",2),("tex",3)]{b(key).withUnsafeBytes{e.setVertexBytes($0.baseAddress!,length:$0.count,index:n)}}
  if mode == "composite"{e.setFragmentTexture(source,index:3);b("clamp").withUnsafeBytes{e.setFragmentBytes($0.baseAddress!,length:$0.count,index:1)}}
  e.drawIndexedPrimitives(type:.triangle,indexCount:idx.count/2,indexType:.uint16,indexBuffer:ib,indexBufferOffset:0);e.endEncoding();cb.commit();cb.waitUntilCompleted();precondition(cb.status == .completed,String(describing:cb.error))
  var data=Data(count:w*h*16);data.withUnsafeMutableBytes{target.getBytes($0.baseAddress!,bytesPerRow:w*16,from:MTLRegionMake2D(0,0,w,h),mipmapLevel:0)};try data.write(to:URL(fileURLWithPath:name+"-diagnostic-"+mode+".bin"))
  if mode=="composite"{let a=data.withUnsafeBytes{Array($0.bindMemory(to:UInt16.self))},b=expected.withUnsafeBytes{Array($0.bindMemory(to:UInt16.self))};print(name,zip(a,b).filter{$0 != $1}.count,a.count)}
 }
}

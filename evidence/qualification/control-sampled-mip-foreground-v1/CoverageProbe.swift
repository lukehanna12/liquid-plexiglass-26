// Explicit owned Metal diagnostic, no compositor argument or external memory access.
import Foundation
import Metal
let dev=MTLCreateSystemDefaultDevice()!;precondition(dev.name=="Apple M2")
let q=dev.makeCommandQueue()!,lib=try dev.makeLibrary(URL:URL(fileURLWithPath:"/System/Library/Frameworks/QuartzCore.framework/Resources/default.metallib"))
let vd=MTLVertexDescriptor()
for (i,fmt,off) in [(0,MTLVertexFormat.float4,0),(1,.float2,16),(2,.float2,24)] {vd.attributes[i].format=fmt;vd.attributes[i].offset=off;vd.attributes[i].bufferIndex=30}
vd.layouts[30].stride=32
let srcCode="""
#include <metal_stdlib>
using namespace metal;
struct V { float4 position [[position]]; float2 texcoord0; float2 texcoord1; };
fragment float4 uv_probe(V v [[stage_in]]) { return float4(v.texcoord0,v.texcoord1); }
fragment float4 geometry_probe(V v [[stage_in]],texture2d<half> sdf [[texture(4)]]) {
 constexpr sampler s(coord::normalized,address::clamp_to_edge,filter::linear);
 half4 g=sdf.sample(s,v.texcoord1);
 float d=float(g.r);
 float width=max(fwidth(d),0.0001f);
 float coverage=saturate(0.5f-d/width);
 half alpha=half(float(g.a)*(1.0f/7.0f)*coverage*7.0f);
 float t=saturate(fma(d,1.0f/7.0f,8.0f/7.0f));
 half attenuation=half(1.0f-mix(0.125f,0.75f,t));
 return float4(coverage,float(alpha),float(attenuation),float(alpha*attenuation));
}
"""
let owned=try dev.makeLibrary(source:srcCode,options:nil)
let pd=MTLRenderPipelineDescriptor();pd.vertexDescriptor=vd;pd.vertexFunction=lib.makeFunction(name:"variable_blur_vert_lph");pd.fragmentFunction=owned.makeFunction(name:"uv_probe");pd.colorAttachments[0].pixelFormat = .rgba32Float
let pipe=try dev.makeRenderPipelineState(descriptor:pd)
pd.fragmentFunction=owned.makeFunction(name:"geometry_probe");let geomPipe=try dev.makeRenderPipelineState(descriptor:pd)
let ident:[Float]=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],tm:[Float]=[1,1,0,0,1,1,0,0]
let verts:[Float]=[-1,1,0,1,0,0,0,0, 1,1,0,1,1,0,1,0, 1,-1,0,1,1,1,1,1, -1,-1,0,1,0,1,0,1]
let idx:[UInt16]=[0,1,2,2,3,0]
let ib=idx.withUnsafeBytes{dev.makeBuffer(bytes:$0.baseAddress!,length:$0.count,options:.storageModeShared)!}
struct Case:Decodable{let name:String;let width:Int;let height:Int;let words:[UInt16];let source:[[UInt16]];let foreground:Bool;let uniform:[UInt8];let bleed:Bool;let edr:Float;let sourceWidth:Int;let sourceHeight:Int}
let args=CommandLine.arguments, cases=try JSONDecoder().decode([Case].self,from:Data(contentsOf:URL(fileURLWithPath:args[1]))),dir=URL(fileURLWithPath:args[2])
try FileManager.default.createDirectory(at:dir,withIntermediateDirectories:true)
func tex(_ w:Int,_ h:Int,_ data:[UInt16]?,_ usage:MTLTextureUsage)->MTLTexture{
 let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba16Float,width:w,height:h,mipmapped:false);d.storageMode = .shared;d.usage=usage
 let t=dev.makeTexture(descriptor:d)!
 if let data{precondition(data.count==w*h*4);data.withUnsafeBytes{t.replace(region:MTLRegionMake2D(0,0,w,h),mipmapLevel:0,withBytes:$0.baseAddress!,bytesPerRow:w*8)}}
 return t
}
for c in cases{
 precondition(c.uniform.count==(c.foreground ? 80 : 224))
 let geom=tex(c.width,c.height,c.words,.shaderRead)
 let od=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba32Float,width:c.width,height:c.height,mipmapped:false);od.storageMode = .shared;od.usage = .renderTarget
 let out=dev.makeTexture(descriptor:od)!
 let td=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba16Float,width:c.sourceWidth,height:c.sourceHeight,mipmapped:c.source.count>1);td.mipmapLevelCount=c.source.count;td.storageMode = .shared;td.usage = .shaderRead
 let src=dev.makeTexture(descriptor:td)!
 for i in 0..<c.source.count {
  let w=max(1,c.sourceWidth>>i),h=max(1,c.sourceHeight>>i);precondition(c.source[i].count==w*h*4)
  c.source[i].withUnsafeBytes{src.replace(region:MTLRegionMake2D(0,0,w,h),mipmapLevel:i,withBytes:$0.baseAddress!,bytesPerRow:w*8)}
 }
 let rp=MTLRenderPassDescriptor();rp.colorAttachments[0].texture=out;rp.colorAttachments[0].loadAction = .clear;rp.colorAttachments[0].clearColor=MTLClearColorMake(0,0,0,0);rp.colorAttachments[0].storeAction = .store
 let cb=q.makeCommandBuffer()!,e=cb.makeRenderCommandEncoder(descriptor:rp)!
 e.setRenderPipelineState(args[3]=="uv" ? pipe : geomPipe);e.setVertexBytes(verts,length:verts.count*4,index:30);e.setVertexBytes(ident,length:64,index:2);e.setVertexBytes(tm,length:32,index:3)
 c.uniform.withUnsafeBytes{e.setFragmentBytes($0.baseAddress!,length:$0.count,index:1)}
 let edr:[Float16]=[Float16(c.edr),0,0,0,0,0,0,0];e.setFragmentBytes(edr,length:16,index:6)
 e.setFragmentTexture(src,index:3);e.setFragmentTexture(geom,index:4)
 e.drawIndexedPrimitives(type:.triangle,indexCount:6,indexType:.uint16,indexBuffer:ib,indexBufferOffset:0);e.endEncoding();cb.commit();cb.waitUntilCompleted();precondition(cb.status == .completed,String(describing:cb.error))
 var raw=Data(count:c.width*c.height*16);raw.withUnsafeMutableBytes{out.getBytes($0.baseAddress!,bytesPerRow:c.width*16,from:MTLRegionMake2D(0,0,c.width,c.height),mipmapLevel:0)}
 try raw.write(to:dir.appendingPathComponent(c.name+".bin"))
}
print("completed",cases.count)

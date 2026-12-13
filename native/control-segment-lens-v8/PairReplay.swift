import Foundation
import Metal
let d=MTLCreateSystemDefaultDevice()!,q=d.makeCommandQueue()!
let library=try d.makeLibrary(source:"""
#include <metal_stdlib>
using namespace metal;
struct V {float4 position [[position]];};
vertex V full(uint i [[vertex_id]]) {return {float4(float2(i==1?3:-1,i==2?3:-1),0,1)};}
fragment half4 pair(V i [[stage_in]], constant half4 *src [[buffer(0)]],constant half *phase [[buffer(1)]]) {
 half4 v=src[uint(i.position.x)];half p=phase[uint(i.position.x)];return v*((half(1)-p)/(half(1)-p*v.a));
}
""",options:nil)
let pd=MTLRenderPipelineDescriptor();pd.vertexFunction=library.makeFunction(name:"full");pd.fragmentFunction=library.makeFunction(name:"pair");pd.colorAttachments[0].pixelFormat = .rgba16Float;let pipe=try d.makeRenderPipelineState(descriptor:pd)
func parse(_ s:Substring)->[UInt16] {let a=Array(s);return stride(from:0,to:a.count,by:4).map{UInt16(String(a[$0..<$0+4]),radix:16)!}}
for name in ["pair-probe.tsv","pair-holdout.tsv","pair-threshold.tsv"] {
 let lines=try String(contentsOfFile:name,encoding:.utf8).split(separator:"\n").map{$0.split(separator:" ")}
 let baseline=try String(contentsOfFile:name=="pair-threshold.tsv" ? "pair-probe.tsv":name,encoding:.utf8).split(separator:"\n").map{$0.split(separator:" ")}
 var base=[Int:[[UInt16]]]()
 for r in baseline where Double(r[1])==0{base[Int(r[0])!]=r.dropFirst(2).map(parse)}
 var inputs=[UInt16](),phases=[UInt16](),expected=[UInt16]()
 for r in lines {
  let c=Int(r[0])!,p=Double(r[1])!
  if p>=0.9985 {continue}
  for (src,want) in zip(base[c]!,r.dropFirst(2).map(parse)){
   inputs += src;phases.append(Float16(p).bitPattern);expected += want
  }
 }
 let w=phases.count
 let td=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba16Float,width:w,height:1,mipmapped:false);td.storageMode = .shared;td.usage=[.renderTarget,.shaderRead];let tex=d.makeTexture(descriptor:td)!
 let rp=MTLRenderPassDescriptor();rp.colorAttachments[0].texture=tex;rp.colorAttachments[0].loadAction = .clear;rp.colorAttachments[0].storeAction = .store
 let cb=q.makeCommandBuffer()!,e=cb.makeRenderCommandEncoder(descriptor:rp)!;e.setRenderPipelineState(pipe)
 inputs.withUnsafeBytes{e.setFragmentBytes($0.baseAddress!,length:$0.count,index:0)}
 phases.withUnsafeBytes{e.setFragmentBytes($0.baseAddress!,length:$0.count,index:1)}
 e.drawPrimitives(type:.triangle,vertexStart:0,vertexCount:3);e.endEncoding();cb.commit();cb.waitUntilCompleted();precondition(cb.status == .completed)
 var raw=[UInt16](repeating:0,count:w*4);raw.withUnsafeMutableBytes{tex.getBytes($0.baseAddress!,bytesPerRow:w*8,from:MTLRegionMake2D(0,0,w,1),mipmapLevel:0)}
 var max:Float=0;var mismatch=0
 for i in raw.indices where raw[i] != expected[i] {mismatch += 1;max=Swift.max(max,abs(Float(Float16(bitPattern:raw[i]))-Float(Float16(bitPattern:expected[i]))))}
 print(name,raw.count-mismatch,raw.count,max)
 var out=""
 for i in 0..<w {out += "\(phases[i])\t"+inputs[i*4..<i*4+4].map(String.init).joined(separator:"\t")+"\t"+raw[i*4..<i*4+4].map(String.init).joined(separator:"\t")+"\t"+expected[i*4..<i*4+4].map(String.init).joined(separator:"\t")+"\n"}
 try out.write(toFile:name+".replay.tsv",atomically:true,encoding:.utf8)
}

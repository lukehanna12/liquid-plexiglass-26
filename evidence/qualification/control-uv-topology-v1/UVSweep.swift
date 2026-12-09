import Foundation
import Metal
let dev=MTLCreateSystemDefaultDevice()!,q=dev.makeCommandQueue()!
precondition(dev.name=="Apple M2")
let lib=try dev.makeLibrary(URL:URL(fileURLWithPath:"/System/Library/Frameworks/QuartzCore.framework/Resources/default.metallib"))
let src="""
#include <metal_stdlib>
using namespace metal;
struct V { float4 position [[position]]; float2 texcoord0; float2 texcoord1; };
fragment float4 uv(V v [[stage_in]]) {return float4(v.texcoord0,v.texcoord1);}
fragment float4 deriv(V v [[stage_in]]) {return float4(dfdx(v.texcoord0),dfdy(v.texcoord0));}
"""
let owned=try dev.makeLibrary(source:src,options:nil)
let vd=MTLVertexDescriptor()
for (i,fmt,off) in [(0,MTLVertexFormat.float4,0),(1,.float2,16),(2,.float2,24)] {vd.attributes[i].format=fmt;vd.attributes[i].offset=off;vd.attributes[i].bufferIndex=30}
vd.layouts[30].stride=32
let pd=MTLRenderPipelineDescriptor();pd.vertexDescriptor=vd;pd.vertexFunction=lib.makeFunction(name:"variable_blur_vert_lph");pd.fragmentFunction=owned.makeFunction(name:"uv");pd.colorAttachments[0].pixelFormat = .rgba32Float
let uv=try dev.makeRenderPipelineState(descriptor:pd);pd.fragmentFunction=owned.makeFunction(name:"deriv");let deriv=try dev.makeRenderPipelineState(descriptor:pd)
let ident:[Float]=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],tm:[Float]=[1,1,0,0,1,1,0,0]
let quad:[Float]=[-1,1,0,1,0,0,0,0,1,1,0,1,1,0,1,0,1,-1,0,1,1,1,1,1,-1,-1,0,1,0,1,0,1]
let tri:[Float]=[-1,1,0,1,0,0,0,0,3,1,0,1,2,0,2,0,-1,-3,0,1,0,2,0,2]
let dir=URL(fileURLWithPath:CommandLine.arguments[1]);try FileManager.default.createDirectory(at:dir,withIntermediateDirectories:true)
let sizes=[(32,16),(48,32),(64,64),(96,48),(128,64),(160,40),(192,64),(224,48),(256,64),(320,80),(191,63),(193,65),(127,71),(257,39),(320,65)]
for (w,h) in sizes {
 for route in 0..<3 {
 let vertices=route==2 ? tri : quad
 let indices:[UInt16]=route==0 ? [0,1,2,2,3,0] : route==1 ? [0,1,3,1,2,3] : [0,1,2]
 let ib=indices.withUnsafeBytes{dev.makeBuffer(bytes:$0.baseAddress!,length:$0.count,options:.storageModeShared)!}
 for (name,pipe) in [("uv",uv),("deriv",deriv)] {
 let td=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba32Float,width:w,height:h,mipmapped:false);td.storageMode = .shared;td.usage = .renderTarget
 let out=dev.makeTexture(descriptor:td)!,rp=MTLRenderPassDescriptor();rp.colorAttachments[0].texture=out;rp.colorAttachments[0].loadAction = .clear;rp.colorAttachments[0].storeAction = .store
 let cb=q.makeCommandBuffer()!,e=cb.makeRenderCommandEncoder(descriptor:rp)!
 e.setRenderPipelineState(pipe);e.setVertexBytes(vertices,length:vertices.count*4,index:30);e.setVertexBytes(ident,length:64,index:2);e.setVertexBytes(tm,length:32,index:3)
 e.drawIndexedPrimitives(type:.triangle,indexCount:indices.count,indexType:.uint16,indexBuffer:ib,indexBufferOffset:0);e.endEncoding();cb.commit();cb.waitUntilCompleted();precondition(cb.status == .completed)
 var data=Data(count:w*h*16);data.withUnsafeMutableBytes{out.getBytes($0.baseAddress!,bytesPerRow:w*16,from:MTLRegionMake2D(0,0,w,h),mipmapLevel:0)}
 try data.write(to:dir.appendingPathComponent("\(w)x\(h)-\(route)-\(name).bin"))
 }
 }
}
print("completed",sizes.count*3*2)

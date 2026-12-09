import Foundation
import Metal
let d=MTLCreateSystemDefaultDevice()!,q=d.makeCommandQueue()!
let src="""
#include <metal_stdlib>
using namespace metal;
kernel void probe(device const half4* a [[buffer(0)]], device half4* o [[buffer(1)]], uint i [[thread_position_in_grid]]) {
 half4 x=a[i];
 half2 p=x.xy;
 half2 v=mix(p,x.zz,x.ww);
 half l=dot(p,p);
 o[i]=half4(l,rsqrt(l),v);
}
"""
let options=MTLCompileOptions();options.mathMode = .fast
let lib=try d.makeLibrary(source:src,options:options)
let pipe=try d.makeComputePipelineState(function:lib.makeFunction(name:"probe")!)
let raw=try Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1]))
let input=raw.withUnsafeBytes{d.makeBuffer(bytes:$0.baseAddress!,length:$0.count,options:.storageModeShared)!},out=d.makeBuffer(length:raw.count,options:.storageModeShared)!
let c=q.makeCommandBuffer()!,e=c.makeComputeCommandEncoder()!
e.setComputePipelineState(pipe);e.setBuffer(input,offset:0,index:0);e.setBuffer(out,offset:0,index:1);e.dispatchThreads(MTLSize(width:raw.count/8,height:1,depth:1),threadsPerThreadgroup:MTLSize(width:64,height:1,depth:1));e.endEncoding();c.commit();c.waitUntilCompleted();precondition(c.status == .completed)
try Data(bytes:out.contents(),count:raw.count).write(to:URL(fileURLWithPath:CommandLine.arguments[2]))

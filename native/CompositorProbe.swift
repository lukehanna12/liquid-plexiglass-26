// Owned, target-locked Metal kernel for the explicit C-stage blend operations.
// Not the live QuartzCore draw, and not an active-display probe.
import Foundation
import Metal

let source = """
#include <metal_stdlib>
using namespace metal;
kernel void successor(device const ushort *input [[buffer(0)]],
                      device ushort *output [[buffer(1)]],
                      uint i [[thread_position_in_grid]]) {
    device const ushort *p=input+i*15;
    device ushort *o=output+i*8;
    half4 s=half4(as_type<half>(p[1]),as_type<half>(p[2]),as_type<half>(p[3]),as_type<half>(p[4]));
    half4 d=half4(as_type<half>(p[5]),as_type<half>(p[6]),as_type<half>(p[7]),as_type<half>(p[8]));
    half4 d1=half4(as_type<half>(p[9]),as_type<half>(p[10]),as_type<half>(p[11]),as_type<half>(p[12]));
    half4 a=d;
    if(p[0]==0) {
        half inv=half(1.0f-float(s.a));
        float4 c=float4(d)*float(inv)+float4(s);
        c.a=saturate(c.a);
        a=half4(c);
        d1=half4(0.0h);
    } else if(p[14]!=0) {
        half4 src=s*as_type<half>(p[13]);
        half inv=1.0h-src.a;
        a=fma(half4(inv),d,src);
        a.a=saturate(a.a);
    }
    for(uint k=0;k<4;k++){o[k]=as_type<ushort>(a[k]);o[4+k]=as_type<ushort>(d1[k]);}
}
"""
guard let device=MTLCreateSystemDefaultDevice(), device.name=="Apple M2",
      let queue=device.makeCommandQueue() else {fatalError("Exact target GPU required")}
let data=FileHandle.standardInput.readDataToEndOfFile()
precondition(data.count>0 && data.count%30==0)
let count=data.count/30
let options=MTLCompileOptions();options.fastMathEnabled=false
let library=try device.makeLibrary(source:source,options:options)
let pipeline=try device.makeComputePipelineState(function:library.makeFunction(name:"successor")!)
let input=data.withUnsafeBytes { device.makeBuffer(bytes:$0.baseAddress!,length:data.count,options:.storageModeShared)! }
let output=device.makeBuffer(length:count*16,options:.storageModeShared)!
let cb=queue.makeCommandBuffer()!, enc=cb.makeComputeCommandEncoder()!
enc.setComputePipelineState(pipeline)
enc.setBuffer(input,offset:0,index:0);enc.setBuffer(output,offset:0,index:1)
enc.dispatchThreads(MTLSize(width:count,height:1,depth:1),threadsPerThreadgroup:MTLSize(width:min(pipeline.maxTotalThreadsPerThreadgroup,128),height:1,depth:1))
enc.endEncoding();cb.commit();cb.waitUntilCompleted()
guard cb.status == .completed else {fatalError(String(describing:cb.error))}
FileHandle.standardOutput.write(Data(bytes:output.contents(),count:count*16))

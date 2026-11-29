// Owned standalone Metal texture sampling on the exact target. No native Glass shader execution.
import Foundation
import Metal
import simd

guard let device=MTLCreateSystemDefaultDevice(), let queue=device.makeCommandQueue() else {
    fatalError("Metal unavailable")
}
let library=try device.makeLibrary(source:"""
#include <metal_stdlib>
using namespace metal;
kernel void probe(texture2d<float,access::sample> tex [[texture(0)]],
 device const float4* xy [[buffer(0)]], device float4* out [[buffer(1)]],
 uint i [[thread_position_in_grid]]) {
 constexpr sampler s(coord::normalized,address::clamp_to_edge,filter::linear,mip_filter::linear);
 out[i]=tex.sample(s,xy[i].xy,level(xy[i].z));
}
""",options:nil)
let pipeline=try device.makeComputePipelineState(function:library.makeFunction(name:"probe")!)
let folder=URL(fileURLWithPath:CommandLine.arguments[1],isDirectory:true)
let mode=CommandLine.arguments[2]
guard ["linear","mip","mip-heldout","axis"].contains(mode) else{fatalError("Invalid probe mode")}
let count=4096
func write<T>(_ values:[T],_ name:String)throws{
    try values.withUnsafeBytes {try Data($0).write(to:folder.appendingPathComponent(name))}
}
func capture(_ texture:MTLTexture,_ points:[SIMD4<Float>])throws->[Float]{
    guard let input=points.withUnsafeBytes({device.makeBuffer(bytes:$0.baseAddress!,length:$0.count)}),
        let output=device.makeBuffer(length:points.count*16),
        let command=queue.makeCommandBuffer(),
        let encoder=command.makeComputeCommandEncoder() else {fatalError("Metal allocation failed")}
    encoder.setComputePipelineState(pipeline)
    encoder.setTexture(texture,index:0)
    encoder.setBuffer(input,offset:0,index:0)
    encoder.setBuffer(output,offset:0,index:1)
    encoder.dispatchThreads(MTLSizeMake(points.count,1,1),threadsPerThreadgroup:MTLSizeMake(64,1,1))
    encoder.endEncoding()
    command.commit();command.waitUntilCompleted()
    guard command.status == .completed else {fatalError(String(describing:command.error))}
    return Array(UnsafeBufferPointer(start:output.contents().bindMemory(to:Float.self,capacity:points.count*4),count:points.count*4))
}
if mode=="axis"{
    for n in [4,9,17,63]{
        let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba16Float,width:n,height:1,mipmapped:false)
        d.usage=[.shaderRead]
        let tex=device.makeTexture(descriptor:d)!
        var source=[Float16]()
        for i in 0..<n {let x=Float16(i%2);source.append(contentsOf:[x,1-x,x,1])}
        source.withUnsafeBytes{tex.replace(region:MTLRegionMake2D(0,0,n,1),mipmapLevel:0,withBytes:$0.baseAddress!,bytesPerRow:n*8)}
        var points=[SIMD4<Float>]()
        for k in 0..<768 {
            let x=(Float(k)+0.5)/256/Float(n)+0.5/Float(n)
            points.append(contentsOf:[SIMD4(x.nextDown,0.5,0,0),SIMD4(x,0.5,0,0),SIMD4(x.nextUp,0.5,0,0)])
        }
        try write(points,"axis-\(n)-points.bin")
        try write(capture(tex,points),"axis-\(n)-results.bin")
    }
}else{
    let mip=mode != "linear", heldout=mode=="mip-heldout"
    var rng:UInt32=heldout ? 0x52ade73f : mip ? 0xab719d2d : 0x79f2ab31
    func next()->UInt32 {rng = rng &* 1664525 &+ 1013904223;return rng}
    var points=[SIMD4<Float>]()
    for _ in 0..<count{
        let x=Int(next()>>16)%1536-256,y=Int(next()>>16)%1536-256
        let z=mip ? (Float(Int(next()>>16)%(heldout ? 8192 : 4096)-512)+0.25)/1024 : 0
        points.append(SIMD4((Float(x)+0.125)/1024,(Float(y)+0.375)/1024,z,0))
    }
    try write(points,"\(mode)-points.bin")
    for index in 0..<(heldout ? 6 : mip ? 4 : 12){
        let sizes=[(9,7),(17,11),(63,31),(1,9),(11,1),(16,8)]
        let (width,height)=heldout ? sizes[index] : (4,4)
        let desc=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba16Float,width:width,height:height,mipmapped:mip)
        desc.usage=[.shaderRead]
        let tex=device.makeTexture(descriptor:desc)!
        var all=[UInt16]()
        let levelCount=tex.mipmapLevelCount
        for level in 0..<levelCount{
            let w=max(1,width>>level), h=max(1,height>>level)
            var source=[UInt16]()
            for _ in 0..<w*h*4{
                let r=next(),m=UInt16((r>>12)&1023),sign=UInt16((r>>16)&0x8000)
                let e:UInt16
                if mip {e=index%4==0 ? 14 : index%4==1 ? UInt16(1+((r>>2)%30)) : index%4==2 ? UInt16((r>>2)%2) : UInt16((r>>2)%31)}
                else {e=index<6 ? UInt16(1+((r>>2)%30)) : index<9 ? UInt16((r>>2)%2) : UInt16((r>>2)%31)}
                source.append(sign|(e<<10)|m)
            }
            source.withUnsafeBytes{tex.replace(region:MTLRegionMake2D(0,0,w,h),mipmapLevel:level,withBytes:$0.baseAddress!,bytesPerRow:w*8)}
            all.append(contentsOf:source)
        }
        try write(all,"\(mode)-source-\(index).bin")
        try write(capture(tex,points),"\(mode)-result-\(index).bin")
    }
}

import Foundation
import Metal
import simd

guard let device = MTLCreateSystemDefaultDevice(), let queue = device.makeCommandQueue() else {
    fatalError("Metal unavailable")
}
let library = try device.makeLibrary(source: """
#include <metal_stdlib>
using namespace metal;
vertex float4 vertexMain(uint i [[vertex_id]]) {
    const float2 p[3] = {float2(-1,-1),float2(3,-1),float2(-1,3)};
    return float4(p[i],0,1);
}
fragment float4 fragmentMain(float4 p [[position]], constant float4 *input [[buffer(0)]]) {
    return input[uint(p.x)];
}
""", options: nil)
let desc = MTLRenderPipelineDescriptor()
desc.vertexFunction = library.makeFunction(name: "vertexMain")
desc.fragmentFunction = library.makeFunction(name: "fragmentMain")
desc.colorAttachments[0].pixelFormat = .bgra8Unorm_srgb
let pipeline = try device.makeRenderPipelineState(descriptor: desc)
desc.colorAttachments[0].pixelFormat = .bgra8Unorm
let linearPipeline = try device.makeRenderPipelineState(descriptor: desc)

@discardableResult
func capture(_ group: String, _ values: [SIMD4<Float>], linear: Bool = false, verbose: Bool = true) -> [UInt8] {
    let n = values.count
    let td = MTLTextureDescriptor.texture2DDescriptor(pixelFormat: linear ? .bgra8Unorm : .bgra8Unorm_srgb, width: n, height: 1, mipmapped: false)
    td.storageMode = .shared
    td.usage = .renderTarget
    guard let target = device.makeTexture(descriptor: td),
          let buffer = values.withUnsafeBytes({ device.makeBuffer(bytes: $0.baseAddress!, length: $0.count) }),
          let command = queue.makeCommandBuffer() else { fatalError("Allocation failed") }
    let pass = MTLRenderPassDescriptor()
    pass.colorAttachments[0].texture = target
    pass.colorAttachments[0].loadAction = .dontCare
    pass.colorAttachments[0].storeAction = .store
    guard let enc = command.makeRenderCommandEncoder(descriptor: pass) else { fatalError("Encoder unavailable") }
    enc.setRenderPipelineState(linear ? linearPipeline : pipeline)
    enc.setFragmentBuffer(buffer, offset: 0, index: 0)
    enc.drawPrimitives(type: .triangle, vertexStart: 0, vertexCount: 3)
    enc.endEncoding()
    command.commit()
    command.waitUntilCompleted()
    guard command.status == .completed else { fatalError(String(describing: command.error)) }
    var result = [UInt8](repeating: 0, count: 4*n)
    result.withUnsafeMutableBytes {
        target.getBytes($0.baseAddress!, bytesPerRow: 4*n, from: MTLRegionMake2D(0,0,n,1), mipmapLevel: 0)
    }
    if verbose { for i in 0..<n {
        let v = values[i]
        let bits = [v.x.bitPattern, v.y.bitPattern, v.z.bitPattern, v.w.bitPattern].map(String.init)
        let codes = result[(4*i)..<(4*i+4)].map { String($0) }
        print(([group] + bits + codes).joined(separator: " "))
    } }
    return result
}
func gray(_ x: Float) -> SIMD4<Float> { SIMD4(x,x,x,1) }
// The frontier mode accepts deterministic Float32 words, avoiding decimal transport.
if CommandLine.arguments.contains("--word-frontier") {
    let linear = CommandLine.arguments.contains("--linear")
    var values: [SIMD4<Float>] = []
    while let line = readLine() {
        let words = line.split(separator: " ").map { UInt32($0)! }
        precondition(words.count == 4)
        values.append(SIMD4(Float(bitPattern: words[0]), Float(bitPattern: words[1]),
                            Float(bitPattern: words[2]), Float(bitPattern: words[3])))
        if values.count == 4096 {
            capture("frontier", values, linear: linear)
            values.removeAll(keepingCapacity: true)
        }
    }
    if !values.isEmpty { capture("frontier", values, linear: linear) }
    exit(0)
}
if CommandLine.arguments.contains("--thresholds") {
    var lo = [UInt32](repeating: 0, count: 255)
    var hi = [UInt32](repeating: 0x3f800000, count: 255)
    while zip(lo,hi).contains(where: { $0.1 - $0.0 > 1 }) {
        let mid = zip(lo,hi).map { $0.0 + ($0.1 - $0.0)/2 }
        let codes = capture("search", mid.map { gray(Float(bitPattern:$0)) }, verbose:false)
        for i in 0..<255 where hi[i] - lo[i] > 1 {
            precondition(codes[4*i] == codes[4*i+1] && codes[4*i+1] == codes[4*i+2])
            if Int(codes[4*i]) >= i+1 { hi[i] = mid[i] } else { lo[i] = mid[i] }
        }
    }
    let boundaries = zip(lo,hi).flatMap { [$0.0,$0.1] }
    capture("threshold",boundaries.map { gray(Float(bitPattern:$0)) })
    exit(0)
}
fatalError("Expected --word-frontier or --thresholds")

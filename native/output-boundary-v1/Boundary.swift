// Owned, offscreen fixed output encoder. The texture supplied by the caller
// is the same live Metal object that received the prior optical draws.
// No inferred display color space, headroom or private presentation state.
import Foundation
import Metal

final class OutputBoundary {
    let device: MTLDevice
    let queue: MTLCommandQueue
    let formats: [(String, MTLPixelFormat, Int)] = [
        ("rgba16Float", .rgba16Float, 8),
        ("bgra8Unorm", .bgra8Unorm, 4),
        ("bgra8Unorm_sRGB", .bgra8Unorm_srgb, 4),
        ("bgra10XR", .bgra10_xr, 8),
        ("bgra10XR_sRGB", .bgra10_xr_srgb, 8)
    ]
    var pipelines: [String: MTLRenderPipelineState] = [:]
    init(_ device: MTLDevice, _ queue: MTLCommandQueue) throws {
        self.device = device
        self.queue = queue
        let library = try device.makeLibrary(source: """
        #include <metal_stdlib>
        using namespace metal;
        vertex float4 vertexMain(uint i [[vertex_id]]) {
            const float2 p[3] = {float2(-1,-1),float2(3,-1),float2(-1,3)};
            return float4(p[i],0,1);
        }
        fragment float4 fragmentMain(float4 p [[position]], texture2d<float,access::read> source [[texture(0)]]) {
            return source.read(uint2(p.xy));
        }
        """, options: nil)
        for (name, format, _) in formats {
            let p = MTLRenderPipelineDescriptor()
            p.vertexFunction = library.makeFunction(name: "vertexMain")
            p.fragmentFunction = library.makeFunction(name: "fragmentMain")
            p.colorAttachments[0].pixelFormat = format
            pipelines[name] = try device.makeRenderPipelineState(descriptor: p)
        }
    }
    func capture(_ source: MTLTexture, _ directory: URL) throws {
        let w = source.width, h = source.height
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        for (name, format, stride) in formats {
            let td = MTLTextureDescriptor.texture2DDescriptor(pixelFormat: format, width: w, height: h, mipmapped: false)
            td.storageMode = .shared
            td.usage = [.renderTarget]
            let target = device.makeTexture(descriptor: td)!
            let rp = MTLRenderPassDescriptor()
            rp.colorAttachments[0].texture = target
            rp.colorAttachments[0].loadAction = .dontCare
            rp.colorAttachments[0].storeAction = .store
            let cb = queue.makeCommandBuffer()!
            let e = cb.makeRenderCommandEncoder(descriptor: rp)!
            e.setRenderPipelineState(pipelines[name]!)
            e.setFragmentTexture(source, index: 0)
            e.drawPrimitives(type: .triangle, vertexStart: 0, vertexCount: 3)
            e.endEncoding()
            cb.commit()
            cb.waitUntilCompleted()
            precondition(cb.status == .completed, String(describing: cb.error))
            var bytes = Data(count: w*h*stride)
            bytes.withUnsafeMutableBytes { target.getBytes($0.baseAddress!, bytesPerRow: w*stride, from: MTLRegionMake2D(0,0,w,h), mipmapLevel: 0) }
            try bytes.write(to: directory.appendingPathComponent(name + ".bin"))
        }
    }
}

// Owned, offscreen direct target shader diagnostic, using the Pass 10 vertex ABI.
// All source and destination textures are owned by this process.
import Foundation
import Metal
struct Case: Decodable {
    let name: String
    let prefix: [Float]
    let uniform: String
    let vertices: [Float]
    let seed: Int
    let edr: Float
    let bleed: Bool
    let sourceWidth: Int
    let sourceHeight: Int
    let levels: Int
    let format: String
    let sourceFiles: [String]
}
func bytes(_ s: String) -> Data {
    precondition(s.count % 2 == 0)
    var result = Data()
    var i = s.startIndex
    while i < s.endIndex {
        let j = s.index(i, offsetBy: 2)
        result.append(UInt8(s[i..<j], radix: 16)!)
        i = j
    }
    return result
}
let args = CommandLine.arguments
let d = MTLCreateSystemDefaultDevice()!
precondition(d.name == "Apple M2")
let queue = d.makeCommandQueue()!
let lib = try d.makeLibrary(URL: URL(fileURLWithPath: "/System/Library/Frameworks/QuartzCore.framework/Resources/default.metallib"))
let vd = MTLVertexDescriptor()
for (i, fmt, off) in [(0, MTLVertexFormat.float4, 0), (1, .float2, 16), (2, .float2, 24)] {
    vd.attributes[i].format = fmt
    vd.attributes[i].offset = off
    vd.attributes[i].bufferIndex = 30
}
vd.layouts[30].stride = 32
let desc = MTLRenderPipelineDescriptor()
desc.vertexDescriptor = vd
desc.vertexFunction = lib.makeFunction(name: "sdf_filter_vert_lph")!
desc.fragmentFunction = lib.makeFunction(name: "glass_background_sdf_no_bleed_lph")!
desc.colorAttachments[0].pixelFormat = .rgba16Float
let pipe = try d.makeRenderPipelineState(descriptor: desc)
desc.fragmentFunction = lib.makeFunction(name: "glass_background_sdf_lph")!
let bleedPipe = try d.makeRenderPipelineState(descriptor: desc)
let cases = try JSONDecoder().decode([Case].self, from: Data(contentsOf: URL(fileURLWithPath: args[1])))
let dir = URL(fileURLWithPath: args[2])
let w = 64, h = 4
let identity: [Float] = [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]
let tm: [Float] = [1,0,0,1]
let indices: [UInt16] = [0,1,2,2,3,0]
let index = indices.withUnsafeBytes { d.makeBuffer(bytes: $0.baseAddress!, length: $0.count, options: .storageModeShared)! }
for c in cases {
    let edr: [Float16] = [Float16(c.edr),0,0,0,0,0,0,0]
    let format: MTLPixelFormat = c.format == "bgra8" ? .bgra8Unorm : .rgba16Float
    let bpp = c.format == "bgra8" ? 4 : 8
    let sourceDesc = MTLTextureDescriptor.texture2DDescriptor(pixelFormat: format, width: c.sourceWidth, height: c.sourceHeight, mipmapped: c.levels > 1)
    sourceDesc.mipmapLevelCount = c.levels
    sourceDesc.storageMode = .shared
    sourceDesc.usage = [.shaderRead]
    let source = d.makeTexture(descriptor: sourceDesc)!
    for l in 0..<c.levels {
        let sw = max(1,c.sourceWidth >> l), sh = max(1,c.sourceHeight >> l)
        let sourceBytes = try Data(contentsOf: URL(fileURLWithPath: args[3]).appendingPathComponent(c.sourceFiles[l]))
        precondition(sourceBytes.count == sw*sh*bpp)
        sourceBytes.withUnsafeBytes { source.replace(region: MTLRegionMake2D(0,0,sw,sh), mipmapLevel: l, withBytes: $0.baseAddress!, bytesPerRow: sw*bpp) }
        var readSource = Data(count: sourceBytes.count)
        readSource.withUnsafeMutableBytes { source.getBytes($0.baseAddress!, bytesPerRow: sw*bpp, from: MTLRegionMake2D(0,0,sw,sh), mipmapLevel: l) }
        precondition(readSource == sourceBytes)
    }
    let outDesc = MTLTextureDescriptor.texture2DDescriptor(pixelFormat: .rgba16Float, width: w, height: h, mipmapped: false)
    outDesc.storageMode = .shared
    outDesc.usage = [.renderTarget]
    let out = d.makeTexture(descriptor: outDesc)!
    let pass = MTLRenderPassDescriptor()
    pass.colorAttachments[0].texture = out
    pass.colorAttachments[0].loadAction = .clear
    pass.colorAttachments[0].clearColor = MTLClearColorMake(0,0,0,0)
    pass.colorAttachments[0].storeAction = .store
    let cb = queue.makeCommandBuffer()!
    let e = cb.makeRenderCommandEncoder(descriptor: pass)!
    e.setRenderPipelineState(c.bleed ? bleedPipe : pipe)
    e.setVertexBytes(c.vertices, length: c.vertices.count*4, index: 30)
    e.setVertexBytes(identity, length: 64, index: 2)
    e.setVertexBytes(tm, length: 16, index: 3)
    let uniform = bytes(c.uniform)
    precondition(uniform.count == 272)
    uniform.withUnsafeBytes { e.setFragmentBytes($0.baseAddress!, length: $0.count, index: 1) }
    e.setFragmentBytes(edr, length: 16, index: 6)
    e.setFragmentTexture(source, index: 3)
    e.drawIndexedPrimitives(type: .triangle, indexCount: 6, indexType: .uint16, indexBuffer: index, indexBufferOffset: 0)
    e.endEncoding()
    cb.commit()
    cb.waitUntilCompleted()
    precondition(cb.status == .completed, String(describing: cb.error))
    var result = Data(count: w*h*8)
    result.withUnsafeMutableBytes { out.getBytes($0.baseAddress!, bytesPerRow: w*8, from: MTLRegionMake2D(0,0,w,h), mipmapLevel: 0) }
    try result.write(to: dir.appendingPathComponent(c.name + ".bin"))
}
print("completed", cases.count)

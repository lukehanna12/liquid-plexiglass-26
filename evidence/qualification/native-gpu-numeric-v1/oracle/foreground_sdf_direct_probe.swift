import Metal
import Foundation
// usage: fgsdf <outdir> ; runs modes 0..5 x seeds 1..3 on owned resources
let outdir = CommandLine.arguments[1]
let dev = MTLCreateSystemDefaultDevice()!
let lib = try! dev.makeLibrary(URL: URL(fileURLWithPath: "/System/Library/Frameworks/QuartzCore.framework/Resources/default.metallib"))
let f = lib.makeFunction(name: "glass_foreground_sdf_lph")!
let pd = MTLRenderPipelineDescriptor()
pd.vertexFunction = lib.makeFunction(name: "sdf_filter_vert_lph")!
let vd = MTLVertexDescriptor()
vd.attributes[0].format = .float4; vd.attributes[0].offset = 0; vd.attributes[0].bufferIndex = 30
vd.attributes[1].format = .float2; vd.attributes[1].offset = 16; vd.attributes[1].bufferIndex = 30
vd.attributes[2].format = .float2; vd.attributes[2].offset = 24; vd.attributes[2].bufferIndex = 30
vd.layouts[30].stride = 32
pd.vertexDescriptor = vd
pd.fragmentFunction = f
pd.colorAttachments[0].pixelFormat = .bgra10_xr
pd.colorAttachments[0].isBlendingEnabled = true
pd.colorAttachments[0].sourceRGBBlendFactor = .one; pd.colorAttachments[0].destinationRGBBlendFactor = .oneMinusSourceAlpha
pd.colorAttachments[0].sourceAlphaBlendFactor = .one; pd.colorAttachments[0].destinationAlphaBlendFactor = .oneMinusSourceAlpha
// Compile once into an owned binary archive, serialize it, then build the executed pipeline only from that archive.
let ar = try! dev.makeBinaryArchive(descriptor: MTLBinaryArchiveDescriptor())
try! ar.addRenderPipelineFunctions(descriptor: pd)
try! ar.serialize(to: URL(fileURLWithPath: outdir + "/pipeline_archive.bin"))
pd.binaryArchives = [ar]
var refl: MTLAutoreleasedRenderPipelineReflection?
let ps = try! dev.makeRenderPipelineState(descriptor: pd, options: [.failOnBinaryArchiveMiss], reflection: &refl)
let tIdx = 3, uIdx = 1, hIdx = 6 // from MTLRenderPipelineReflection: source_texture, u (128 B), edr_scale (2 B)
print(ps)
let q = dev.makeCommandQueue()!
let N = 32
struct LCG { var s: UInt64; mutating func next() -> Float { s = s &* 6364136223846793005 &+ 1442695040888963407; return Float(UInt32(truncatingIfNeeded: s >> 33)) / Float(1 << 31) } }
for mode in 0...5 { for seed in 1...3 {
  var r = LCG(s: UInt64(seed))
  // texture rgba16Float NxN
  let td = MTLTextureDescriptor.texture2DDescriptor(pixelFormat: .rgba16Float, width: N, height: N, mipmapped: false)
  td.usage = [.shaderRead]; td.storageMode = .shared
  let tex = dev.makeTexture(descriptor: td)!
  var px = [Float16](repeating: 0, count: N*N*4)
  for i in 0..<px.count { px[i] = Float16(r.next()) }
  tex.replace(region: MTLRegionMake2D(0,0,N,N), mipmapLevel: 0, withBytes: px, bytesPerRow: N*8)
  var u = [Float](repeating: 0, count: 32)
  for i in 0..<32 { u[i] = r.next()*2 - 1 }
  u[0] = 0.5 + 0.4*r.next(); u[1] = 0.5 + 0.4*r.next(); u[2] = Float(mode); u[3] = 0.1 + 0.5*r.next()
  for i in 0..<12 { u[i+4] = u[i+4] } // remaining SDF params seeded in [-1,1]
  // The reflected scalar occupies two bytes; initialize the entire aligned buffer.
  let h: [Float16] = [Float16(0.25 + 0.75*r.next())] + Array(repeating: Float16(0), count: 7)
  let ub = dev.makeBuffer(bytes: u, length: 128, options: .storageModeShared)!
  let hb = dev.makeBuffer(bytes: h, length: 16, options: .storageModeShared)!
  let od = MTLTextureDescriptor.texture2DDescriptor(pixelFormat: .bgra10_xr, width: N, height: N, mipmapped: false)
  od.usage = [.renderTarget]; od.storageMode = .shared
  let ot = dev.makeTexture(descriptor: od)!
  let rp = MTLRenderPassDescriptor()
  rp.colorAttachments[0].texture = ot; rp.colorAttachments[0].loadAction = .clear
  rp.colorAttachments[0].clearColor = MTLClearColor(red: 0, green: 0, blue: 0, alpha: 0); rp.colorAttachments[0].storeAction = .store
  let cb = q.makeCommandBuffer()!
  let e = cb.makeRenderCommandEncoder(descriptor: rp)!
  e.setRenderPipelineState(ps)
  // full-screen triangle: position(x,y,0,1), sdf_uv, src_uv
  let vtx: [Float] = [-1,-1,0,1, -1,-1, 0,1,   3,-1,0,1, 3,-1, 2,1,   -1,3,0,1, -1,3, 0,-1]
  e.setVertexBytes(vtx, length: vtx.count*4, index: 30)
  let mvp: [Float] = [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]
  e.setVertexBytes(mvp, length: 64, index: 2)
  let tm: [Float] = [1,0,0,1]
  e.setVertexBytes(tm, length: 16, index: 3)
  e.setFragmentTexture(tex, index: tIdx); e.setFragmentBuffer(ub, offset: 0, index: uIdx); e.setFragmentBuffer(hb, offset: 0, index: hIdx)
  e.drawPrimitives(type: .triangle, vertexStart: 0, vertexCount: 3)
  e.endEncoding(); cb.commit(); cb.waitUntilCompleted()
  precondition(cb.status == .completed, "native command failed: \(String(describing: cb.error))")
  var out = [UInt8](repeating: 0, count: N*N*8)
  ot.getBytes(&out, bytesPerRow: N*8, from: MTLRegionMake2D(0,0,N,N), mipmapLevel: 0)
  let base = "\(outdir)/m\(mode)_s\(seed)"
  try! Data(out).write(to: URL(fileURLWithPath: base + ".out.bin"))
  try! Data(bytes: u, count: 128).write(to: URL(fileURLWithPath: base + ".uniform.bin"))
  try! Data(bytes: h, count: 2).write(to: URL(fileURLWithPath: base + ".half.bin"))
  try! Data(bytes: px, count: px.count*2).write(to: URL(fileURLWithPath: base + ".tex.bin"))
  print("done", mode, seed, cb.status.rawValue, cb.error as Any)
}}

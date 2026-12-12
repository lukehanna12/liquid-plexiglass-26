// Direct target shader diagnostic; only owned offscreen textures and public Metal API.
import Foundation
import Metal
struct Case: Decodable {
    let name: String
    let kind: String
    let uniform: [UInt16]
    let color: [UInt16]
    let sampled: [UInt16]
    let destination: [UInt16]
}
let args = CommandLine.arguments
let d = MTLCreateSystemDefaultDevice()!
precondition(d.name == "Apple M2")
let queue = d.makeCommandQueue()!
let lib = try d.makeLibrary(URL: URL(fileURLWithPath: "/System/Library/Frameworks/QuartzCore.framework/Resources/default.metallib"))
let vertexSource = """
#include <metal_stdlib>
using namespace metal;
struct V { float4 position [[position]]; half4 color_lin [[center_no_perspective]]; float2 texcoord0A_lin [[center_no_perspective]]; };
vertex V ownedVertex(uint i [[vertex_id]], constant half4& c [[buffer(0)]]) {
    float2 p = float2(i == 1 ? 3.0f : -1.0f, i == 2 ? 3.0f : -1.0f);
    return {float4(p,0,1), c, float2((p.x+1)*0.5f,(1-p.y)*0.5f)};
}
"""
let vlib = try d.makeLibrary(source: vertexSource, options: nil)
func pipeline(_ kind: String) throws -> MTLRenderPipelineState {
    let field = kind == "highlight" || kind == "field" || kind == "fused"
    let fc = MTLFunctionConstantValues()
    func b(_ i:Int,_ x:Bool) { var v=x; fc.setConstantValue(&v,type:.bool,index:i) }
    func u(_ i:Int,_ x:UInt8) { var v=x; fc.setConstantValue(&v,type:.uchar,index:i) }
    for i in [0,4,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,37,38,39,40,41,42,43,46] {
        b(i, i == 12 && (!field || kind == "fused") || i == 13 && kind == "backdrop" || i == 15 && field)
    }
    u(3,0);u(5,1);u(28,(kind == "highlight" || kind == "fused") ? 66 : kind == "field" ? 1 : 0)
    u(29,(kind == "vibrant" || kind == "fused") ? 43 : kind == "backdrop" ? 42 : 62)
    u(31,0);u(32,field ? 1 : 0);u(34,0);u(35,0);u(36,0)
    u(47,0);u(49,0);u(51,field ? 1 : 0);u(53,field ? 1 : 0);u(65,0)
    let fragment = try lib.makeFunction(name:"fixed_frag_lph_cph",constantValues:fc)
    let desc = MTLRenderPipelineDescriptor()
    desc.vertexFunction=vlib.makeFunction(name:"ownedVertex")!
    desc.fragmentFunction=fragment
    desc.colorAttachments[0].pixelFormat = .rgba16Float
    return try d.makeRenderPipelineState(descriptor:desc)
}
let cases = try JSONDecoder().decode([Case].self, from: Data(contentsOf: URL(fileURLWithPath: args[1])))
let dir = URL(fileURLWithPath:args[2])
let w=16,h=8
func tex(_ words:[UInt16]) -> MTLTexture {
    let td=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba16Float,width:w,height:h,mipmapped:false)
    td.storageMode = .shared;td.usage=[.shaderRead]
    let t=d.makeTexture(descriptor:td)!
    precondition(words.count==w*h*4)
    words.withUnsafeBytes { t.replace(region:MTLRegionMake2D(0,0,w,h),mipmapLevel:0,withBytes:$0.baseAddress!,bytesPerRow:w*8) }
    var actual=[UInt16](repeating:0,count:words.count)
    actual.withUnsafeMutableBytes { t.getBytes($0.baseAddress!,bytesPerRow:w*8,from:MTLRegionMake2D(0,0,w,h),mipmapLevel:0) }
    precondition(actual==words)
    return t
}
let sd=MTLSamplerDescriptor()
sd.minFilter = .nearest;sd.magFilter = .nearest
let sampler=d.makeSamplerState(descriptor:sd)!
var pipes=[String:MTLRenderPipelineState]()
for c in cases {
    if pipes[c.kind]==nil { pipes[c.kind]=try pipeline(c.kind);print("pipeline",c.kind) }
    let src=tex(c.sampled),dst=tex(c.destination)
    let td=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba16Float,width:w,height:h,mipmapped:false)
    td.storageMode = .shared;td.usage=[.renderTarget]
    let out=d.makeTexture(descriptor:td)!
    let rp=MTLRenderPassDescriptor()
    rp.colorAttachments[0].texture=out;rp.colorAttachments[0].loadAction = .clear
    rp.colorAttachments[0].clearColor=MTLClearColorMake(-0.25,0.125,0.375,0.5)
    rp.colorAttachments[0].storeAction = .store
    let cb=queue.makeCommandBuffer()!,e=cb.makeRenderCommandEncoder(descriptor:rp)!
    e.setRenderPipelineState(pipes[c.kind]!)
    precondition(c.uniform.count==128 && c.color.count==4)
    c.color.withUnsafeBytes { e.setVertexBytes($0.baseAddress!,length:$0.count,index:0) }
    c.uniform.withUnsafeBytes { e.setFragmentBytes($0.baseAddress!,length:$0.count,index:1) }
    if c.kind=="highlight" || c.kind=="field" || c.kind=="fused" { if c.kind=="fused" {e.setFragmentTexture(dst,index:0)}; e.setFragmentTexture(src,index:3);e.setFragmentSamplerState(sampler,index:0) }
    else { e.setFragmentTexture(dst,index:0);if c.kind=="backdrop" { e.setFragmentTexture(src,index:1) } }
    e.drawPrimitives(type:.triangle,vertexStart:0,vertexCount:3);e.endEncoding()
    cb.commit();cb.waitUntilCompleted();precondition(cb.status == .completed,String(describing:cb.error))
    var data=Data(count:w*h*8)
    data.withUnsafeMutableBytes { out.getBytes($0.baseAddress!,bytesPerRow:w*8,from:MTLRegionMake2D(0,0,w,h),mipmapLevel:0) }
    try data.write(to:dir.appendingPathComponent(c.name+".bin"))
}
print("completed",cases.count)

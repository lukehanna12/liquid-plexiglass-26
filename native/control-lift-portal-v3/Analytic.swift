import Foundation
import Metal
let d=MTLCreateSystemDefaultDevice()!,q=d.makeCommandQueue()!
let l=try d.makeLibrary(URL:URL(fileURLWithPath:"/System/Library/Frameworks/QuartzCore.framework/Resources/default.metallib"))
func specialize(_ name:String,_ overrides:[Int:UInt8])throws->MTLFunction {
 let f=l.makeFunction(name:name)!,c=MTLFunctionConstantValues()
 for k in f.functionConstantsDictionary.values where k.required || overrides[k.index] != nil {
  var v=overrides[k.index] ?? 0;c.setConstantValue(&v,type:k.type,index:k.index)
 }
 return try l.makeFunction(name:name,constantValues:c)
}
let vertex=try specialize("fixed_vert_lph_spc",[0:0,3:0,46:0,53:1,54:0])
let vd=MTLVertexDescriptor()
for (i,fmt,off) in [(0,MTLVertexFormat.float4,0),(1,.float2,16),(2,.float2,24),(3,.half4,32)] {vd.attributes[i].format=fmt;vd.attributes[i].offset=off;vd.attributes[i].bufferIndex=30}
vd.layouts[30].stride=40
let w=620,h=252
func texture(_ raw:Data?) -> MTLTexture{
 let td=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba16Float,width:w,height:h,mipmapped:false)
 td.storageMode = .shared;td.usage=[.renderTarget,.shaderRead]
 let t=d.makeTexture(descriptor:td)!
 if let raw=raw{raw.withUnsafeBytes{t.replace(region:MTLRegionMake2D(0,0,w,h),mipmapLevel:0,withBytes:$0.baseAddress!,bytesPerRow:w*8)}}
 return t
}
func read(_ t:MTLTexture)->Data {
 var raw=Data(count:w*h*8);raw.withUnsafeMutableBytes{t.getBytes($0.baseAddress!,bytesPerRow:w*8,from:MTLRegionMake2D(0,0,w,h),mipmapLevel:0)};return raw
}
let initial=try Data(contentsOf:URL(fileURLWithPath:"../toolbar-before-keyfill/frame-0.rgba16f"))
for mode in ["field","highlight","fused"] {
 var dest=initial
 for n in 0..<2 {
  let op:UInt8=n==0 ? 21:20
  let f=try specialize("fixed_frag_lph_cph",[0:0,3:0,4:0,5:1,12:mode=="fused" ? 1:0,28:mode=="field" ? 1:66,29:mode=="fused" ? 43:62,32:1,34:0,35:1,38:1,39:1,46:0,47:op,49:0,51:0,53:1,54:0])
  let pd=MTLRenderPipelineDescriptor();pd.vertexFunction=vertex;pd.fragmentFunction=f;pd.vertexDescriptor=vd;pd.colorAttachments[0].pixelFormat = .rgba16Float
  let p=try d.makeRenderPipelineState(descriptor:pd)
  func bytes(_ name:String)throws->Data{try Data(contentsOf:URL(fileURLWithPath:"draw\(n)-\(name).bin"))}
  let vertices=try bytes("vertex-1"),m=try bytes("vertex-2"),uv=try bytes("vertex-3"),u=try bytes("fragment-1"),idx=try bytes("indices")
  let ib=idx.withUnsafeBytes{d.makeBuffer(bytes:$0.baseAddress!,length:$0.count,options:.storageModeShared)!}
  let t=texture(mode=="fused" ? dest:nil),src=texture(dest),rp=MTLRenderPassDescriptor()
  rp.colorAttachments[0].texture=t;rp.colorAttachments[0].loadAction=mode=="fused" ? .load:.clear;rp.colorAttachments[0].clearColor=MTLClearColorMake(-0.25,0.125,0.375,0.5);rp.colorAttachments[0].storeAction = .store
  let cb=q.makeCommandBuffer()!,e=cb.makeRenderCommandEncoder(descriptor:rp)!
  e.setRenderPipelineState(p)
  vertices.withUnsafeBytes{e.setVertexBytes($0.baseAddress!,length:$0.count,index:30)}
  m.withUnsafeBytes{e.setVertexBytes($0.baseAddress!,length:$0.count,index:2)}
  uv.withUnsafeBytes{e.setVertexBytes($0.baseAddress!,length:$0.count,index:3)}
  u.withUnsafeBytes{e.setFragmentBytes($0.baseAddress!,length:$0.count,index:1)}
  if mode=="fused"{e.setFragmentTexture(src,index:0)}
  e.drawIndexedPrimitives(type:.triangle,indexCount:idx.count/2,indexType:.uint16,indexBuffer:ib,indexBufferOffset:0);e.endEncoding();cb.commit();cb.waitUntilCompleted()
  precondition(cb.status == .completed,String(describing:cb.error))
  let raw=read(t);try raw.write(to:URL(fileURLWithPath:"analytic-\(mode)-\(n).bin"))
  if mode=="fused"{dest=raw}
  print(mode,n,raw.count)
 }
}

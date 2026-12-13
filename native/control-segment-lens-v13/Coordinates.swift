import Foundation
import Metal
let d=MTLCreateSystemDefaultDevice()!,q=d.makeCommandQueue()!
let l=try d.makeLibrary(URL:URL(fileURLWithPath:"/System/Library/Frameworks/QuartzCore.framework/Resources/default.metallib"))
func specialize(_ name:String,_ overrides:[Int:UInt8])throws->MTLFunction {
 let f=l.makeFunction(name:name)!,c=MTLFunctionConstantValues()
 for k in f.functionConstantsDictionary.values where k.required || overrides[k.index] != nil {var v=overrides[k.index] ?? 0;c.setConstantValue(&v,type:k.type,index:k.index)}
 return try l.makeFunction(name:name,constantValues:c)
}
let vertex=try specialize("fixed_vert_lph_spc",[0:0,3:0,46:0,53:1,54:0])
let vd=MTLVertexDescriptor()
for (i,fmt,off) in [(0,MTLVertexFormat.float4,0),(1,.float2,16),(2,.float2,24),(3,.half4,32)] {vd.attributes[i].format=fmt;vd.attributes[i].offset=off;vd.attributes[i].bufferIndex=30}
vd.layouts[30].stride=40
let diag=try d.makeLibrary(source:"""
#include <metal_stdlib>
using namespace metal;
struct Lin {float4 position [[position]];float2 texcoord0A_lin [[center_no_perspective]];};
struct Per {float4 position [[position]];float2 texcoord0A_per [[center_perspective]];};
fragment float4 lin(Lin i [[stage_in]]){return float4(i.texcoord0A_lin,1,1);}
fragment float4 per(Per i [[stage_in]]){return float4(i.texcoord0A_per,1,1);}
""",options:nil)
let cases=try JSONSerialization.jsonObject(with:Data(contentsOf:URL(fileURLWithPath:"cases.json"))) as! [[String:Any]]
for c in cases {
 let enc=c["enc"] as! Int,w=c["width"] as! Int,h=c["height"] as! Int,s=c["scissor"] as! [Int]
 
 for mode in ["lin","per"] {
  let td=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba32Float,width:w,height:h,mipmapped:false);td.storageMode = .shared;td.usage=[.renderTarget,.shaderRead];let t=d.makeTexture(descriptor:td)!
  for (j,z) in (c["draws"] as! [[String:Any]]).enumerated(){
   let op=UInt8(z["op"] as! Int)
   let f=diag.makeFunction(name:mode)!
   let pd=MTLRenderPipelineDescriptor();pd.vertexFunction=vertex;pd.fragmentFunction=f;pd.vertexDescriptor=vd;pd.colorAttachments[0].pixelFormat = .rgba32Float
   guard let p=try? d.makeRenderPipelineState(descriptor:pd) else {print("incompatible",mode);break}
   func b(_ k:String)->Data{Data(base64Encoded:z[k] as! String)!}
   let idx=b("indices"),ib=idx.withUnsafeBytes{d.makeBuffer(bytes:$0.baseAddress!,length:$0.count,options:.storageModeShared)!}
   let rp=MTLRenderPassDescriptor();rp.colorAttachments[0].texture=t;rp.colorAttachments[0].loadAction=j==0 ? .clear:.load;rp.colorAttachments[0].clearColor=MTLClearColorMake(0,0,0,0);rp.colorAttachments[0].storeAction = .store
   let cb=q.makeCommandBuffer()!,e=cb.makeRenderCommandEncoder(descriptor:rp)!
   e.setRenderPipelineState(p);e.setScissorRect(MTLScissorRect(x:s[0],y:s[1],width:s[2],height:s[3]))
   for (key,i) in [("vertex/1",30),("vertex/2",2),("vertex/3",3)]{b(key).withUnsafeBytes{e.setVertexBytes($0.baseAddress!,length:$0.count,index:i)}}
   b("fragment/1").withUnsafeBytes{e.setFragmentBytes($0.baseAddress!,length:$0.count,index:1)}
   e.drawIndexedPrimitives(type:.triangle,indexCount:idx.count/2,indexType:.uint16,indexBuffer:ib,indexBufferOffset:0);e.endEncoding();cb.commit();cb.waitUntilCompleted()
   precondition(cb.status == .completed,String(describing:cb.error))
  }
  var raw=Data(count:w*h*16);raw.withUnsafeMutableBytes{t.getBytes($0.baseAddress!,bytesPerRow:w*16,from:MTLRegionMake2D(0,0,w,h),mipmapLevel:0)}
  try raw.write(to:URL(fileURLWithPath:"\(enc)-\(mode).bin"))
  print(enc,mode,raw.count)
 }
}

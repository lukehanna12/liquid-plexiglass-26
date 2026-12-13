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
fragment half4 clipCircle(Lin i [[stage_in]],texture2d<half,access::read> input [[texture(0)]],texture2d<half,access::read> before [[texture(1)]]){
 float len=fast::sqrt(dot(i.texcoord0A_lin,i.texcoord0A_lin));
 half a=half(saturate((1-len)/max(fwidth(len),.0001f)+.5f));
 half4 x=before.read(uint2(i.position.xy)),y=input.read(uint2(i.position.xy)); return fma(y,half4(a),fma(-x,half4(a),x));
}
fragment half4 coverage(Lin i [[stage_in]]){
 float len=fast::sqrt(dot(i.texcoord0A_lin,i.texcoord0A_lin));
 return half4(half(saturate((1-len)/max(fwidth(len),.0001f)+.5f)));
}
""",options:nil)
let c=try JSONSerialization.jsonObject(with:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1]))) as! [String:Any]
let w=c["width"] as! Int,h=c["height"] as! Int,s=c["scissor"] as! [Int]
func b(_ k:String)->Data{Data(base64Encoded:c[k] as! String)!}
let input=try Data(contentsOf:URL(fileURLWithPath:c["input"] as! String))
let ref=try Data(contentsOf:URL(fileURLWithPath:c["reference"] as! String))
let td=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba16Float,width:w,height:h,mipmapped:false)
td.storageMode = .shared;td.usage=[.renderTarget,.shaderRead]
let t=d.makeTexture(descriptor:td)!,i=d.makeTexture(descriptor:td)!,bfr=d.makeTexture(descriptor:td)!
let region=MTLRegionMake2D(0,0,w,h)
input.withUnsafeBytes{i.replace(region:region,mipmapLevel:0,withBytes:$0.baseAddress!,bytesPerRow:w*8)}
let pre=try Data(contentsOf:URL(fileURLWithPath:c["before"] as! String))
pre.withUnsafeBytes{bfr.replace(region:region,mipmapLevel:0,withBytes:$0.baseAddress!,bytesPerRow:w*8)}
let idx=b("indices"),ib=idx.withUnsafeBytes{d.makeBuffer(bytes:$0.baseAddress!,length:$0.count,options:.storageModeShared)!}
for mode in ["clipCircle","coverage"]{
 input.withUnsafeBytes{t.replace(region:region,mipmapLevel:0,withBytes:$0.baseAddress!,bytesPerRow:w*8)}
 let pd=MTLRenderPipelineDescriptor();pd.vertexFunction=vertex;pd.fragmentFunction=diag.makeFunction(name:mode);pd.vertexDescriptor=vd;pd.colorAttachments[0].pixelFormat = .rgba16Float
 let p=try d.makeRenderPipelineState(descriptor:pd)
 let rp=MTLRenderPassDescriptor();rp.colorAttachments[0].texture=t;rp.colorAttachments[0].loadAction=mode=="coverage" ? .clear:.load;rp.colorAttachments[0].clearColor=MTLClearColorMake(1,1,1,1);rp.colorAttachments[0].storeAction = .store
 let cb=q.makeCommandBuffer()!,e=cb.makeRenderCommandEncoder(descriptor:rp)!
 e.setRenderPipelineState(p);e.setScissorRect(MTLScissorRect(x:s[0],y:s[1],width:s[2],height:s[3]))
 for (key,n) in [("vertex/1",30),("vertex/2",2),("vertex/3",3)]{b(key).withUnsafeBytes{e.setVertexBytes($0.baseAddress!,length:$0.count,index:n)}}
 e.setFragmentTexture(i,index:0);e.setFragmentTexture(bfr,index:1)
 e.drawIndexedPrimitives(type:.triangle,indexCount:idx.count/2,indexType:.uint16,indexBuffer:ib,indexBufferOffset:0);e.endEncoding();cb.commit();cb.waitUntilCompleted()
 precondition(cb.status == .completed,String(describing:cb.error))
 var raw=Data(count:w*h*8);raw.withUnsafeMutableBytes{t.getBytes($0.baseAddress!,bytesPerRow:w*8,from:region,mipmapLevel:0)}
 try raw.write(to:URL(fileURLWithPath:(c["name"] as! String)+"-"+mode+".bin"))
 if mode=="clipCircle"{let a=raw.withUnsafeBytes{Array($0.bindMemory(to:UInt16.self))},b=ref.withUnsafeBytes{Array($0.bindMemory(to:UInt16.self))};print("equal",zip(a,b).filter{$0==$1}.count,a.count)}
}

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
let cases=try JSONSerialization.jsonObject(with:Data(contentsOf:URL(fileURLWithPath:"cases.json"))) as! [[String:Any]]
for c in cases {
 let enc=c["enc"] as! Int,w=c["width"] as! Int,h=c["height"] as! Int,s=c["scissor"] as! [Int]
 let exp=[UInt16](unsafeUninitializedCapacity:w*h*4){a,n in let b=try! Data(contentsOf:URL(fileURLWithPath:"\(enc)-expected.bin"));b.copyBytes(to:UnsafeMutableRawBufferPointer(a));n=w*h*4}
 for mode in ["native","geometry"] {
  let td=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba16Float,width:w,height:h,mipmapped:false);td.storageMode = .shared;td.usage=[.renderTarget,.shaderRead];let t=d.makeTexture(descriptor:td)!
  for (j,z) in (c["draws"] as! [[String:Any]]).enumerated(){
   let op=UInt8(z["op"] as! Int)
   let f=try specialize("fixed_frag_lph_cph",[0:0,3:0,4:0,5:1,12:0,28:mode=="geometry" ? 1:65,29:62,32:1,34:0,35:1,38:1,39:1,46:0,47:op,49:0,51:0,53:1,54:0])
   let pd=MTLRenderPipelineDescriptor();pd.vertexFunction=vertex;pd.fragmentFunction=f;pd.vertexDescriptor=vd;pd.colorAttachments[0].pixelFormat = .rgba16Float
   let p=try d.makeRenderPipelineState(descriptor:pd)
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
  var raw=Data(count:w*h*8);raw.withUnsafeMutableBytes{t.getBytes($0.baseAddress!,bytesPerRow:w*8,from:MTLRegionMake2D(0,0,w,h),mipmapLevel:0)}
  try raw.write(to:URL(fileURLWithPath:"\(enc)-\(mode).bin"))
  let a=raw.withUnsafeBytes{Array($0.bindMemory(to:UInt16.self))}
  var n=0,m=0,first:[String]=[]
  for y in s[1]..<(s[1]+s[3]){for x in s[0]..<(s[0]+s[2]){for k in 0..<4{let i=(y*w+x)*4+k;n+=1;if a[i]==exp[i]{m+=1}else if first.count<8{first.append("\(x),\(y),\(k):\(a[i])/\(exp[i])")}}}}
  print(enc,mode,m,n,first)
 }
}

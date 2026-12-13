import Foundation
import Metal
let d=MTLCreateSystemDefaultDevice()!,q=d.makeCommandQueue()!
let lib=try d.makeLibrary(URL:URL(fileURLWithPath:"/System/Library/Frameworks/QuartzCore.framework/Resources/default.metallib"))
let cases=try JSONSerialization.jsonObject(with:Data(contentsOf:URL(fileURLWithPath:"cases.json"))) as! [[String:Any]]
func read(_ p:String)throws->Data{try Data(contentsOf:URL(fileURLWithPath:p))}
func texture(_ w:Int,_ h:Int,_ raw:Data)->MTLTexture{
 precondition(raw.count==w*h*8)
 let td=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba16Float,width:w,height:h,mipmapped:false);td.storageMode = .shared;td.usage=[.renderTarget,.shaderRead]
 let t=d.makeTexture(descriptor:td)!;raw.withUnsafeBytes{t.replace(region:MTLRegionMake2D(0,0,w,h),mipmapLevel:0,withBytes:$0.baseAddress!,bytesPerRow:w*8)};return t
}
func words(_ b:Data)->[UInt16]{b.withUnsafeBytes{Array($0.bindMemory(to:UInt16.self))}}
for c in cases{
 let enc=c["name"] as! String,w=c["width"] as! Int,h=c["height"] as! Int
 let src=c["source"] as! [String:Any],s=texture(src["width"] as! Int,src["height"] as! Int,try read(src["file"] as! String))
 let dest=try read(c["destination"] as! String),want=words(try read(c["expected"] as! String))
 var baseline=[UInt16]()
 for mode in ["original","normalized"]{
  let t=texture(w,h,dest)
  let rp=MTLRenderPassDescriptor();rp.colorAttachments[0].texture=t;rp.colorAttachments[0].loadAction = .load;rp.colorAttachments[0].storeAction = .store
  let cb=q.makeCommandBuffer()!,e=cb.makeRenderCommandEncoder(descriptor:rp)!
  for z in c["draws"] as! [[String:Any]]{
   let frag=z["fragment"] as! String
   let pd=MTLRenderPipelineDescriptor();pd.vertexFunction=lib.makeFunction(name:"sdf_filter_vert_lph")!;pd.fragmentFunction=lib.makeFunction(name:frag)!
   let vd=MTLVertexDescriptor();for (i,f,o) in [(0,MTLVertexFormat.float4,0),(1,.float2,16),(2,.float2,24),(3,.half4,32)]{vd.attributes[i].format=f;vd.attributes[i].offset=o;vd.attributes[i].bufferIndex=1};vd.layouts[1].stride=48;pd.vertexDescriptor=vd
   let a=pd.colorAttachments[0]!;a.pixelFormat = .rgba16Float;a.isBlendingEnabled=true;a.sourceRGBBlendFactor = .one;a.destinationRGBBlendFactor = .oneMinusSourceAlpha;a.sourceAlphaBlendFactor = .one;a.destinationAlphaBlendFactor = .oneMinusSourceAlpha
   let p=try d.makeRenderPipelineState(descriptor:pd)
   e.setRenderPipelineState(p);let sc=z["scissor"] as! [Int];e.setScissorRect(MTLScissorRect(x:sc[0],y:sc[1],width:sc[2],height:sc[3]))
   func b(_ k:String)->Data{Data(base64Encoded:z[k] as! String)!}
   for i in 1...3{b("vertex/\(i)").withUnsafeBytes{e.setVertexBytes($0.baseAddress!,length:$0.count,index:i)}}
   var u=b("uniform")
   if mode=="normalized"{
    func put(_ offset:Int,_ value:Float){var x=value;withUnsafeBytes(of:&x){u.replaceSubrange((48+offset)..<(48+offset+4),with:$0)}}
    if frag.hasPrefix("glass_background"){put(60,1);put(52,1)}else{put(20,0);put(32,0)}
   }
   u.withUnsafeBytes{e.setFragmentBytes($0.baseAddress!,length:$0.count,index:1)}
   b("edr").withUnsafeBytes{e.setFragmentBytes($0.baseAddress!,length:$0.count,index:6)}
   e.setFragmentTexture(s,index:3)
   let count=z["count"] as! Int
   if z["indices"] != nil{let idx=b("indices"),ib=idx.withUnsafeBytes{d.makeBuffer(bytes:$0.baseAddress!,length:$0.count,options:.storageModeShared)!};e.drawIndexedPrimitives(type:.triangle,indexCount:count,indexType:.uint16,indexBuffer:ib,indexBufferOffset:0)}
   else{e.drawPrimitives(type:.triangle,vertexStart:0,vertexCount:count)}
  }
  e.endEncoding();cb.commit();cb.waitUntilCompleted();precondition(cb.status == .completed,String(describing:cb.error))
  var raw=Data(count:w*h*8);raw.withUnsafeMutableBytes{t.getBytes($0.baseAddress!,bytesPerRow:w*8,from:MTLRegionMake2D(0,0,w,h),mipmapLevel:0)}
  try raw.write(to:URL(fileURLWithPath:"\(enc)-\(mode).bin"))
  let r=words(raw)
  if mode=="original"{baseline=r}
  let n=zip(r,baseline).filter{$0==$1}.count,m=zip(r,want).filter{$0==$1}.count,changed=zip(r,words(dest)).filter{$0 != $1}.count
  print(enc,mode,"same",n,r.count,"live",m,"changed",changed)
 }
}

import Foundation
import Metal
let d=MTLCreateSystemDefaultDevice()!,q=d.makeCommandQueue()!
precondition(d.name=="Apple M2")
let l=try d.makeLibrary(URL:URL(fileURLWithPath:"/System/Library/Frameworks/QuartzCore.framework/Resources/default.metallib"))
func specialize(_ name:String,_ overrides:[Int:UInt8])throws->MTLFunction{
 let f=l.makeFunction(name:name)!,c=MTLFunctionConstantValues()
 for k in f.functionConstantsDictionary.values {if k.required || overrides[k.index] != nil {var v=overrides[k.index] ?? 0;c.setConstantValue(&v,type:k.type,index:k.index)}}
 return try l.makeFunction(name:name,constantValues:c)
}
let vertex=try specialize("fixed_vert_lph_spc",[0:0,3:0,46:0,53:1,54:0])
let vd=MTLVertexDescriptor()
for (i,fmt,off) in [(0,MTLVertexFormat.float4,0),(1,.float2,16),(2,.float2,24),(3,.half4,32)] {vd.attributes[i].format=fmt;vd.attributes[i].offset=off;vd.attributes[i].bufferIndex=30}
vd.layouts[30].stride=40
var pipes=[Int:MTLRenderPipelineState]()
for op:UInt8 in [20,21] {
 let pd=MTLRenderPipelineDescriptor();pd.vertexFunction=vertex;pd.fragmentFunction=try specialize("fixed_frag_lph_cph",[0:0,3:0,4:0,5:1,28:1,29:62,32:1,34:0,35:1,38:1,39:1,46:0,47:op,49:0,51:0,53:1,54:0]);pd.vertexDescriptor=vd;pd.colorAttachments[0].pixelFormat = .rgba16Float
 pipes[Int(op)]=try d.makeRenderPipelineState(descriptor:pd)
}
struct Case:Decodable{let name:String;let width:Int;let height:Int;let rect:[Float];let half:[Float];let lanes:[Float];let extent:Float;let whole:Bool}
let cases=try JSONDecoder().decode([Case].self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1])))
let outDir=URL(fileURLWithPath:CommandLine.arguments[2]);try FileManager.default.createDirectory(at:outDir,withIntermediateDirectories:true)
let uv:[Float]=[1,1,0,0,1,1,0,0],m:[Float]=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]
for c in cases {
 let w=c.width,h=c.height,row=((w*8+255)/256)*256
 let cx=c.rect[0]+c.half[0],cy=c.rect[1]+c.half[1]
 let x0=c.rect[0]-9,x1=c.rect[0]+2*c.half[0]+9,y0=c.rect[1]-9,y1=c.rect[1]+2*c.half[1]+9
 let cutx=min(c.extent,c.half[0]),cuty=min(c.extent,c.half[1])
 let xs=c.whole ? [x0,x1]:[x0,c.rect[0]+cutx,c.rect[0]+2*c.half[0]-cutx,x1]
 let ys=c.whole ? [y0,y1]:[y0,c.rect[1]+cuty,c.rect[1]+2*c.half[1]-cuty,y1]
 let n=xs.count;var vertices=Data()
 for y in ys {for x in xs {
  let a:[Float]=[2*x/Float(w)-1,1-2*y/Float(h),0,1,x-cx,y-cy,0,0];vertices.append(a.withUnsafeBytes{Data($0)})
  let color:[Float16]=[1,1,1,1];vertices.append(color.withUnsafeBytes{Data($0)})
 }}
 func inds(_ cells:[Int])->[UInt16]{
  cells.flatMap{i->[UInt16] in let a=UInt16(i/n*(n)+i%n);return [a,a+1,a+UInt16(n+1),a+UInt16(n+1),a+UInt16(n),a]}
 }
 // Grid cells indexed by vertex index. Four corners and five complementary cells.
 let draws:[(Int,[UInt16])]=c.whole ? [(21,inds([0]))]:[(21,inds([0,2,8,10])),(20,inds([1,4,5,6,9]))]
 var u=[Float](repeating:0,count:64);u.replaceSubrange(0..<4,with:[c.half[0],c.half[1],0,0]);u.replaceSubrange(4..<8,with:[1,0,0,-1]);u.replaceSubrange(8..<12,with:c.lanes)
 for mode in [MTLTextureCompressionType.lossless,.lossy]{
  let td=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba16Float,width:w,height:h,mipmapped:false);td.storageMode = .private;td.usage=[.renderTarget,.shaderRead];td.compressionType=mode
  let t=d.makeTexture(descriptor:td)!,rb=d.makeBuffer(length:row*h,options:.storageModeShared)!,rp=MTLRenderPassDescriptor();rp.colorAttachments[0].texture=t;rp.colorAttachments[0].loadAction = .clear;rp.colorAttachments[0].clearColor=MTLClearColorMake(0,0,0,0);rp.colorAttachments[0].storeAction = .store
  let cb=q.makeCommandBuffer()!,e=cb.makeRenderCommandEncoder(descriptor:rp)!
  vertices.withUnsafeBytes{e.setVertexBytes($0.baseAddress!,length:$0.count,index:30)};e.setVertexBytes(m,length:64,index:2);e.setVertexBytes(uv,length:32,index:3);e.setFragmentBytes(u,length:256,index:1)
  for (op,indices) in draws{
   e.setRenderPipelineState(pipes[op]!)
   let ib=indices.withUnsafeBytes{d.makeBuffer(bytes:$0.baseAddress!,length:$0.count,options:.storageModeShared)!}
   e.drawIndexedPrimitives(type:.triangle,indexCount:indices.count,indexType:.uint16,indexBuffer:ib,indexBufferOffset:0)
  }
  e.endEncoding()
  let b=cb.makeBlitCommandEncoder()!;b.copy(from:t,sourceSlice:0,sourceLevel:0,sourceOrigin:MTLOriginMake(0,0,0),sourceSize:MTLSizeMake(w,h,1),to:rb,destinationOffset:0,destinationBytesPerRow:row,destinationBytesPerImage:row*h);b.endEncoding();cb.commit();cb.waitUntilCompleted();precondition(cb.status == .completed)
  var out=Data();for y in 0..<h{out.append(Data(bytes:rb.contents().advanced(by:y*row),count:w*8))}
  try out.write(to:outDir.appendingPathComponent("\(c.name)-\(mode.rawValue).bin"))
 }
}

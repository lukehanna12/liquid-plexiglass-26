import Foundation
import Metal
let d=MTLCreateSystemDefaultDevice()!,q=d.makeCommandQueue()!
let l=try d.makeLibrary(URL:URL(fileURLWithPath:"/System/Library/Frameworks/QuartzCore.framework/Resources/default.metallib"))
func specialize(_ name:String,_ overrides:[Int:UInt8])throws->MTLFunction{
 let f=l.makeFunction(name:name)!,c=MTLFunctionConstantValues()
 for k in f.functionConstantsDictionary.values {
  if k.required || overrides[k.index] != nil {
   var v=overrides[k.index] ?? 0
   c.setConstantValue(&v,type:k.type,index:k.index)
  }
 }
 return try l.makeFunction(name:name,constantValues:c)
}
let vertex=try specialize("fixed_vert_lph_spc",[0:0,3:0,46:0,53:1,54:0])
print("vertex",vertex.name,vertex.vertexAttributes!.map{[$0.name,String($0.attributeIndex),String($0.attributeType.rawValue),String($0.isActive)]})
let vd=MTLVertexDescriptor()
for (i,fmt,off) in [(0,MTLVertexFormat.float4,0),(1,.float2,16),(2,.float2,24),(3,.half4,32)] {vd.attributes[i].format=fmt;vd.attributes[i].offset=off;vd.attributes[i].bufferIndex=30}
vd.layouts[30].stride=40
let w=32,h=24
let outDir=URL(fileURLWithPath:CommandLine.arguments[1]);try FileManager.default.createDirectory(at:outDir,withIntermediateDirectories:true)
for op:UInt8 in [20,21,22] {
 for v in 0..<6 {
 do {
 let fragment=try specialize("fixed_frag_lph_cph",[0:0,3:0,4:0,5:1,28:1,29:62,32:1,34:0,35:1,38:1,39:1,46:0,47:op,49:0,51:0,53:1,54:0])
 let pd=MTLRenderPipelineDescriptor();pd.vertexFunction=vertex;pd.fragmentFunction=fragment;pd.vertexDescriptor=vd;pd.colorAttachments[0].pixelFormat = .rgba16Float
 var ref:MTLRenderPipelineReflection?
 let p=try d.makeRenderPipelineState(descriptor:pd,options:[.argumentInfo,.bufferTypeInfo],reflection:&ref)
 print("pipeline",op,(ref?.fragmentArguments ?? []).map{[$0.name,String($0.index),String($0.isActive)]},(ref?.vertexArguments ?? []).map{[$0.name,String($0.index),String($0.isActive)]})
 var vertices=Data()
 for (x,y,u,v): (Float,Float,Float,Float) in [(-1,1,-16,-12),(1,1,16,-12),(1,-1,16,12),(-1,-1,-16,12)] {
  let a:[Float]=[x,y,0,1,u,v,0,0];vertices.append(a.withUnsafeBytes{Data($0)})
  let c:[Float16]=[1,1,1,1];vertices.append(c.withUnsafeBytes{Data($0)})
 }
 let uv:[Float]=[1,1,0,0,1,1,0,0],m:[Float]=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]
 let indices:[UInt16]=[0,1,2,2,3,0],ib=indices.withUnsafeBytes{d.makeBuffer(bytes:$0.baseAddress!,length:$0.count,options:.storageModeShared)!}
 var u=[Float](repeating:0,count:64)
 let ext:[[Float]]=[[9.375,6.625,0,0.125],[13.25,8.125,0,0.625],[7.125,10.375,0,0],[11.75,4.875,0,0.375],[10.25,7.75,0,0.875],[8.625,9.375,0,0.5]]
 let mats:[[Float]]=[[1,0,0,1],[0,-1,1,0],[0.625,0.125,-0.25,0.875],[1,0,0,1],[0.5,0.5,-0.5,0.5],[0.875,-0.125,0.125,0.875]]
 let equal:[[Float]]=[[0.375,0.625,2.875,0],[0.875,0.125,5.125,0],[0.625,0.375,1.875,0],[1,0,3.125,0],[0.25,0.5,4.625,0],[0,0.75,3.875,0]]
 let unequal:[[Float]]=[[1.25,2.75,3.125,4.625],[-2.125,-3.875,-4.25,-5.5],[4.5,1.125,2.875,3.25],[-1.25,2.125,-3.625,4.75],[3.125,4.625,2.375,1.875],[-4.25,-2.125,-3.875,-1.5]]
 u.replaceSubrange(0..<4,with:ext[v])
 u.replaceSubrange(4..<8,with:mats[v])
 u.replaceSubrange(8..<12,with:op==22 ? unequal[v]:equal[v])
 let td=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba16Float,width:w,height:h,mipmapped:false);td.storageMode = .shared;td.usage = .renderTarget
 let t=d.makeTexture(descriptor:td)!,rp=MTLRenderPassDescriptor();rp.colorAttachments[0].texture=t;rp.colorAttachments[0].loadAction = .clear;rp.colorAttachments[0].storeAction = .store
 let cb=q.makeCommandBuffer()!,e=cb.makeRenderCommandEncoder(descriptor:rp)!
 e.setRenderPipelineState(p);vertices.withUnsafeBytes{e.setVertexBytes($0.baseAddress!,length:$0.count,index:30)};e.setVertexBytes(m,length:64,index:2);e.setVertexBytes(uv,length:32,index:3);e.setFragmentBytes(u,length:256,index:1)
 e.drawIndexedPrimitives(type:.triangle,indexCount:6,indexType:.uint16,indexBuffer:ib,indexBufferOffset:0);e.endEncoding();cb.commit();cb.waitUntilCompleted()
 guard cb.status == .completed else{print("failed",op,cb.error as Any);continue}
 var raw=Data(count:w*h*8);raw.withUnsafeMutableBytes{t.getBytes($0.baseAddress!,bytesPerRow:w*8,from:MTLRegionMake2D(0,0,w,h),mipmapLevel:0)}
 try raw.write(to:outDir.appendingPathComponent("op-\(op)-\(v).bin"))
 print("done",op)
 } catch {print("error",op,error)}
 }
}

import Foundation
import Metal
let d=MTLCreateSystemDefaultDevice()!;precondition(d.name=="Apple M2")
let q=d.makeCommandQueue()!,lib=try d.makeLibrary(URL:URL(fileURLWithPath:"/System/Library/Frameworks/QuartzCore.framework/Resources/default.metallib"))
let vd=MTLVertexDescriptor()
for (i,fmt,off) in [(0,MTLVertexFormat.float4,0),(1,.float2,16),(2,.float2,24)] {vd.attributes[i].format=fmt;vd.attributes[i].offset=off;vd.attributes[i].bufferIndex=30}
vd.layouts[30].stride=32
func pipe(_ name:String)throws->MTLRenderPipelineState{
 let p=MTLRenderPipelineDescriptor();p.vertexDescriptor=vd;p.vertexFunction=lib.makeFunction(name:"variable_blur_vert_lph");p.fragmentFunction=lib.makeFunction(name:name);p.colorAttachments[0].pixelFormat = .rgba16Float
 return try d.makeRenderPipelineState(descriptor:p)
}
let field=try pipe("sdf_gen_field_lph"),grad=try pipe("sdf_gen_gradients_lph")
let verts:[Float]=[-1,1,0,1,0,0,0,0,1,1,0,1,1,0,1,0,1,-1,0,1,1,1,1,1,-1,-1,0,1,0,1,0,1]
let ident:[Float]=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],tm:[Float]=[1,1,0,0,1,1,0,0]
let idx:[UInt16]=[0,1,2,2,3,0]
let ib=idx.withUnsafeBytes{d.makeBuffer(bytes:$0.baseAddress!,length:$0.count,options:.storageModeShared)!}
struct Case:Decodable{let name:String;let width:Int;let height:Int;let coords:[UInt32];let image:[UInt16];let u:[Float];let g:[Float]}
let a=CommandLine.arguments,cs=try JSONDecoder().decode([Case].self,from:Data(contentsOf:URL(fileURLWithPath:a[1]))),dir=URL(fileURLWithPath:a[2])
try FileManager.default.createDirectory(at:dir,withIntermediateDirectories:true)
func tex(_ w:Int,_ h:Int,_ fmt:MTLPixelFormat,_ usage:MTLTextureUsage)->MTLTexture {
 let td=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:fmt,width:w,height:h,mipmapped:false);td.storageMode = .shared;td.usage=usage;return d.makeTexture(descriptor:td)!
}
func draw(_ c:Case,_ p:MTLRenderPipelineState,_ s:MTLTexture,_ t:MTLTexture,_ u:[Float])throws->MTLTexture {
 let o=tex(c.width,c.height,.rgba16Float,[.shaderRead,.renderTarget])
 let rp=MTLRenderPassDescriptor();rp.colorAttachments[0].texture=o;rp.colorAttachments[0].loadAction = .clear;rp.colorAttachments[0].storeAction = .store
 let cb=q.makeCommandBuffer()!,e=cb.makeRenderCommandEncoder(descriptor:rp)!
 e.setRenderPipelineState(p);e.setVertexBytes(verts,length:verts.count*4,index:30);e.setVertexBytes(ident,length:64,index:2);e.setVertexBytes(tm,length:32,index:3)
 e.setFragmentTexture(s,index:3);e.setFragmentTexture(t,index:4);e.setFragmentBytes(u,length:16,index:1)
 e.drawIndexedPrimitives(type:.triangle,indexCount:6,indexType:.uint16,indexBuffer:ib,indexBufferOffset:0);e.endEncoding();cb.commit();cb.waitUntilCompleted();precondition(cb.status == .completed,String(describing:cb.error));return o
}
func save(_ t:MTLTexture,_ n:String)throws{var data=Data(count:t.width*t.height*8);data.withUnsafeMutableBytes{t.getBytes($0.baseAddress!,bytesPerRow:t.width*8,from:MTLRegionMake2D(0,0,t.width,t.height),mipmapLevel:0)};try data.write(to:dir.appendingPathComponent(n+".bin"))}
for c in cs {
 let w=c.width,h=c.height
 let coords=tex(w,h,.rg32Uint,.shaderRead),img=tex(w,h,.rgba16Float,.shaderRead)
 c.coords.withUnsafeBytes{coords.replace(region:MTLRegionMake2D(0,0,w,h),mipmapLevel:0,withBytes:$0.baseAddress!,bytesPerRow:w*8)}
 c.image.withUnsafeBytes{img.replace(region:MTLRegionMake2D(0,0,w,h),mipmapLevel:0,withBytes:$0.baseAddress!,bytesPerRow:w*8)}
 let f=try draw(c,field,coords,img,c.u);try save(f,c.name+"-field")
 let g=try draw(c,grad,f,f,c.g);try save(g,c.name+"-gradient")
}
print("completed",cs.count)

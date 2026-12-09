import Foundation
import Metal
let d=MTLCreateSystemDefaultDevice()!,q=d.makeCommandQueue()!
precondition(d.name=="Apple M2")
let source="""
#include <metal_stdlib>
using namespace metal;
half3 corner(float2 p,float2 ext,float r,float2 b) {
 r=abs(r);
 float k=r*1.5286649465560913f;
 float adj=mix(k,r,max(b.x,b.y));
 float2 h=p-ext+adj;
 float2 n=abs(max(float2(0),(p-ext+k)/k));
 float rad=fast::sqrt(dot(n,n));
 float big=max(n.x,n.y),u=big==0?0:saturate(min(n.x,n.y)/big);
 float poly=((((3.1560099124908447f-.9260540008544922f*u)*u-3.6412200927734375f)*u+1.268030047416687f)*u+.2685309946537018f);
 float round=rad+1.0f-1.0f/(1.0f-u*u*saturate(rad)*poly);
 float2 v=max(float2(0),n*1.5286649465560913f-.5286650061607361f);
 float smooth=fast::sqrt(dot(v,v))*.6541655659675598f+.3458344340324402f;
 float s=n.y>n.x?1.0f:-1.0f;
 half distance=half(min(max(half(h.x),half(h.y)),half(0)))+half(k*float(half(mix(mix(round,smooth,b.x),mix(round,smooth,b.y),saturate(s*u+(.5f-s)))-1)));
 float2 z=max(float2(0),h);
 half2 norm=half2(z*fast::rsqrt(dot(z,z)));
 norm=norm.x+norm.y>0?norm:(h.x>h.y?half2(1,0):half2(0,1));
 return half3(distance,norm);
}

struct In {float4 position [[attribute(0)]];float2 point [[attribute(1)]];};
struct Out {float4 position [[position]];float2 point;};
vertex Out v(In in [[stage_in]]) {return Out{in.position,in.point};}
fragment half4 f20(Out in [[stage_in]],constant float4* u [[buffer(1)]]) {
 float2 p=in.point;
 half2 e=half2(abs(p)-u[0].xy);
 half2 n=e.x>e.y?half2(p.x>=0?1:-1,0):half2(0,p.y>=0?1:-1);
 float2 radial=float2(p.x,p.y*u[0].x/u[0].y);
 n=mix(n,half2(radial*fast::rsqrt(dot(radial,radial))),half(u[0].w));
 n*=rsqrt(dot(n,n));
 return half4(max(e.x,e.y),half(dot(float2(n),u[1].xy)),half(dot(float2(n),u[1].zw)),1);
}
fragment half4 f21(Out in [[stage_in]],constant float4* u [[buffer(1)]]) {
 float2 p=in.point;
 half3 z=corner(abs(p),u[0].xy,u[2].z,u[2].xy);
 half2 n=z.yz*half2(p.x>=0?1:-1,p.y>=0?1:-1);float2 radial=float2(p.x,p.y*u[0].x/u[0].y);
 n=mix(n,half2(radial*fast::rsqrt(dot(radial,radial))),half(u[0].w));
 n*=rsqrt(dot(n,n));
 return half4(z.x,half(dot(float2(n),u[1].xy)),half(dot(float2(n),u[1].zw)),1);
}
"""
let options=MTLCompileOptions();options.mathMode = .fast
let lib=try d.makeLibrary(source:source,options:options),vertex=lib.makeFunction(name:"v")!
let vd=MTLVertexDescriptor()
for (i,fmt,off) in [(0,MTLVertexFormat.float4,0),(1,.float2,16),(2,.float2,24),(3,.half4,32)] {vd.attributes[i].format=fmt;vd.attributes[i].offset=off;vd.attributes[i].bufferIndex=30}
vd.layouts[30].stride=40
var pipes=[Int:MTLRenderPipelineState]()
for op:UInt8 in [20,21] {
 let pd=MTLRenderPipelineDescriptor();pd.vertexFunction=vertex;pd.fragmentFunction=lib.makeFunction(name:"f\(op)")!;pd.vertexDescriptor=vd;pd.colorAttachments[0].pixelFormat = .rgba16Float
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
  let a:[Float]=[2*x/Float(w)-1,1-2*y/Float(h),0,1,x-cx,cy-y,0,0];vertices.append(a.withUnsafeBytes{Data($0)})
  let color:[Float16]=[1,1,1,1];vertices.append(color.withUnsafeBytes{Data($0)})
 }}
 func inds(_ cells:[Int])->[UInt16]{
  cells.flatMap{i->[UInt16] in let a=UInt16(i/n*(n)+i%n);return [a,a+1,a+UInt16(n+1),a+UInt16(n+1),a+UInt16(n),a]}
 }
 // Grid cells indexed by vertex index. Four corners and five complementary cells.
 let draws:[(Int,[UInt16])]=c.whole ? [(21,inds([0]))]:[(21,inds([0,2,8,10])),(20,inds([1,4,5,6,9]))]
 var u=[Float](repeating:0,count:64);u.replaceSubrange(0..<4,with:[c.half[0],c.half[1],0,0]);u.replaceSubrange(4..<8,with:[1,0,0,1]);u.replaceSubrange(8..<12,with:c.lanes)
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

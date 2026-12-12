import Foundation
import Metal
let d=MTLCreateSystemDefaultDevice()!,q=d.makeCommandQueue()!
let library=try d.makeLibrary(source:"""
#include <metal_stdlib>
using namespace metal;
struct V {float4 position [[position]];};
vertex V full(uint i [[vertex_id]]) {return {float4(float2(i==1?3:-1,i==2?3:-1),0,1)};}
struct U {float2 center;float2 extent;float radius;float blend;float height;float curve;uint mode;};
half3 supercircle(float2 p,float2 extent,float radius,float2 blend) {
 float k=1.5286649465560913f*abs(radius);
 float2 local=p-extent+mix(k,abs(radius),max(blend.x,blend.y));
 float2 q=abs(max(float2(0),(p-extent+k)/k));
 float len=sqrt(dot(q,q)),hi=max(q.x,q.y),lo=min(q.x,q.y);
 float t=hi==0?0:saturate(lo/hi);
 float poly=(((3.1560099124908447f-.9260540008544922f*t)*t-3.6412200927734375f)*t+1.268030047416687f)*t+.2685309946537018f;
 float s=len+1-1/(1-t*t*saturate(len)*poly);
 float2 v=max(float2(0),q*1.5286649465560913f-.5286650061607361f);
 float c=sqrt(dot(v,v))*.6541655659675598f+.3458344340324402f;
 float side=q.y>q.x?1:-1;
 half a=half(mix(mix(s,c,blend.x),mix(s,c,blend.y),saturate(.5f-side+side*t))-1);
 half2 n=half2(normalize(max(local,float2(0))));
 if(!(n.x+n.y>0))n=local.x>local.y?half2(1,0):half2(0,1);
 half distance=min(half(0),max(half(local.x),half(local.y)))+half(k*float(a));
 return half3(distance,n);
}
fragment half4 lens(V i [[stage_in]],constant U &u [[buffer(0)]]) {
 float2 p=i.position.xy-u.center,extent=u.extent;
 half3 g;
 if(abs(p.x)<extent.x-u.radius*1.5286649465560913f){
  half2 delta=half2(abs(p)-extent);g=half3(max(delta.x,delta.y),delta.x>delta.y?half2(1,0):half2(0,1));
 }else g=supercircle(abs(p),extent,u.radius,float2(0,1));
 half2 n=g.yz*half2(p.x>=0?1:-1,p.y>=0?1:-1);
 half2 radial=half2(normalize(float2(p.x,p.y*extent.x/extent.y)));
 n=mix(n,radial,half(u.blend));n*=rsqrt(dot(n,n));
 half4 field=half4(g.x,n,1);
 if(u.mode==0)return field;
 float depth=-float(field.x),fw=max(fwidth(depth),.0001f);
 float t=saturate(depth/u.height);
 float m=mix(1-float(t<1)*.2928999960422516f,sqrt(1-(1-t)*(1-t)),u.curve);
 half2 z=half(1-m)*field.yz*half(saturate((u.height-depth)/fw+.5f));
 return half4(z,half(depth< -5?0:saturate(depth/fw+.5f)),1);
}
""",options:nil)
struct U {var center:SIMD2<Float>;var extent:SIMD2<Float>;var radius:Float;var blend:Float;var height:Float;var curve:Float;var mode:UInt32}
let pd=MTLRenderPipelineDescriptor();pd.vertexFunction=library.makeFunction(name:"full");pd.fragmentFunction=library.makeFunction(name:"lens");pd.colorAttachments[0].pixelFormat = .rgba16Float;let pipe=try d.makeRenderPipelineState(descriptor:pd)
for (enc,w,h,sx,sy,sw,sh,center,blend,height) in [(42,128,64,0,0,116,56,SIMD2<Float>(58,28),Float(0.5),Float(36)),(54,192,64,14,0,116,52,SIMD2<Float>(72,24),Float(0),Float(11.203125))] {
 for mode in 0...1 {
  var u=U(center:center,extent:SIMD2<Float>(58,28),radius:28,blend:blend,height:height,curve:1,mode:UInt32(mode))
  let td=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba16Float,width:w,height:h,mipmapped:false);td.storageMode = .shared;td.usage=[.renderTarget,.shaderRead];let tex=d.makeTexture(descriptor:td)!
  let rp=MTLRenderPassDescriptor();rp.colorAttachments[0].texture=tex;rp.colorAttachments[0].loadAction = .clear;rp.colorAttachments[0].storeAction = .store
  let cb=q.makeCommandBuffer()!,e=cb.makeRenderCommandEncoder(descriptor:rp)!;e.setRenderPipelineState(pipe);e.setScissorRect(MTLScissorRect(x:sx,y:sy,width:sw,height:sh));e.setFragmentBytes(&u,length:MemoryLayout<U>.stride,index:0);e.drawPrimitives(type:.triangle,vertexStart:0,vertexCount:3);e.endEncoding();cb.commit();cb.waitUntilCompleted();precondition(cb.status == .completed)
  var raw=Data(count:w*h*8);raw.withUnsafeMutableBytes{tex.getBytes($0.baseAddress!,bytesPerRow:w*8,from:MTLRegionMake2D(0,0,w,h),mipmapLevel:0)}
  try raw.write(to:URL(fileURLWithPath:"\(enc)-authored-\(mode).bin"))
  let want=try Data(contentsOf:URL(fileURLWithPath:"\(enc)-\(mode==0 ? "geometry":"native").bin"))
  let a=raw.withUnsafeBytes{Array($0.bindMemory(to:UInt16.self))},b=want.withUnsafeBytes{Array($0.bindMemory(to:UInt16.self))}
  var n=0,m=0,by=[0,0,0,0],maxError:Float=0
  for y in sy..<sy+sh{for x in sx..<sx+sw{for k in 0..<4{let i=(y*w+x)*4+k;n+=1;if a[i]==b[i]{m+=1}else{by[k]+=1;maxError=max(maxError,abs(Float(Float16(bitPattern:a[i]))-Float(Float16(bitPattern:b[i]))))}}}}
  print(enc,mode,m,n,by,maxError)
 }
}

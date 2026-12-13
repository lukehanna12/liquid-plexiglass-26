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
half3 supercircle(float2 p,float2 extent,float radius,float2 blend) {
 float k=1.5286649465560913f*abs(radius);
 float2 local=p-extent+mix(k,abs(radius),max(blend.x,blend.y));
 float2 q=abs(max(float2(0),(p-extent+k)/k));
 float len=fast::sqrt(dot(q,q)),hi=max(q.x,q.y),lo=min(q.x,q.y);
 float t=hi==0?0:saturate(lo/hi);
 float poly=(((3.1560099124908447f-.9260540008544922f*t)*t-3.6412200927734375f)*t+1.268030047416687f)*t+.2685309946537018f;
 float s=len+1-1/(1-t*t*saturate(len)*poly);
 float2 v=max(float2(0),q*1.5286649465560913f-.5286650061607361f);
 float c=fast::sqrt(dot(v,v))*.6541655659675598f+.3458344340324402f;
 float side=q.y>q.x?1:-1;
 half a=half(mix(mix(s,c,blend.x),mix(s,c,blend.y),saturate(.5f-side+side*t))-1);
 float2 z=max(local,float2(0));
 half2 n=half2(z*fast::rsqrt(dot(z,z)));
 if(!(n.x+n.y>0))n=local.x>local.y?half2(1,0):half2(0,1);
 half distance=min(half(0),max(half(local.x),half(local.y)))+half(k*float(a));
 return half3(distance,n);
}
half4 geom(float2 p,constant float4 *u,bool corner){
 float2 extent=u[0].xy;
 half3 g;
 if(corner)g=supercircle(abs(p),extent,u[2].z,u[2].xy);
 else{
  half2 delta=half2(abs(p)-extent);g=half3(max(delta.x,delta.y),delta.x>delta.y?half2(1,0):half2(0,1));
 }
 half2 n=g.yz*half2(p.x>=0?1:-1,p.y>=0?1:-1);
 float2 r=float2(p.x,p.y*extent.x/extent.y);
 half2 radial=half2(r*fast::rsqrt(dot(r,r)));
 n=mix(n,radial,half(u[0].w));n*=rsqrt(dot(n,n));
 return half4(g.x,half(dot(float2(n),u[1].xy)),half(dot(float2(n),u[1].zw)),1);
}
half4 profile(half4 g,half4 p,half4 r){
 float depth=float(-half(g.x+p.z)),edge=depth-float(p.w),fw=max(fwidth(edge),.0001f);
 float t=saturate(depth/float(p.x));
 float base=1-float(t<1)*.2928999960422516f;
 float m=mix(base,fast::sqrt(1-(1-t)*(1-t)),float(p.y));
 half2 n=half2(dot(g.yz,half2(r.x,-r.y)),dot(g.yz,r.yx));
 half2 z=half(1-m)*n*half(saturate((float(p.x)-depth)/fw+.5f));
 return half4(z,half(edge< -5?0:saturate(edge/fw+.5f)*float(g.w)),1);
}
half4 canonical(half4 v){ushort4 b=as_type<ushort4>(v);return as_type<half4>(select(b,ushort4(0),(b&ushort4(0x7fff))==ushort4(0)));}
fragment half4 corner(Lin i [[stage_in]],constant float4 *u [[buffer(1)]]){constant half4 *p=(constant half4*)(u+13);return profile(geom(i.texcoord0A_lin,u,true),p[0],p[1]);}
fragment half4 cornerGeneric(Lin i [[stage_in]],constant float4 *u [[buffer(1)]]){constant half4 *p=(constant half4*)(u+13);return canonical(profile(geom(i.texcoord0A_lin,u,true),p[0],p[1]));}
fragment half4 straightGeneric(Lin i [[stage_in]],constant float4 *u [[buffer(1)]]){constant half4 *p=(constant half4*)(u+13);return canonical(profile(geom(i.texcoord0A_lin,u,false),p[0],p[1]));}
fragment half4 straight(Lin i [[stage_in]],constant float4 *u [[buffer(1)]]){constant half4 *p=(constant half4*)(u+13);return profile(geom(i.texcoord0A_lin,u,false),p[0],p[1]);}
""",options:nil)
let cases=try JSONSerialization.jsonObject(with:Data(contentsOf:URL(fileURLWithPath:"cases.json"))) as! [[String:Any]]
for c in cases.filter({($0["enc"] as! Int)==54}) {
 let enc=c["enc"] as! Int,w=c["width"] as! Int,h=c["height"] as! Int,s=c["scissor"] as! [Int]

 for mode in ["authored-canonical"] {
  let td=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba16Float,width:w,height:h,mipmapped:false);td.storageMode = .shared;td.usage=[.renderTarget,.shaderRead];let t=d.makeTexture(descriptor:td)!
  for (j,z) in (c["draws"] as! [[String:Any]]).enumerated(){
   let op=UInt8(z["op"] as! Int)
   let f=diag.makeFunction(name:(op==21 ? "corner":"straight")+((z["generic"] as! Bool) ? "Generic":""))!
   let pd=MTLRenderPipelineDescriptor();pd.vertexFunction=vertex;pd.fragmentFunction=f;pd.vertexDescriptor=vd;pd.colorAttachments[0].pixelFormat = .rgba16Float
   let ar=try d.makeBinaryArchive(descriptor:MTLBinaryArchiveDescriptor());try ar.addRenderPipelineFunctions(descriptor:pd);try ar.serialize(to:URL(fileURLWithPath:"held-profile-final-"+String(op)+".archive"))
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
  print(enc,mode,raw.count)
 }
}

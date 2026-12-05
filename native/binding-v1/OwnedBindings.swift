// Owned invisible SwiftUI/CARenderer experiment. Public source/shape/tint
// interventions only. No display, active-window or protected-process access.
import Foundation
import AppKit
import SwiftUI
import QuartzCore
import Metal
import CryptoKit

struct Case:Codable {
 let id:String
 let style:String
 let scheme:String
 let shape:String
 let width:Double
 let height:Double
 let radius:Double
 let tint:[Double]?
 let tintSpace:String?
 let headroom:Double?
 let scale:Double
 let affine:[Double]
 let clip:Bool
 let interactive:Bool
 let content:Bool
 let format:String
 let seed:Int
}
@_cdecl("lp17_ready") @inline(never) func ready(){print("LP17_READY");fflush(stdout)}
@_cdecl("lp17_frame") @inline(never) func frame(_ i:Int32){print("LP17_FRAME",i);fflush(stdout)}
@_cdecl("lp17_end") @inline(never) func end(_ i:Int32){print("LP17_END",i);fflush(stdout)}
struct Triangle:Shape {
 func path(in r:CGRect)->Path{
  Path{p in p.move(to:CGPoint(x:r.midX,y:r.minY));p.addLine(to:CGPoint(x:r.maxX,y:r.maxY));p.addLine(to:CGPoint(x:r.minX,y:r.maxY));p.closeSubpath()}
 }
}
struct Diamond:Shape {
 func path(in r:CGRect)->Path{
  Path{p in p.move(to:CGPoint(x:r.midX,y:r.minY));p.addLine(to:CGPoint(x:r.maxX,y:r.midY));p.addLine(to:CGPoint(x:r.midX,y:r.maxY));p.addLine(to:CGPoint(x:r.minX,y:r.midY));p.closeSubpath()}
 }
}
struct Source:View{
 let seed:Int
 var body:some View {
  Canvas { context,sz in
   for j in 0..<8 {for i in 0..<12 {
    let ri:Int=(i*31+j*47+seed*13)%255
    let gi:Int=(i*71+j*29+seed*51)%255
    let bi:Int=(i*19+j*61+seed*37)%255
    let r=Double(ri)/255.0,g=Double(gi)/255.0,b=Double(bi)/255.0
    let rect=CGRect(x:Double(i)*sz.width/12,y:Double(j)*sz.height/8,width:sz.width/12+0.01,height:sz.height/8+0.01)
    context.fill(Path(rect),with:.color(Color(red:r,green:g,blue:b)))
   }}
  }
 }
}
struct Probe:View{
 let c:Case
 var shape:AnyShape{
  switch c.shape{
  case "rectangle":return AnyShape(Rectangle())
  case "capsule":return AnyShape(Capsule())
  case "circle":return AnyShape(Circle())
  case "rounded":return AnyShape(RoundedRectangle(cornerRadius:c.radius,style:.continuous))
  case "circular-rounded":return AnyShape(RoundedRectangle(cornerRadius:c.radius,style:.circular))
  case "uneven":return AnyShape(UnevenRoundedRectangle(topLeadingRadius:c.radius,bottomLeadingRadius:c.radius*0.5,bottomTrailingRadius:c.radius*1.5,topTrailingRadius:c.radius*2))
  case "triangle":return AnyShape(Triangle())
  case "diamond":return AnyShape(Diamond())
  default:fatalError("unknown public shape")
  }
 }
 var glass:Glass{
  var g:Glass=c.style=="regular" ? .regular:.clear
  if let t=c.tint{
   var color=Color(c.tintSpace=="p3" ? .displayP3:c.tintSpace=="linear" ? .sRGBLinear:.sRGB,red:t[0],green:t[1],blue:t[2],opacity:t[3])
   if let h=c.headroom{color=color.headroom(h)}
   g=g.tint(color)
  }
  return g.interactive(c.interactive)
 }
 var effect:some View{
  ZStack{
   if c.content{Text("Glass").font(.system(size:17,weight:.medium)).foregroundStyle(.primary)}
   else{Color.clear}
  }.frame(width:c.width,height:c.height).glassEffect(glass,in:shape)
   .transformEffect(CGAffineTransform(a:c.affine[0],b:c.affine[1],c:c.affine[2],d:c.affine[3],tx:c.affine[4],ty:c.affine[5]))
 }
 var body:some View{
  ZStack{
   Source(seed:c.seed)
   if c.clip{effect.frame(width:c.width*0.81,height:c.height*0.77).clipped()}
   else{effect}
  }.frame(width:384,height:288).environment(\.colorScheme,c.scheme=="dark" ? .dark:.light).environment(\.displayScale,c.scale)
 }
}
func emit(_ kind:String,_ data:[String:Any]){
 let bytes=try! JSONSerialization.data(withJSONObject:data,options:[.sortedKeys])
 print(kind+" "+String(decoding:bytes,as:UTF8.self));fflush(stdout)
}
func safe(_ x:Double)->Any {
 if x.isFinite{return x}
 return x.isNaN ? "nan":x<0 ? "-inf":"+inf"
}
func rgba(_ c:CGColor)->[Any]{
 let v=c.components ?? []
 return v.map{safe(Double($0))}
}
func collect(_ root:CALayer,_ path:String="root")->[[String:Any]]{
 let a=root.affineTransform(),b=root.bounds
 var data:[String:Any]=["path":path,"type":NSStringFromClass(type(of:root)),
  "bounds":[b.origin.x,b.origin.y,b.width,b.height].map{safe(Double($0))},
  "position":[root.position.x,root.position.y].map{safe(Double($0))},
  "affine":[a.a,a.b,a.c,a.d,a.tx,a.ty].map{safe(Double($0))},
  "opacity":safe(Double(root.opacity)),"hidden":root.isHidden,"masksToBounds":root.masksToBounds,
  "cornerRadius":safe(Double(root.cornerRadius)),"cornerCurve":root.cornerCurve.rawValue,
  "contentsScale":safe(Double(root.contentsScale)),"hasContents":root.contents != nil]
 if let m=root.mask{data["maskType"]=NSStringFromClass(type(of:m))}
 if data["type"] as? String=="CABackdropLayer"{
  data["scale"]=(root as NSObject).value(forKey:"scale") as? NSNumber
 }
 var filters=[[String:Any]]()
 for (index,obj) in ((root.filters ?? []) + (root.backgroundFilters ?? [])).enumerated(){
  guard let f=obj as? NSObject,let name=f.value(forKey:"type") as? String else{continue}
  var values:[String:Any]=[:]
  for key in (f.value(forKey:"inputKeys") as? [String] ?? []).sorted(){
   guard let value=f.value(forKey:key) else{continue}
   if let n=value as? NSNumber{values[key]=safe(n.doubleValue)}
   else if key.hasSuffix("FillColor"){values[key]=rgba(value as! CGColor)}
   else if let val=value as? NSValue{
    let type=String(cString:val.objCType)
    if type=="{CAColorMatrix=ffffffffffffffffffff}"{
     var bytes=[UInt8](repeating:0,count:80)
     bytes.withUnsafeMutableBytes{val.getValue($0.baseAddress!,size:80)}
     values[key]=["encoding":type,"hex":bytes.map{String(format:"%02x",$0)}.joined()]
    }else if type.hasPrefix("{CGPoint"){let p=val.pointValue;values[key]=[safe(Double(p.x)),safe(Double(p.y))]}
    else if type.hasPrefix("{CGSize"){let p=val.sizeValue;values[key]=[safe(Double(p.width)),safe(Double(p.height))]}
    else{values[key]=["encoding":type]}
   }
  }
  filters.append(["index":index,"type":name,"inputs":values])
 }
 data["filters"]=filters
 return [data]+(root.sublayers ?? []).enumerated().flatMap{collect($0.element,path+"/"+String($0.offset))}
}
@MainActor func run()throws{
 let cases=try JSONDecoder().decode([Case].self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1])))
 precondition(!cases.isEmpty)
 let app=NSApplication.shared;app.setActivationPolicy(.prohibited)
 guard let device=MTLCreateSystemDefaultDevice(),device.name=="Apple M2",let queue=device.makeCommandQueue() else{fatalError("Exact target required")}
 let bounds=CGRect(x:0,y:0,width:384,height:288)
 for (i,c) in cases.enumerated(){
  let win=NSWindow(contentRect:bounds,styleMask:[.borderless],backing:.buffered,defer:false)
  win.isReleasedWhenClosed=false;win.hasShadow=false;win.isOpaque=true;win.colorSpace = .sRGB
  win.appearance=NSAppearance(named:c.scheme=="dark" ? .darkAqua:.aqua)
  let host=NSHostingView(rootView:Probe(c:c));host.frame=bounds;host.wantsLayer=true;win.contentView=host
  host.needsLayout=true;host.layoutSubtreeIfNeeded();host.displayIfNeeded();CATransaction.flush()
  RunLoop.current.run(until:Date().addingTimeInterval(0.7))
  precondition(!app.isActive && !win.isKeyWindow && !win.isVisible)
  let layer=host.layer!
  let fmt:MTLPixelFormat=c.format=="half" ? .rgba16Float:.bgra8Unorm
  let space=CGColorSpace(name:c.format=="half" ? CGColorSpace.extendedSRGB:CGColorSpace.sRGB)!
  let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:fmt,width:384,height:288,mipmapped:false)
  d.storageMode = .shared;d.usage=[.renderTarget,.shaderRead]
  let tex=device.makeTexture(descriptor:d)!;tex.label="LP17-owned-target-"+c.id
  let renderer=CARenderer(mtlTexture:tex,options:[kCARendererColorSpace:space,kCARendererMetalCommandQueue:queue]);renderer.layer=layer;renderer.bounds=bounds
  for _ in 0..<6 {
   renderer.beginFrame(atTime:CACurrentMediaTime(),timeStamp:nil);renderer.addUpdate(bounds);renderer.render();renderer.endFrame()
   let sync=queue.makeCommandBuffer()!;sync.commit();sync.waitUntilCompleted()
   RunLoop.current.run(until:Date().addingTimeInterval(0.15))
  }
  if i==0{ready()}
  emit("LP17_MODEL",["index":i,"id":c.id,"active":app.isActive,"visible":win.isVisible,"key":win.isKeyWindow,"layerGraph":collect(layer)])
  frame(Int32(i))
  let t=CACurrentMediaTime()
  renderer.beginFrame(atTime:t,timeStamp:nil);renderer.addUpdate(bounds);renderer.render();renderer.endFrame()
  let sync=queue.makeCommandBuffer()!;sync.commit();sync.waitUntilCompleted()
  precondition(sync.status == .completed && !app.isActive && !win.isKeyWindow && !win.isVisible)
  end(Int32(i))
  let stride=c.format=="half" ? 8:4
  var bytes=[UInt8](repeating:0,count:384*288*stride)
  bytes.withUnsafeMutableBytes{tex.getBytes($0.baseAddress!,bytesPerRow:384*stride,from:MTLRegionMake2D(0,0,384,288),mipmapLevel:0)}
  let digest=SHA256.hash(data:Data(bytes)).map{String(format:"%02x",$0)}.joined()
  emit("LP17_RESULT",["index":i,"id":c.id,"time":t,"gpuStart":safe(sync.gpuStartTime),"gpuEnd":safe(sync.gpuEndTime),"format":c.format,"targetLabel":tex.label!,"targetSHA256":digest,"nonzero":bytes.reduce(0){$0+($1==0 ? 0:1)},"active":app.isActive,"visible":win.isVisible,"key":win.isKeyWindow])
  renderer.layer=nil;win.contentView=nil
 }
}
try MainActor.assumeIsolated{try run()}

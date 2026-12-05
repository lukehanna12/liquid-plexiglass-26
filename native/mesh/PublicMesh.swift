import Foundation
import AppKit
import SwiftUI
import QuartzCore
import Metal
@_cdecl("ready") @inline(never) func ready(){ print("READY") }
struct Triangle: Shape {
 func path(in r:CGRect)->Path { Path { p in p.move(to:CGPoint(x:r.midX,y:r.minY));p.addLine(to:CGPoint(x:r.maxX,y:r.maxY));p.addLine(to:CGPoint(x:r.minX,y:r.maxY));p.closeSubpath() } }
}
struct PathShape: Shape {
 let kind:Int; let radius:Double
 func path(in r:CGRect)->Path {
  switch kind {
  case 10:return Rectangle().path(in:r)
  case 11:return Circle().path(in:r)
  case 12:return RoundedRectangle(cornerRadius:radius,style:.continuous).path(in:r)
  default:return Capsule().path(in:r)
  }
 }
}
struct Probe:View {
 let kind:Int; let radius:Double; let width:Double; let height:Double; let regular:Bool; let scale:Double; let rtl:Bool; let clip:Bool; let sx:Double; let sy:Double; let angle:Double; let dx:Double; let dy:Double; let overlap:Bool
 func shape()->AnyShape {
  switch kind {
  case 0:return AnyShape(Rectangle())
  case 1:return AnyShape(Capsule())
  case 2:return AnyShape(Circle())
  case 3:return AnyShape(RoundedRectangle(cornerRadius:radius,style:.continuous))
  case 4:return AnyShape(RoundedRectangle(cornerRadius:radius,style:.circular))
  case 5:return AnyShape(UnevenRoundedRectangle(topLeadingRadius:radius,bottomLeadingRadius:radius*0.5,bottomTrailingRadius:radius*1.5,topTrailingRadius:radius*2))
  case 6:return AnyShape(Triangle())
  case 7:return AnyShape(Capsule(style:.circular))
  case 8:return AnyShape(UnevenRoundedRectangle(topLeadingRadius:radius,bottomLeadingRadius:radius,bottomTrailingRadius:radius,topTrailingRadius:radius))
  case 9:return AnyShape(UnevenRoundedRectangle(topLeadingRadius:radius,bottomLeadingRadius:radius*0.5,bottomTrailingRadius:radius*1.5,topTrailingRadius:radius*2,style:.circular))
  default:return AnyShape(PathShape(kind:kind,radius:radius))
  }
 }

 var body:some View {
  ZStack {
   Color(red:0.2,green:0.4,blue:0.6)
   Group {
    if clip { Color.clear.frame(width:width,height:height).glassEffect(regular ? .regular:.clear,in:shape()).clipShape(Rectangle()) }
    else { Color.clear.frame(width:width,height:height).glassEffect(regular ? .regular:.clear,in:shape()) }
   }.scaleEffect(x:sx,y:sy).rotationEffect(.degrees(angle)).offset(x:dx,y:dy)
   if overlap {
    Color.clear.frame(width:width*0.625,height:height*0.75).glassEffect(regular ? .clear:.regular,in:RoundedRectangle(cornerRadius:radius*0.5)).offset(x:dx+width*0.25,y:dy-height*0.125)
   }
  }.frame(width:320,height:240).environment(\.colorScheme,.light).environment(\.displayScale,scale).environment(\.layoutDirection,rtl ? .rightToLeft:.leftToRight)
 }
}
@MainActor func run(){
 let app=NSApplication.shared;app.setActivationPolicy(.prohibited)
 let device=MTLCreateSystemDefaultDevice()!,queue=device.makeCommandQueue()!
 let bounds=CGRect(x:0,y:0,width:320,height:240)
 let win=NSWindow(contentRect:CGRect(x:-10000,y:-10000,width:320,height:240),styleMask:[.borderless],backing:.buffered,defer:false)
 win.isReleasedWhenClosed=false;win.hasShadow=false;win.isOpaque=true;win.backgroundColor = .black;win.colorSpace = .sRGB
 let a=CommandLine.arguments
 let host=NSHostingView(rootView:Probe(kind:Int(a[1])!,radius:Double(a[2])!,width:Double(a[3])!,height:Double(a[4])!,regular:a[5]=="regular",scale:Double(a[6])!,rtl:a[7]=="1",clip:a[8]=="1",sx:Double(a[9])!,sy:Double(a[10])!,angle:Double(a[11])!,dx:Double(a[12])!,dy:Double(a[13])!,overlap:a[14]=="1"));host.frame=bounds;host.wantsLayer=true;win.contentView=host
 ready()
 win.orderFront(nil);host.needsLayout=true;host.layoutSubtreeIfNeeded();host.displayIfNeeded();CATransaction.flush()
 RunLoop.current.run(until:Date().addingTimeInterval(0.5))
 var model=[[String:Any]]()
 func visit(_ l:CALayer) {
  if NSStringFromClass(type(of:l))=="CASDFElementLayer" {
   let b=l.bounds
   model.append(["bounds":[b.origin.x,b.origin.y,b.width,b.height],"radius":l.cornerRadius,"curve":l.cornerCurve.rawValue,"contentsScale":l.contentsScale,"hasContents":l.contents != nil])
  }
  for c in l.sublayers ?? [] {visit(c)}
 }
 visit(host.layer!)
 print("MODEL "+String(decoding:try! JSONSerialization.data(withJSONObject:model,options:[.sortedKeys]),as:UTF8.self));fflush(stdout)
 let desc=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.bgra8Unorm,width:Int(a[15])!*320,height:Int(a[15])!*240,mipmapped:false)
 desc.storageMode = .shared;desc.usage=[.renderTarget,.shaderRead]
 let texture=device.makeTexture(descriptor:desc)!
 let renderer=CARenderer(mtlTexture:texture,options:[kCARendererColorSpace:CGColorSpace(name:CGColorSpace.sRGB)!,kCARendererMetalCommandQueue:queue])
 renderer.layer=host.layer!;renderer.bounds=bounds
 for _ in 0..<2 {
  renderer.beginFrame(atTime:CACurrentMediaTime(),timeStamp:nil);renderer.addUpdate(bounds);renderer.render();renderer.endFrame()
  let sync=queue.makeCommandBuffer()!;sync.commit();sync.waitUntilCompleted()
  RunLoop.current.run(until:Date().addingTimeInterval(0.03))
 }
 win.orderOut(nil);win.contentView=nil
}
MainActor.assumeIsolated{run()}

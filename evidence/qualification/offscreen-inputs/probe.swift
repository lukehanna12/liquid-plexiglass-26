// Owned SwiftUI layer tree rendered to a shared Metal texture. No desktop capture.
// This is the CARenderer route, not WindowServer display equivalence.
import Foundation
import AppKit
import SwiftUI
import QuartzCore
import Metal

struct Scene: Decodable {
 let `case`: String
 let source: String
 let width: Int
 let height: Int
 let rect: [Double]
 let style: String
 let shape: String
 let scheme: String
 let radii: [Double]?
 let tint: [Double]
}
struct MaterialScene: View {
 let c: Scene
 let image: NSImage
 let identity:Bool
 var material: Glass {
  if identity {return .identity}
  let base: Glass = c.style == "identity" ? .identity : c.style == "clear" ? .clear : .regular
  return c.tint[3] > 0 ? base.tint(Color(.sRGB, red:c.tint[0], green:c.tint[1], blue:c.tint[2], opacity:c.tint[3])) : base
 }
 @ViewBuilder func lens<S:Shape>(_ shape:S)->some View {
  Color.clear.frame(width:c.rect[2],height:c.rect[3]).glassEffect(material,in:shape)
 }
 @ViewBuilder var glass:some View {
  switch c.shape {
  case "capsule":lens(Capsule())
  case "circle":lens(Circle())
  case "rectangle":lens(Rectangle())
  default:
   let r=c.radii ?? [12,12,12,12]
   lens(UnevenRoundedRectangle(topLeadingRadius:r[0],bottomLeadingRadius:r[3],bottomTrailingRadius:r[2],topTrailingRadius:r[1]))
  }
 }
 var body:some View {
  ZStack(alignment:.topLeading){
   Image(nsImage:image).resizable().interpolation(.none).frame(width:CGFloat(c.width),height:CGFloat(c.height))
   glass.offset(x:c.rect[0],y:c.rect[1])
  }.frame(width:CGFloat(c.width),height:CGFloat(c.height)).clipped().environment(\.colorScheme,c.scheme=="dark" ? .dark : .light)
 }
}
func scalars(_ root:CALayer)->[[String:Any]] {
 var result:[[String:Any]]=[]
 if NSStringFromClass(type(of:root))=="CABackdropLayer" {
  for f in root.filters ?? [] {
   guard let o=f as? NSObject,(o.value(forKey:"type") as? String)=="glassBackground" else {continue}
   var row:[String:Any]=[:]
   for k in (o.value(forKey:"inputKeys") as? [String] ?? []).sorted() {
    if let v=o.value(forKey:k) as? NSNumber {row[k]=v.doubleValue}
   }
   row["bounds"]=[root.bounds.width,root.bounds.height]
   row["scale"]=(root as NSObject).value(forKey:"scale") as? NSNumber
   result.append(row)
  }
 }
 for l in root.sublayers ?? [] {result+=scalars(l)}
 return result
}
func emit(_ row:[String:Any]) {
 print(String(data:try! JSONSerialization.data(withJSONObject:row,options:[.sortedKeys]),encoding:.utf8)!)
 fflush(stdout)
}
@MainActor func run() throws {
 guard CommandLine.arguments.count==3 else {fatalError("Usage: capture fixture-directory output-directory")}
 let root=URL(fileURLWithPath:CommandLine.arguments[1],isDirectory:true)
 let scenes=try JSONDecoder().decode([Scene].self,from:Data(contentsOf:root.appendingPathComponent("scenes.json"))).filter{$0.case.hasPrefix("regular-pill-light")}
 guard scenes.count==2, let device=MTLCreateSystemDefaultDevice(),device.name=="Apple M2",let queue=device.makeCommandQueue() else {fatalError("Exact target required")}
 let output=URL(fileURLWithPath:CommandLine.arguments[2],isDirectory:true)
 try FileManager.default.createDirectory(at:output,withIntermediateDirectories:true)
 let app=NSApplication.shared;app.setActivationPolicy(.prohibited)
 for c in scenes {
  guard let image=NSImage(contentsOf:root.appendingPathComponent(c.source)) else {fatalError("Source missing")}
  let bounds=CGRect(x:0,y:0,width:c.width,height:c.height)
  for identity in [true,false] {
   let win=NSWindow(contentRect:bounds,styleMask:[.borderless],backing:.buffered,defer:false)
   win.isReleasedWhenClosed=false;win.hasShadow=false;win.isOpaque=true;win.backgroundColor = .black;win.colorSpace = .sRGB
   win.appearance=NSAppearance(named:c.scheme=="dark" ? .darkAqua : .aqua)
   let host=NSHostingView(rootView:MaterialScene(c:c,image:image,identity:identity))
   host.frame=bounds;host.wantsLayer=true;win.contentView=host;win.orderFront(nil)
   host.needsLayout=true;host.layoutSubtreeIfNeeded();host.displayIfNeeded();CATransaction.flush()
   RunLoop.current.run(until:Date().addingTimeInterval(0.7))
   guard let layer=host.layer else {fatalError("Missing host layer")}
   if !identity {emit(["case":c.case,"stage":"before","filters":scalars(layer)])}
   for density in [1] {
    let w=c.width*density,h=c.height*density
    let desc=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.bgra8Unorm,width:w,height:h,mipmapped:false)
    desc.storageMode = .shared;desc.usage=[.renderTarget,.shaderRead]
    guard let texture=device.makeTexture(descriptor:desc) else {fatalError("Texture")}
    let renderer=CARenderer(mtlTexture:texture,options:[kCARendererColorSpace:CGColorSpace(name:CGColorSpace.sRGB)!,kCARendererMetalCommandQueue:queue])
    renderer.layer=layer;renderer.bounds=bounds
    for _ in 0..<3 {
     renderer.beginFrame(atTime:CACurrentMediaTime(),timeStamp:nil)
     renderer.addUpdate(bounds);renderer.render();renderer.endFrame()
     let sync=queue.makeCommandBuffer()!;sync.commit();sync.waitUntilCompleted()
     guard sync.status == .completed else {fatalError("GPU sync failed")}
     RunLoop.current.run(until:Date().addingTimeInterval(0.04))
    }
    if !identity {emit(["case":c.case,"stage":"after","filters":scalars(layer)])}
    var raw=[UInt8](repeating:0,count:w*h*4)
    raw.withUnsafeMutableBytes{texture.getBytes($0.baseAddress!,bytesPerRow:w*4,from:MTLRegionMake2D(0,0,w,h),mipmapLevel:0)}
    for i in stride(from:0,to:raw.count,by:4){raw.swapAt(i,i+2)}
    // CARenderer target rows are bottom-up. Normalize to fixture top-left.
    var topDown=Data(capacity:raw.count)
    for y in (0..<h).reversed(){topDown.append(contentsOf:raw[(y*w*4)..<((y+1)*w*4)])}
    let name=c.case+"-"+(identity ? "identity":"glass")+"-"+String(density)+"x.rgba"
    try topDown.write(to:output.appendingPathComponent(name))
    print(name,w,h,"windowBackingScale",win.backingScaleFactor)
   }
   win.orderOut(nil);win.contentView=nil
  }
 }
}
do {try MainActor.assumeIsolated{try run()}} catch {fputs("\(error)\n",stderr);exit(1)}

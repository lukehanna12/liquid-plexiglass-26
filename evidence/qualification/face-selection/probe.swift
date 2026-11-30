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
 let gray:Double
 let green:Double
 let blue:Double
 let dimension:Double
 let dark:Bool
 var body:some View {
 ZStack {
 Color(.sRGB,red:gray,green:green,blue:blue,opacity:1)
 Color.clear.frame(width:320,height:dimension).glassEffect(.regular,in:Capsule())
 }.frame(width:512,height:384).environment(\.colorScheme,dark ? .dark:.light)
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
   if let fill=o.value(forKey:"inputFaceColorMatrixFillColor") {
    let color=fill as! CGColor;row["fillRGBA"]=color.components ?? []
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
 guard let device=MTLCreateSystemDefaultDevice(),device.name=="Apple M2",let queue=device.makeCommandQueue() else {fatalError("Exact target required")}
 let app=NSApplication.shared;app.setActivationPolicy(.prohibited)
 let bounds=CGRect(x:0,y:0,width:512,height:384)
 let dark=CommandLine.arguments[1]=="dark"
 let dimension=Double(CommandLine.arguments[2])!
 let sequence=CommandLine.arguments.dropFirst(3).map{Double($0)!}
 let gray=sequence[0]
 let green=gray
 let blue=gray
 let win=NSWindow(contentRect:bounds,styleMask:[.borderless],backing:.buffered,defer:false)
 win.isReleasedWhenClosed=false;win.hasShadow=false;win.isOpaque=true;win.colorSpace = .sRGB
 win.appearance=NSAppearance(named:dark ? .darkAqua:.aqua)
 let host=NSHostingView(rootView:MaterialScene(gray:gray,green:green,blue:blue,dimension:dimension,dark:dark))
 host.frame=bounds;host.wantsLayer=true;win.contentView=host;win.orderFront(nil)
 defer {win.orderOut(nil)}
 host.needsLayout=true;host.layoutSubtreeIfNeeded();host.displayIfNeeded();CATransaction.flush()
 RunLoop.current.run(until:Date().addingTimeInterval(0.7))
 guard let layer=host.layer else {fatalError("Missing host layer")}
 let desc=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.bgra8Unorm,width:512,height:384,mipmapped:false)
 desc.storageMode = .shared;desc.usage=[.renderTarget,.shaderRead]
 let texture=device.makeTexture(descriptor:desc)!
 let renderer=CARenderer(mtlTexture:texture,options:[kCARendererColorSpace:CGColorSpace(name:CGColorSpace.sRGB)!,kCARendererMetalCommandQueue:queue])
 renderer.layer=layer;renderer.bounds=bounds
 for (stage,g) in sequence.enumerated(){
 CATransaction.begin();CATransaction.setDisableActions(true)
 host.rootView=MaterialScene(gray:g,green:g,blue:g,dimension:dimension,dark:dark)
 host.needsLayout=true;host.layoutSubtreeIfNeeded();host.displayIfNeeded();CATransaction.commit();CATransaction.flush()
 let start=ProcessInfo.processInfo.systemUptime
 for frame in 0..<12 {
 renderer.beginFrame(atTime:CACurrentMediaTime(),timeStamp:nil)
 renderer.addUpdate(bounds);renderer.render();renderer.endFrame()
 let sync=queue.makeCommandBuffer()!;sync.commit();sync.waitUntilCompleted()
 guard sync.status == .completed else {fatalError("GPU sync failed")}
 RunLoop.current.run(until:Date().addingTimeInterval(0.15))
 if [0,3,7,11].contains(frame) {
 emit(["gray":g,"green":g,"blue":g,"stage":stage,"dimension":dimension,"scheme":dark ? "dark":"light","frame":frame,"elapsed":ProcessInfo.processInfo.systemUptime-start,"filters":scalars(layer)])
 }
 }
 }
}
do {try MainActor.assumeIsolated{try run()}} catch {fputs("\(error)\n",stderr);exit(1)}

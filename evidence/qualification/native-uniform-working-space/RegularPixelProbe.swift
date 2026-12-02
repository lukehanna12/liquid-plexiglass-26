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
 let width:Double
 let dimension:Double
 let dark:Bool
 var body:some View {
 ZStack {
 Color(.sRGB,red:gray,green:green,blue:blue,opacity:1)
 Color.clear.frame(width:width,height:dimension).glassEffect(.regular,in:Capsule())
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
func graph(_ root:CALayer)->[[String:Any]] {
 var r:[String:Any]=["class":NSStringFromClass(type(of:root)),"bounds":[root.bounds.width,root.bounds.height],"opacity":root.opacity,"hidden":root.isHidden]
 r["filters"]=(root.filters ?? []).compactMap{($0 as? NSObject)?.value(forKey:"type") as? String}
 r["backgroundFilters"]=(root.backgroundFilters ?? []).compactMap{($0 as? NSObject)?.value(forKey:"type") as? String}
 return [r]+(root.sublayers ?? []).flatMap(graph)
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
 let gray=Double(CommandLine.arguments[3])!
 let green=CommandLine.arguments.count>4 ? Double(CommandLine.arguments[4])! : gray
 let blue=CommandLine.arguments.count>5 ? Double(CommandLine.arguments[5])! : gray
 let width=CommandLine.arguments.count>6 ? Double(CommandLine.arguments[6])! : 320
 let win=NSWindow(contentRect:bounds,styleMask:[.borderless],backing:.buffered,defer:false)
 win.isReleasedWhenClosed=false;win.hasShadow=false;win.isOpaque=true;win.colorSpace = .sRGB
 win.appearance=NSAppearance(named:dark ? .darkAqua:.aqua)
 let host=NSHostingView(rootView:MaterialScene(gray:gray,green:green,blue:blue,width:width,dimension:dimension,dark:dark))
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
 let start=ProcessInfo.processInfo.systemUptime
 for frame in 0..<8 {
 renderer.beginFrame(atTime:CACurrentMediaTime(),timeStamp:nil)
 renderer.addUpdate(bounds);renderer.render();renderer.endFrame()
 let sync=queue.makeCommandBuffer()!;sync.commit();sync.waitUntilCompleted()
 guard sync.status == .completed else {fatalError("GPU sync failed")}
 RunLoop.current.run(until:Date().addingTimeInterval(0.15))
 if frame == 7 && CommandLine.arguments.count > 7 {
 var bytes=[UInt8](repeating:0,count:512*384*4)
 bytes.withUnsafeMutableBytes{texture.getBytes($0.baseAddress!,bytesPerRow:512*4,from:MTLRegionMake2D(0,0,512,384),mipmapLevel:0)}
 try Data(bytes).write(to:URL(fileURLWithPath:CommandLine.arguments[7]))
 }
 if [0,3,7].contains(frame) {
 emit(["gray":gray,"green":green,"blue":blue,"dimension":dimension,"lensWidth":width,"scheme":dark ? "dark":"light","frame":frame,"elapsed":ProcessInfo.processInfo.systemUptime-start,"filters":scalars(layer),"graph":graph(layer)])
 }
 }
}
do {try MainActor.assumeIsolated{try run()}} catch {fputs("\(error)\n",stderr);exit(1)}

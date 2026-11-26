// Native public SwiftUI capture fixture. Visual output is comparative validation only.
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
 var material: Glass {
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
@MainActor func run() throws {
 let args=CommandLine.arguments
 guard args.count==2 else { throw NSError(domain:"Usage: capture fixture-directory",code:1) }
 let root=URL(fileURLWithPath:args[1],isDirectory:true)
 let scenes=try JSONDecoder().decode([Scene].self,from:Data(contentsOf:root.appendingPathComponent("scenes.json")))
 guard ProcessInfo.processInfo.operatingSystemVersionString.contains("26.5.1") else {throw NSError(domain:"Target OS mismatch",code:2)}
 guard MTLCreateSystemDefaultDevice()?.name=="Apple M2" else {throw NSError(domain:"Target GPU mismatch",code:3)}
 let output=root.appendingPathComponent("native",isDirectory:true)
 try FileManager.default.createDirectory(at:output,withIntermediateDirectories:true)
 let app=NSApplication.shared;app.setActivationPolicy(.regular)
 let window=NSWindow(contentRect:NSRect(x:0,y:0,width:512,height:384),styleMask:[.borderless],backing:.buffered,defer:false)
 window.isReleasedWhenClosed=false;window.hasShadow=false;window.isOpaque=true;window.backgroundColor = .black
 window.colorSpace = .sRGB;window.center();window.level = .floating
 defer{window.orderOut(nil)}
 for c in scenes {
  guard let image=NSImage(contentsOf:root.appendingPathComponent(c.source)) else {throw NSError(domain:"Missing source",code:4)}
  let host=NSHostingView(rootView:MaterialScene(c:c,image:image))
  window.contentView=host;window.appearance=NSAppearance(named:c.scheme=="dark" ? .darkAqua : .aqua)
  window.makeKeyAndOrderFront(nil);app.activate(ignoringOtherApps:true)
  host.layoutSubtreeIfNeeded();CATransaction.flush()
  RunLoop.current.run(until:Date().addingTimeInterval(0.8))
  let p=Process();p.executableURL=URL(fileURLWithPath:"/usr/sbin/screencapture")
  p.arguments=["-x","-o","-l",String(window.windowNumber),output.appendingPathComponent(c.case+".png").path]
  try p.run();p.waitUntilExit()
  guard p.terminationStatus==0 else {throw NSError(domain:"Screen capture failed; check permission",code:5)}
  print("captured",c.case,"density",window.backingScaleFactor)
 }
}
do { try MainActor.assumeIsolated{try run()} } catch { fputs("\(error)\n",stderr);exit(1) }

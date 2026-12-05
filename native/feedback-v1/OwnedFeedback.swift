// Public owned SwiftUI/CARenderer scene. Non-key, no external capture.
import AppKit
import SwiftUI
import Metal
import QuartzCore
import Foundation
import CryptoKit
@inline(never) @_cdecl("lp26_feedback_marker")
public func lp26_feedback_marker(_ i:Int32) {print("MARKER",i);fflush(stdout)}
struct Stimulus: Codable {
 let rgb:[Double],alpha:Double,pattern:Int,width:Double,height:Double,overlap:Bool,frames:Int
}
@MainActor final class Scene:ObservableObject {
 @Published var s:Stimulus
 init(_ s:Stimulus){self.s=s}
}
struct Probe:View {
 @ObservedObject var scene:Scene
 let dark:Bool
 var body:some View {
  let s=scene.s
  ZStack {
   Color(.sRGB,white:0.22,opacity:1)
   if s.pattern==0 {Color(.sRGB,red:s.rgb[0],green:s.rgb[1],blue:s.rgb[2],opacity:s.alpha)}
   else if s.pattern==1 {
    HStack(spacing:0) {
     Color(.sRGB,red:s.rgb[0],green:s.rgb[1],blue:s.rgb[2],opacity:s.alpha)
     Color(.sRGB,white:0.85,opacity:1)
    }
   } else if s.pattern==2 {
    VStack(spacing:0) {
     Color(.sRGB,white:0.85,opacity:1)
     Color(.sRGB,red:s.rgb[0],green:s.rgb[1],blue:s.rgb[2],opacity:s.alpha)
    }
   } else {
    VStack(spacing:0) {ForEach(0..<8,id:\.self){y in HStack(spacing:0){ForEach(0..<8,id:\.self){x in
     Color(.sRGB,red:s.rgb[0],green:s.rgb[1],blue:s.rgb[2],opacity:(x+y)%2==0 ? s.alpha:0)
    }}}}
   }
   Color.clear.frame(width:s.width,height:s.height).glassEffect(.regular,in:Capsule())
   if s.overlap {Color.clear.frame(width:72,height:40).glassEffect(.regular,in:Capsule()).offset(x:32,y:8)}
  }.frame(width:384,height:256).environment(\.colorScheme,dark ? .dark:.light)
 }
}
func emit(_ row:[String:Any]){
 print(String(data:try! JSONSerialization.data(withJSONObject:row,options:.sortedKeys),encoding:.utf8)!);fflush(stdout)
}
func filters(_ layer:CALayer)->[[String:Any]] {
 var rows=[[String:Any]]()
 if NSStringFromClass(type(of:layer))=="CABackdropLayer" {
  for f in layer.filters ?? [] {
   guard let o=f as? NSObject,(o.value(forKey:"type") as? String)=="glassBackground" else {continue}
   var row:[String:Any]=["bounds":[layer.bounds.width,layer.bounds.height]]
   for k in ["inputFaceColorMatrixWhite","inputFaceColorMatrixBlack","inputFaceColorMatrixSaturation"] {
    if let v=o.value(forKey:k) as? NSNumber {row[k]=String(format:"%08x",v.floatValue.bitPattern)}
   }
   if let v=o.value(forKey:"inputFaceColorMatrixFillColor") {
    let c=v as! CGColor
    row["fill"]=(c.components ?? []).map{String(format:"%08x",Float($0).bitPattern)}
   }
   rows.append(row)
  }
 }
 for l in layer.sublayers ?? [] {rows += filters(l)}
 return rows
}
@MainActor func run() throws {
 let dark=CommandLine.arguments[1]=="dark",path=CommandLine.arguments[2]
 let ss=try JSONDecoder().decode([Stimulus].self,from:Data(contentsOf:URL(fileURLWithPath:path)))
 let app=NSApplication.shared;app.setActivationPolicy(.prohibited)
 let dev=MTLCreateSystemDefaultDevice()!,queue=dev.makeCommandQueue()!
 precondition(dev.name=="Apple M2")
 let bounds=CGRect(x:0,y:0,width:384,height:256)
 lp26_feedback_marker(-1)
 let state=Scene(ss[0])
 let win=NSWindow(contentRect:bounds,styleMask:[.borderless],backing:.buffered,defer:false)
 win.isReleasedWhenClosed=false;win.hasShadow=false;win.isOpaque=true;win.colorSpace = .sRGB
 win.appearance=NSAppearance(named:dark ? .darkAqua:.aqua)
 let host=NSHostingView(rootView:Probe(scene:state,dark:dark));host.frame=bounds;host.wantsLayer=true
 win.contentView=host;win.center();win.orderFront(nil)
 defer{win.orderOut(nil)}
 host.needsLayout=true;host.layoutSubtreeIfNeeded();host.displayIfNeeded();CATransaction.flush()
 RunLoop.current.run(until:Date().addingTimeInterval(0.7))
 let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.bgra8Unorm,width:384,height:256,mipmapped:false)
 d.storageMode = .shared;d.usage=[.renderTarget,.shaderRead]
 let tex=dev.makeTexture(descriptor:d)!
 let renderer=CARenderer(mtlTexture:tex,options:[kCARendererColorSpace:CGColorSpace(name:CGColorSpace.sRGB)!,kCARendererMetalCommandQueue:queue])
 renderer.layer=host.layer!;renderer.bounds=bounds
 for (i,s) in ss.enumerated() {
  lp26_feedback_marker(Int32(i))
  if i>0 {state.s=s}
  let start=CACurrentMediaTime()
  for j in 0..<s.frames {
   CATransaction.flush()
   RunLoop.current.run(until:Date().addingTimeInterval(0.045))
   let t=CACurrentMediaTime()
   renderer.beginFrame(atTime:t,timeStamp:nil);renderer.addUpdate(bounds);renderer.render();renderer.endFrame()
   let sync=queue.makeCommandBuffer()!;sync.commit();sync.waitUntilCompleted()
   precondition(sync.status == .completed)
   RunLoop.current.run(until:Date().addingTimeInterval(0.10))
   var bytes=[UInt8](repeating:0,count:384*256*4)
   bytes.withUnsafeMutableBytes{tex.getBytes($0.baseAddress!,bytesPerRow:384*4,from:MTLRegionMake2D(0,0,384,256),mipmapLevel:0)}
   let digest=SHA256.hash(data:Data(bytes)).map{String(format:"%02x",$0)}.joined()
   let outside=[[12,12],[372,12],[12,244],[372,244]].map{p in Array(bytes[(p[1]*384+p[0])*4..<(p[1]*384+p[0])*4+4])}
   emit(["ownedDestinationSHA256":digest,"ownedOutsideBGRA":outside,"stage":i,"frame":j,"elapsed":CACurrentMediaTime()-start,"nonKey":!win.isKeyWindow,"windowFrame":[win.frame.minX,win.frame.minY,win.frame.width,win.frame.height],"withinVisibleFrame":win.screen?.visibleFrame.contains(win.frame) ?? false,"filters":filters(host.layer!),"device":dev.name])
  }
 }
}
try MainActor.assumeIsolated{try run()}

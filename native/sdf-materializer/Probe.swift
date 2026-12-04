import Foundation
import AppKit
import SwiftUI
import QuartzCore
import Metal
@_cdecl("ready") @inline(never) func ready(){ print("READY") }
struct Probe:View {
 var body:some View {
  ZStack {
   Color(red:0.2,green:0.4,blue:0.6)
   VStack(spacing:8) {
    HStack(spacing:8){
     Color.clear.frame(width:48,height:24).glassEffect(.clear,in:RoundedRectangle(cornerRadius:20))
     Color.clear.frame(width:100,height:32).glassEffect(.regular,in:Capsule())
     Color.clear.frame(width:50,height:60).glassEffect(.clear,in:RoundedRectangle(cornerRadius:25,style:.circular))
    }
    HStack(spacing:8){
     Color.clear.frame(width:60,height:40).glassEffect(.regular,in:RoundedRectangle(cornerRadius:60))
     Color.clear.frame(width:120,height:75).glassEffect(.clear,in:UnevenRoundedRectangle(topLeadingRadius:12,bottomLeadingRadius:3,bottomTrailingRadius:18,topTrailingRadius:30))
    }
   }
  }.frame(width:320,height:240).environment(\.colorScheme,.light)
 }
}
@MainActor func run(){
 let app=NSApplication.shared;app.setActivationPolicy(.prohibited)
 let device=MTLCreateSystemDefaultDevice()!,queue=device.makeCommandQueue()!
 let bounds=CGRect(x:0,y:0,width:320,height:240)
 let win=NSWindow(contentRect:CGRect(x:-10000,y:-10000,width:320,height:240),styleMask:[.borderless],backing:.buffered,defer:false)
 win.isReleasedWhenClosed=false;win.hasShadow=false;win.isOpaque=true;win.backgroundColor = .black;win.colorSpace = .sRGB
 let host=NSHostingView(rootView:Probe());host.frame=bounds;host.wantsLayer=true;win.contentView=host
 ready()
 win.orderFront(nil);host.needsLayout=true;host.layoutSubtreeIfNeeded();host.displayIfNeeded();CATransaction.flush()
 RunLoop.current.run(until:Date().addingTimeInterval(0.5))
 let desc=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.bgra8Unorm,width:320,height:240,mipmapped:false)
 desc.storageMode = .shared;desc.usage=[.renderTarget,.shaderRead]
 let texture=device.makeTexture(descriptor:desc)!
 let renderer=CARenderer(mtlTexture:texture,options:[kCARendererColorSpace:CGColorSpace(name:CGColorSpace.sRGB)!,kCARendererMetalCommandQueue:queue])
 renderer.layer=host.layer!;renderer.bounds=bounds
 let asymmetric=CommandLine.arguments.contains("--asymmetric")
 for i in 0..<(asymmetric ? 3:2) {
  if asymmetric && i==1 {let n=probeSetCorners(host.layer!);precondition(n==5);print("SET",n);CATransaction.flush()}
  renderer.beginFrame(atTime:CACurrentMediaTime(),timeStamp:nil);renderer.addUpdate(bounds);renderer.render();renderer.endFrame()
  let sync=queue.makeCommandBuffer()!;sync.commit();sync.waitUntilCompleted()
  RunLoop.current.run(until:Date().addingTimeInterval(0.03))
 }
 win.orderOut(nil);win.contentView=nil
}
MainActor.assumeIsolated{run()}

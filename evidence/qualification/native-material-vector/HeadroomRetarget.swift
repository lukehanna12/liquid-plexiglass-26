import AppKit
import SwiftUI
import QuartzCore
import Metal
@inline(never) @_cdecl("lp26_marker")
public func lp26_marker(_ i:Int32){print("MARKER",i);fflush(stdout)}
@MainActor final class Model:ObservableObject{
 @Published var phase=0
}
struct Probe:View{
 @ObservedObject var m:Model
 var body:some View{
  ZStack{
   Color(.sRGB,red:0.25,green:0.65,blue:0.4,opacity:1)
   GlassEffectContainer(spacing:16){
    Text("Glass").frame(width:[60,140,84,110][m.phase],height:[34,68,44,54][m.phase])
      .glassEffect(.clear.tint([Color.cyan.opacity(0.8).headroom(1.0),Color.purple.opacity(0.2).headroom(3.0),Color.yellow.opacity(0.7).headroom(5.0),Color.black.opacity(0.1).headroom(2.0)][m.phase]).interactive(),in:.rect(cornerRadius:[8,20,10,16][m.phase]))
      .offset(x:[-60,50,-10,20][m.phase],y:[0,24,-18,10][m.phase])
   }
  }.frame(width:340,height:200).environment(\.colorScheme,.dark)
 }
}
@MainActor func run(){
 let app=NSApplication.shared;app.setActivationPolicy(.accessory)
 let w=NSWindow(contentRect:NSRect(x:0,y:0,width:340,height:200),styleMask:[.titled],backing:.buffered,defer:false)
 w.isReleasedWhenClosed=false;w.center();w.appearance=NSAppearance(named:.darkAqua)
 let m=Model();let host=NSHostingView(rootView:Probe(m:m));w.contentView=host;w.makeKeyAndOrderFront(nil)
 defer{w.orderOut(nil)}
 func settle(_ t:Double){CATransaction.flush();RunLoop.current.run(until:Date().addingTimeInterval(t))}
 settle(2);lp26_marker(0)
 let response=[0.5,0.3,0.7];let blend=[0.0,0.2,0.15]
 for i in 0..<3{
  lp26_marker(Int32(i+1))
  withAnimation(.spring(response:response[i],dampingFraction:1,blendDuration:blend[i])){m.phase=i+1}
  settle(i==2 ? 1.2:0.06)
 }
 lp26_marker(4)
}
MainActor.assumeIsolated{run()}

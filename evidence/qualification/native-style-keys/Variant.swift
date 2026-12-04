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
   Color.gray
   GlassEffectContainer(spacing:16){
    Text("Glass").frame(width:[60,140,84,110][m.phase],height:[34,68,44,54][m.phase])
      .glassEffect(([Glass.regular,Glass.clear,Glass.regular,Glass.clear][m.phase]).tint([Color.red.opacity(0.15),Color.blue.opacity(0.8),Color.green.opacity(0.45),Color.orange.opacity(0.3)][m.phase]).interactive(),in:.rect(cornerRadius:[8,20,10,16][m.phase]))
      .offset(x:[-60,50,-10,20][m.phase],y:[0,24,-18,10][m.phase])
   }
  }.frame(width:340,height:200).environment(\.colorScheme,m.phase%2==0 ? .light:.dark)
 }
}
@MainActor func run(){
 let app=NSApplication.shared;app.setActivationPolicy(.accessory)
 let w=NSWindow(contentRect:NSRect(x:0,y:0,width:340,height:200),styleMask:[.titled],backing:.buffered,defer:false)
 w.isReleasedWhenClosed=false;w.center();w.appearance=NSAppearance(named:.aqua)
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

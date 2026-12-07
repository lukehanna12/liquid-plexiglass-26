import AppKit
import SwiftUI
import QuartzCore
import Metal
func word(_ x:Double)->String { String(format:"%016llx",x.bitPattern) }
func descriptor(_ a:Animation?)->[String:Any] {
 guard let a else { return ["family":"nil"] }
 let base=a.base
 var fields=[String:String]()
 for c in Mirror(reflecting:base).children {
  if let k=c.label,let v=c.value as? Double { fields[k]=word(v) }
 }
 return ["family":String(reflecting:type(of:base)), "fields":fields]
}
func emit(_ o:[String:Any]) {
 let data=try! JSONSerialization.data(withJSONObject:o,options:[.sortedKeys])
 print(String(decoding:data,as:UTF8.self));fflush(stdout)
}
let heldOut=CommandLine.arguments.contains("--held-out")
let named:[(String,Animation)]=[
 ("default",.default),("spring",.spring),("smooth",.smooth),("snappy",.snappy),("bouncy",.bouncy),
 ("interactiveSpring",.interactiveSpring),("linear",.linear),("easeIn",.easeIn),("easeOut",.easeOut),("easeInOut",.easeInOut),
 ("springExplicit",.spring(response:0.5,dampingFraction:1,blendDuration:0)),
 ("springDuration",.spring(duration:0.5,bounce:0,blendDuration:0)),
 ("interpolatingSpring",.interpolatingSpring(mass:1,stiffness:150,damping:15,initialVelocity:0.2))]
struct Batch:CustomAnimation {
 nonisolated(unsafe) static var ran=false
 func animate<V:VectorArithmetic>(value:V,time:TimeInterval,context:inout AnimationContext<V>)->V? {
  if Self.ran {return nil};Self.ran=true
  let times:[Double]=heldOut ? [0,0.00013,0.00331,0.0091,0.031,0.071,0.149,0.151,0.277,0.349,0.35,0.35.nextUp,0.499,0.5,0.5.nextUp,0.677,0.887,1.111,1.7,4.2] : [0.0,0.001,1.0/300,0.013,0.05,0.1,0.15,0.2,0.25,0.3,0.35,0.4,0.5,0.6,0.75,1.0,1.5,2.0,3.0,5.0]
  for (name,a) in named {
   for target in (heldOut ? [0.173,-1.375,7.125] : [0.125,2.5,-3.75]) {
    var c=context.withState(AnimationState<Double>())
    for t in times {
     let p=a.animate(value:target,time:t,context:&c)
     let v=a.velocity(value:target,time:t,context:c)
     emit(["kind":"sample","name":name,"target":word(target),"time":word(t),"position":p.map(word) as Any? ?? NSNull(),"velocity":v.map(word) as Any? ?? NSNull(),"logical":c.isLogicallyComplete])
    }
   }
  }
  return nil
 }
}
@MainActor final class Model:ObservableObject {@Published var phase=0}
@MainActor enum Trace {static var records=[[String:Any]]();static func add(_ stage:String,_ t:Transaction){records.append(["stage":stage,"animation":descriptor(t.animation),"disabled":t.disablesAnimations])}}
struct Probe:View {
 @ObservedObject var m:Model
 let implicit:Animation?
 var body:some View {
  VStack {
   Text("\(m.phase)").frame(width:m.phase%2==0 ? 80:120,height:40).glassEffect(.regular)
   Button("Button") {}.buttonStyle(.glass)
   Slider(value:.constant(0.5))
   Picker("Picker",selection:.constant(0)){Text("A").tag(0);Text("B").tag(1)}.pickerStyle(.segmented)
  }
  .transaction{Trace.add("leaf",$0)}
  .animation(implicit,value:m.phase)
  .transaction{Trace.add("root",$0)}
  .padding()
 }
}
@MainActor func main(){
 precondition(MTLCreateSystemDefaultDevice()?.name=="Apple M2")
 for (name,a) in named {emit(["kind":"descriptor","name":name,"animation":descriptor(a)])}
 let app=NSApplication.shared;app.setActivationPolicy(.accessory)
 let w=NSWindow(contentRect:NSRect(x:0,y:0,width:340,height:220),styleMask:[.titled],backing:.buffered,defer:false)
 w.isReleasedWhenClosed=false
 let m=Model()
 let implicitCases:[(String,Animation?)]=heldOut ? [("none",nil),("bouncy",.bouncy),("interactiveSpring",.interactiveSpring),("linear",.linear)] : [("none",nil),("default",.default),("smooth",.smooth),("snappy",.snappy)]
 for (name,implicit) in implicitCases {
  w.contentView=NSHostingView(rootView:Probe(m:m,implicit:implicit));w.orderBack(nil)
  CATransaction.flush();RunLoop.current.run(until:Date().addingTimeInterval(0.12))
  let roots:[(String,Animation?)]=heldOut ? [("none",nil),("withAnimationDefault",.default),("easeOut",.easeOut)] : [("none",nil),("default",.default),("easeInOut",.easeInOut)]
  for root in roots {
   for disabled in [false,true] {
    Trace.records=[]
    var tr=Transaction(animation:root.1);tr.disablesAnimations=disabled
    if root.0=="withAnimationDefault" && !disabled { withAnimation {m.phase+=1} } else { withTransaction(tr){m.phase+=1} }
    CATransaction.flush();RunLoop.current.run(until:Date().addingTimeInterval(0.06))
    emit(["kind":"transaction","implicit":name,"root":root.0,"disabled":disabled,"records":Trace.records])
   }
  }
 }
 w.contentView=NSHostingView(rootView:Probe(m:m,implicit:Animation(Batch())))
 CATransaction.flush();RunLoop.current.run(until:Date().addingTimeInterval(0.2))
 withAnimation(Animation(Batch())){m.phase+=1}
 CATransaction.flush();RunLoop.current.run(until:Date().addingTimeInterval(0.7))
 w.orderOut(nil)
}
MainActor.assumeIsolated{main()}

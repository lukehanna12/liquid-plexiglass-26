import AppKit
import SwiftUI
import QuartzCore
import Metal
func word(_ v:Double)->String{String(format:"%016llx",v.bitPattern)}
func emit(_ o:[String:Any]){
 let d=try! JSONSerialization.data(withJSONObject:o,options:[.sortedKeys]);print(String(decoding:d,as:UTF8.self));fflush(stdout)
}
struct Batch:CustomAnimation{
 nonisolated(unsafe) static var ran=false
 func animate<V:VectorArithmetic>(value:V,time:TimeInterval,context:inout AnimationContext<V>)->V?{
  if Self.ran{return nil};Self.ran=true
  for mass in [0.25,1.0,3.0]{for stiffness in [4.0,100.0,150.0,400.0]{for ratio in [0.0,0.2,0.65,0.999999,1.0,1.000001,1.5,3.0]{for iv in [-2.0,0.0,0.2,3.0]{
   let damping=ratio*2*sqrt(mass*stiffness)
   let spring=Spring(mass:mass,stiffness:stiffness,damping:damping,allowOverDamping:true)
   let anim=Animation.interpolatingSpring(mass:mass,stiffness:stiffness,damping:damping,initialVelocity:iv)
   var ct=context.withState(AnimationState<Double>())
   var cf=context.withState(AnimationState<Float>())
   var rows=[[String:Any]]()
   for t in [0.0,0.000001,0.001,0.017,0.04,0.15,0.4,0.9,1.4,2.6,5.0,10.0]{
    let p=anim.animate(value:2.5,time:t,context:&ct)
    let f=anim.animate(value:Float(2.5),time:t,context:&cf)
    let v=anim.velocity(value:2.5,time:t,context:ct)
    rows.append(["t":word(t),"p":p.map(word) as Any? ?? NSNull(),"f":f.map{String(format:"%08x",$0.bitPattern)} as Any? ?? NSNull(),"v":v.map(word) as Any? ?? NSNull(),"complete":ct.isLogicallyComplete,"springP":word(spring.value(target:2.5,initialVelocity:iv*2.5,time:t)),"springV":word(spring.velocity(target:2.5,initialVelocity:iv*2.5,time:t))])
   }
   let defaultSpring=Spring(mass:mass,stiffness:stiffness,damping:damping)
   emit(["mass":word(mass),"stiffness":word(stiffness),"damping":word(damping),"ratio":word(ratio),"iv":word(iv),"resolved":[word(spring.mass),word(spring.stiffness),word(spring.damping),word(spring.response),word(spring.dampingRatio),word(spring.duration),word(spring.bounce),word(spring.settlingDuration)],"default":[word(defaultSpring.mass),word(defaultSpring.stiffness),word(defaultSpring.damping),word(defaultSpring.response),word(defaultSpring.dampingRatio)],"rows":rows])
  }}}}
  return nil
 }
}
@MainActor final class Model:ObservableObject{@Published var phase=false}
struct Probe:View{
 @ObservedObject var m:Model
 var body:some View{Text("Glass").frame(width:m.phase ? 150:60,height:40).glassEffect(.regular).offset(x:m.phase ? 25:0).padding(30)}
}
@MainActor func main(){
 precondition(MTLCreateSystemDefaultDevice()?.name=="Apple M2")
 let app=NSApplication.shared;app.setActivationPolicy(.accessory)
 let w=NSWindow(contentRect:NSRect(x:0,y:0,width:340,height:180),styleMask:[.titled],backing:.buffered,defer:false)
 w.isReleasedWhenClosed=false;w.center()
 let m=Model();w.contentView=NSHostingView(rootView:Probe(m:m));w.makeKeyAndOrderFront(nil)
 CATransaction.flush();RunLoop.current.run(until:Date().addingTimeInterval(0.5))
 withAnimation(Animation(Batch())){m.phase=true}
 CATransaction.flush();RunLoop.current.run(until:Date().addingTimeInterval(1));w.orderOut(nil)
}
MainActor.assumeIsolated{main()}

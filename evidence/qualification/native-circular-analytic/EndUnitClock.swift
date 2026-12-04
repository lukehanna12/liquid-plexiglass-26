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
   let anim=Animation.interpolatingSpring(mass:mass,stiffness:stiffness,damping:damping,initialVelocity:iv)
   func probe(_ t:Double,_ target:Double)->[Bool] {
    var c=context.withState(AnimationState<Double>())
    let p=anim.animate(value:target,time:t,context:&c)
    return [p==nil,c.isLogicallyComplete]
   }
   func boundary(_ target:Double,_ flag:Int)->Double {
    if !probe(10000,target)[flag]{return .infinity}
    var a=0.0,b=10000.0
    for _ in 0..<80 {let mid=(a+b)/2;if mid==a || mid==b{break};if probe(mid,target)[flag]{b=mid}else{a=mid}}
    return b
   }
   var rows=[[String:Any]]()
   for target in [0.0,0.125,2.5,100.0]{
    let end=boundary(target,0)
    // Logical flag is false once the fresh animation already returns nil,
    // so test explicitly around the nominal duration instead.
    let duration=2*Double.pi/sqrt(stiffness)
    rows.append(["target":word(target),"end":word(end),"atDuration":probe(duration,target),"beforeDuration":probe(duration.nextDown,target),"afterDuration":probe(duration.nextUp,target),"atEnd":end.isFinite ? probe(end,target):[],"beforeEnd":end.isFinite ? probe(end.nextDown,target):[]])
   }
   emit(["mass":word(mass),"stiffness":word(stiffness),"damping":word(damping),"iv":word(iv),"rows":rows])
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

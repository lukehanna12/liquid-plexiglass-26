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
  var seed:UInt64=0x21a6cfd4
  func rnd()->Double {seed=seed &* 6364136223846793005 &+ 1442695040888963407;return Double(seed>>11)/9007199254740992.0}
  typealias Pair=AnimatablePair<AnimatablePair<CGFloat,CGFloat>,AnimatablePair<CGFloat,CGFloat>>
  let pair=Pair(AnimatablePair(CGFloat(1.25),CGFloat(-2.5)),AnimatablePair(CGFloat(0.125),CGFloat(9.0)))
  func pw(_ p:Pair)->[String]{[p.first.first,p.first.second,p.second.first,p.second.second].map{word(Double($0))}}
  for i in 0..<384 {
   let mass=0.125+3.875*rnd(),stiffness=1+499*rnd(),ratio=i%8==0 ? 1.0 : 2.5*rnd(),iv=12*rnd()-6
   let damping=ratio*2*sqrt(mass*stiffness),target=Double(Float(20*rnd()-10))
   let anim=Animation.interpolatingSpring(mass:mass,stiffness:stiffness,damping:damping,initialVelocity:iv)
   var ct=context.withState(AnimationState<Double>()),cf=context.withState(AnimationState<Float>()),cp=context.withState(AnimationState<Pair>())
   var rows=[[String:Any]]()
   for t in ([0.0,0.000001,0.001,0.017,0.04,0.15,0.4,0.9,1.4,2.6,5.0,10.0]+(0..<16).map({_ in 4*rnd()})).sorted(){
    let p=anim.animate(value:target,time:t,context:&ct),f=anim.animate(value:Float(target),time:t,context:&cf),pp=anim.animate(value:pair,time:t,context:&cp)
    let v=anim.velocity(value:target,time:t,context:ct)
    rows.append(["t":word(t),"p":p.map(word) as Any? ?? NSNull(),"f":f.map{String(format:"%08x",$0.bitPattern)} as Any? ?? NSNull(),"pair":pp.map(pw) as Any? ?? NSNull(),"v":v.map(word) as Any? ?? NSNull(),"complete":ct.isLogicallyComplete])
   }
   emit(["mass":word(mass),"stiffness":word(stiffness),"damping":word(damping),"iv":word(iv),"target":word(target),"rows":rows])
  }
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

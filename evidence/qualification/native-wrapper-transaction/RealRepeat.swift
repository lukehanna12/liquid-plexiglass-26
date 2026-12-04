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
  var seed:UInt64=0x91af450b
  func rnd()->Double{seed=seed &* 6364136223846793005 &+ 1442695040888963407;return Double(seed>>11)/9007199254740992}
  typealias Pair=AnimatablePair<AnimatablePair<CGFloat,CGFloat>,AnimatablePair<CGFloat,CGFloat>>
  let pair=Pair(AnimatablePair(CGFloat(1.25),CGFloat(-2.5)),AnimatablePair(CGFloat(0.125),CGFloat(9.0)))
  func pw(_ p:Pair)->[String]{[p.first.first,p.first.second,p.second.first,p.second.second].map{word(Double($0))}}
  let types=[Animation.linear(duration:0.5),Animation.timingCurve(.circularEaseInOut,duration:0.5),Animation.spring(response:0.5,dampingFraction:0.8,blendDuration:0.1),Animation.interpolatingSpring(mass:1,stiffness:150,damping:15,initialVelocity:0.2)]
  for (i,base) in types.enumerated(){for count in [0,1,2,3,4,5]{for reverse in [false,true]{for forever in [false,true]{
   let anim=forever ? base.repeatForever(autoreverses:reverse):base.repeatCount(count,autoreverses:reverse)
   var c=context.withState(AnimationState<Double>()),f=context.withState(AnimationState<Float>()),p=context.withState(AnimationState<Pair>())
   var t=0.0
   var rows=[[String:Any]]()
   for step in 0..<96 {
    let d=anim.animate(value:2.5,time:t,context:&c),fv=anim.animate(value:Float(2.5),time:t,context:&f),pv=anim.animate(value:pair,time:t,context:&p)
    rows.append(["t":word(t),"p":d.map(word) as Any? ?? NSNull(),"f":fv.map{String(format:"%08x",$0.bitPattern)} as Any? ?? NSNull(),"pair":pv.map(pw) as Any? ?? NSNull(),"logical":c.isLogicallyComplete,"floatLogical":f.isLogicallyComplete,"pairLogical":p.isLogicallyComplete,"v":anim.velocity(value:2.5,time:t,context:c).map(word) as Any? ?? NSNull()])
    if d==nil && fv==nil && pv==nil{break}
    t += step%11==0 ? 0.7+rnd() : rnd()*0.17
   }
   emit(["base":i,"count":count,"reverse":reverse,"forever":forever,"rows":rows])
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

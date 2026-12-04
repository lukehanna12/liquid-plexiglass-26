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
  let base=Animation.linear(duration:0.5)
  let circ=Animation.timingCurve(.circularEaseInOut,duration:0.5)
  let fluid=Animation.spring(response:0.5,dampingFraction:0.8,blendDuration:0.1)
  let types=[base,circ,fluid]
  let times:[Double]=[-0.1,0,0.001,0.05,0.099999999999,0.1,0.100000000001,0.125,0.2,0.249999999999,0.25,0.250000000001,0.3,0.4,0.499999999999,0.5,0.500000000001,0.6,0.75,0.999999999999,1,1.000000000001,1.1,1.25,1.5,2,3,4]
  for (i,base) in types.enumerated(){
   let cases:[(String,Animation)]=[("base",base),("delay",base.delay(0.1)),("negativeDelay",base.delay(-0.1)),("zeroDelay",base.delay(0)),("slow",base.speed(0.5)),("fast",base.speed(2)),("zeroSpeed",base.speed(0)),("negativeSpeed",base.speed(-1)),("logical",base.logicallyComplete(after:0.25)),("logicalZero",base.logicallyComplete(after:0)),("logicalLate",base.logicallyComplete(after:2)),("repeat2",base.repeatCount(2,autoreverses:false)),("reverse2",base.repeatCount(2,autoreverses:true)),("repeat3",base.repeatCount(3,autoreverses:false)),("reverse3",base.repeatCount(3,autoreverses:true)),("forever",base.repeatForever(autoreverses:false)),("reverseForever",base.repeatForever(autoreverses:true)),("delayFast",base.delay(0.1).speed(2)),("fastDelay",base.speed(2).delay(0.1)),("repeatDelay",base.repeatCount(2,autoreverses:true).delay(0.1)),("delayRepeat",base.delay(0.1).repeatCount(2,autoreverses:true)),("logicalFast",base.logicallyComplete(after:0.25).speed(2)),("fastLogical",base.speed(2).logicallyComplete(after:0.25))]
   for (name,anim) in cases{
    // Negative clock inputs into fluid integration and invalid zero/negative
    // speed are not tested in stateful spring contexts.
    if i==2 && ["negativeSpeed","zeroSpeed"].contains(name){continue}
    var c=context.withState(AnimationState<Double>()),f=context.withState(AnimationState<Float>())
    var rows=[[String:Any]]()
    for t in times where i != 2 || t>=0 {
     let p=anim.animate(value:2.5,time:t,context:&c),pf=anim.animate(value:Float(2.5),time:t,context:&f)
     let v=anim.velocity(value:2.5,time:t,context:c),vf=anim.velocity(value:Float(2.5),time:t,context:f)
     rows.append(["t":word(t),"p":p.map(word) as Any? ?? NSNull(),"f":pf.map{String(format:"%08x",$0.bitPattern)} as Any? ?? NSNull(),"v":v.map(word) as Any? ?? NSNull(),"fv":vf.map{String(format:"%08x",$0.bitPattern)} as Any? ?? NSNull(),"logical":c.isLogicallyComplete])
    }
    emit(["base":i,"name":name,"rows":rows])
   }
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

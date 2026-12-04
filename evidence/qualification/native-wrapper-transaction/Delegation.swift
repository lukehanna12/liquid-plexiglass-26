import AppKit
import SwiftUI
import QuartzCore
import Metal
func word(_ v:Double)->String{String(format:"%016llx",v.bitPattern)}
func emit(_ o:[String:Any]){
 let d=try! JSONSerialization.data(withJSONObject:o,options:[.sortedKeys]);print(String(decoding:d,as:UTF8.self));fflush(stdout)
}
struct Witness:CustomAnimation{
 let duration:Double
 nonisolated(unsafe) static var records=[[String:Any]]()
 func animate<V:VectorArithmetic>(value:V,time:TimeInterval,context:inout AnimationContext<V>)->V?{
  Self.records.append(["op":"animate","time":word(time),"logical":context.isLogicallyComplete])
  if time>duration{return nil};var v=value;v.scale(by:time);return v
 }
 func velocity<V:VectorArithmetic>(value:V,time:TimeInterval,context:AnimationContext<V>)->V?{
  Self.records.append(["op":"velocity","time":word(time),"logical":context.isLogicallyComplete]);return value
 }
 func shouldMerge<V:VectorArithmetic>(previous:Animation,value:V,time:TimeInterval,context:inout AnimationContext<V>)->Bool{
  Self.records.append(["op":"merge","time":word(time),"logical":context.isLogicallyComplete]);return true
 }
}
struct Batch:CustomAnimation{
 nonisolated(unsafe) static var ran=false
 func animate<V:VectorArithmetic>(value:V,time:TimeInterval,context:inout AnimationContext<V>)->V?{
  if Self.ran{return nil};Self.ran=true
  for duration in [0.25,0.5,0.71]{
   let base=Animation(Witness(duration:duration))
   let cases:[(String,Animation)]=[("base",base),("delay",base.delay(0.1)),("negativeDelay",base.delay(-0.1)),("zeroDelay",base.delay(0)),("slow",base.speed(0.5)),("fast",base.speed(2)),("zeroSpeed",base.speed(0)),("negativeSpeed",base.speed(-1)),("logical",base.logicallyComplete(after:0.25)),("logicalZero",base.logicallyComplete(after:0)),("logicalLate",base.logicallyComplete(after:2)),("repeat2",base.repeatCount(2,autoreverses:false)),("reverse2",base.repeatCount(2,autoreverses:true)),("forever",base.repeatForever(autoreverses:false)),("reverseForever",base.repeatForever(autoreverses:true)),("delayFast",base.delay(0.1).speed(2)),("fastDelay",base.speed(2).delay(0.1)),("logicalFast",base.logicallyComplete(after:0.25).speed(2)),("fastLogical",base.speed(2).logicallyComplete(after:0.25))]
   for (name,anim) in cases{
    var c=context.withState(AnimationState<Double>())
    for t in [0.0,0.01,0.05,0.1,0.125,0.2,0.25,0.3,0.4,0.5,0.500000000001,0.6,0.75,1,1.000000000001,1.1,1.25,1.5,2.0,3.0] {
     Witness.records=[]
     let p=anim.animate(value:2.5,time:t,context:&c)
     let v=anim.velocity(value:2.5,time:t,context:c)
     var mergeContext=context.withState(AnimationState<Double>())
     let merged=anim.shouldMerge(previous:base,value:2.5,time:t,context:&mergeContext)
     emit(["name":name,"duration":word(duration),"t":word(t),"p":p.map(word) as Any? ?? NSNull(),"v":v.map(word) as Any? ?? NSNull(),"logical":c.isLogicallyComplete,"merged":merged,"calls":Witness.records])
    }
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

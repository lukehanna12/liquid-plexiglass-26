import AppKit
import SwiftUI
import QuartzCore
import Metal
func word(_ v:Double)->String{String(format:"%016llx",v.bitPattern)}
func emit(_ o:[String:Any]){
 let d=try! JSONSerialization.data(withJSONObject:o,options:[.sortedKeys]);print(String(decoding:d,as:UTF8.self));fflush(stdout)
}
struct CounterKey:AnimationStateKey{static var defaultValue:Int{0}}
struct Witness:CustomAnimation{
 let duration:Double
 nonisolated(unsafe) static var records=[[String:Any]]()
 func animate<V:VectorArithmetic>(value:V,time:TimeInterval,context:inout AnimationContext<V>)->V?{
  Self.records.append(["op":"animate","time":word(time),"logical":context.isLogicallyComplete,"counter":context.state[CounterKey.self],"target":word((value as? Double) ?? 0)])
  context.state[CounterKey.self]+=1
  if time>=0.2{context.isLogicallyComplete=true}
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
   let cases:[(String,Animation)]=[("repeat0",base.repeatCount(0,autoreverses:false)),("repeat1",base.repeatCount(1,autoreverses:false)),("reverse1",base.repeatCount(1,autoreverses:true)),("repeat2",base.repeatCount(2,autoreverses:false)),("reverse2",base.repeatCount(2,autoreverses:true)),("repeat3",base.repeatCount(3,autoreverses:false)),("reverse3",base.repeatCount(3,autoreverses:true)),("forever",base.repeatForever(autoreverses:false)),("reverseForever",base.repeatForever(autoreverses:true))]
   for (name,anim) in cases{
    var c=context.withState(AnimationState<Double>())
    for t in [0.0,0.11,0.23,0.51,0.52,0.73,1.21,1.31,1.72,2.13,3.41,4.51,6.2,9.0] {
     Witness.records=[]
     let p=anim.animate(value:2.5,time:t,context:&c)
     let v=anim.velocity(value:2.5,time:t,context:c)
     var mergeContext=context.withState(AnimationState<Double>())
     let merged=anim.shouldMerge(previous:base,value:2.5,time:t,context:&mergeContext)
     emit(["name":name,"duration":word(duration),"t":word(t),"p":p.map(word) as Any? ?? NSNull(),"v":v.map(word) as Any? ?? NSNull(),"logical":c.isLogicallyComplete,"merged":merged,"calls":Witness.records])
     if p==nil{break}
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

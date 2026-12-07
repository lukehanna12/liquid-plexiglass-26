// Owned SwiftUI animation context, actual native wrapper delegation.
// The native child logs input time, logical flag and private-to-this-witness
// public AnimationStateKey; no inspection of framework memory.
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
  if time>=0.125{context.isLogicallyComplete=true}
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
  for split in 0..<2 {
   var seed:UInt64=split==0 ? 0x73a8f1d9 : 0x519c22f7
   func rnd()->UInt64{seed=seed &* 6364136223846793005 &+ 1442695040888963407;return seed>>32}
   for i in 0..<96{
    let duration=Double(1+rnd()%29)/64,base=Animation(Witness(duration:duration))
    var anim=base,wrappers=[[String:Any]]()
    let depth=3+i%6
    for j in 0..<depth{
     // At least one repeat. Multiple repeats, delay/logical/speed
     // surrounding repeats, negative delays, zero/negative speeds.
     let kind=j==i%depth ? 3:Int(rnd()%4)
     if kind==3{
      let count=Int(rnd()%4),forever=rnd()%8==0,reverse=rnd()%2==0
      anim=forever ? anim.repeatForever(autoreverses:reverse):anim.repeatCount(count,autoreverses:reverse)
      wrappers.append(["kind":kind,"count":count,"forever":forever,"reverse":reverse])
     }else{
      let v=kind==0 ? Double(Int(rnd()%29)-10)/64:kind==1 ? [-2.0,0,0.25,1,4][Int(rnd()%5)]:Double(Int(rnd()%25)-5)/64
      if kind==0{anim=anim.delay(v)}else if kind==1{anim=anim.speed(v)}else{anim=anim.logicallyComplete(after:v)}
      wrappers.append(["kind":kind,"value":word(v)])
     }
    }
    var c=context.withState(AnimationState<Double>())
    var t=0.0
    for step in 0..<48{
     Witness.records=[]
     let p=anim.animate(value:2.5,time:t,context:&c)
     let v=anim.velocity(value:2.5,time:t,context:c)
     var mergeContext=context.withState(AnimationState<Double>())
     let merged=anim.shouldMerge(previous:base,value:2.5,time:t,context:&mergeContext)
     emit(["split":split,"id":i,"step":step,"duration":word(duration),"wrappers":wrappers,"t":word(t),"p":p.map(word) as Any? ?? NSNull(),"v":v.map(word) as Any? ?? NSNull(),"logical":c.isLogicallyComplete,"merged":merged,"calls":Witness.records])
     if p==nil{break}
     t += step%5==0 ? Double(24+rnd()%80)/64:Double(rnd()%15)/128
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
 let app=NSApplication.shared;app.setActivationPolicy(.prohibited)
 let w=NSWindow(contentRect:NSRect(x:0,y:0,width:340,height:180),styleMask:[.borderless],backing:.buffered,defer:false)
 w.isReleasedWhenClosed=false
 let m=Model();w.contentView=NSHostingView(rootView:Probe(m:m));w.orderFront(nil)
 CATransaction.flush();RunLoop.current.run(until:Date().addingTimeInterval(0.3))
 withAnimation(Animation(Batch())){m.phase=true}
 CATransaction.flush();RunLoop.current.run(until:Date().addingTimeInterval(0.7));w.orderOut(nil)
}
MainActor.assumeIsolated{main()}

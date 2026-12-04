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
  var seed:UInt64=0x4c7e912a
  func rnd()->Double{seed=seed &* 6364136223846793005 &+ 1442695040888963407;return Double(seed>>11)/9007199254740992}
  for i in 0..<256 {
   let duration=0.01+1.5*rnd(),base=Animation(Witness(duration:duration))
   var anim=base
   var wrappers=[[String:Any]]()
   for j in 0..<(1+i%6){
    let kind=(i+j*7)%3
    let v=kind==0 ? rnd()*1.4-0.4:kind==1 ? rnd()*3-0.5:rnd()*2-0.1
    if kind==0 {anim=anim.delay(v)}else if kind==1{anim=anim.speed(v)}else{anim=anim.logicallyComplete(after:v)}
    wrappers.append(["kind":kind,"value":word(v)])
   }
   var c=context.withState(AnimationState<Double>())
   var t=0.0
   for step in 0..<32 {
    Witness.records=[]
    let p=anim.animate(value:2.5,time:t,context:&c)
    let v=anim.velocity(value:2.5,time:t,context:c)
    var mergeContext=context.withState(AnimationState<Double>())
    let merged=anim.shouldMerge(previous:base,value:2.5,time:t,context:&mergeContext)
    emit(["id":i,"duration":word(duration),"wrappers":wrappers,"t":word(t),"p":p.map(word) as Any? ?? NSNull(),"v":v.map(word) as Any? ?? NSNull(),"logical":c.isLogicallyComplete,"merged":merged,"calls":Witness.records])
    t += step%8==0 ? 0.001 : 0.15*rnd()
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

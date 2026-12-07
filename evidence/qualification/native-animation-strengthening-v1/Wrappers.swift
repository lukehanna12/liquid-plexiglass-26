import AppKit
import SwiftUI
import QuartzCore
import Metal
func word(_ x:Double)->String{String(format:"%016llx",x.bitPattern)}
func emit(_ o:[String:Any]){print(String(decoding:try! JSONSerialization.data(withJSONObject:o,options:[.sortedKeys]),as:UTF8.self));fflush(stdout)}
struct Batch:CustomAnimation{
 nonisolated(unsafe) static var ran=false
 func animate<V:VectorArithmetic>(value:V,time:TimeInterval,context:inout AnimationContext<V>)->V?{
  if Self.ran{return nil};Self.ran=true
  let held=CommandLine.arguments.contains("--held")
  let params:[[Double]]=held ? [[0.75,100,20,-1.25],[1.5,40,18,3.5],[1,100,0,0],[1,100,25,0]] : [[1,100,20,0],[1,100,12,0.5],[1,100,0,2],[2,80,40,-2]]
  let times:[Double]=held ? [0,0.03125,0.125,0.1875,0.25,0.3125,0.375,0.5,0.6875,0.875,1,1.125,1.5,1.75,2.25,3,4,6,8,12] : [0,0.0625,0.125,0.25,0.375,0.5,0.625,0.75,1,1.25,1.5,1.75,2,2.5,3,4,5,6,8,12]
  for p in params{
   let base=Animation.interpolatingSpring(mass:p[0],stiffness:p[1],damping:p[2],initialVelocity:p[3])
   let variants:[(String,Animation)]=[
    ("base",base),("delay",base.delay(0.125)),("speed",base.speed(2)),
    ("slow",base.speed(0.5)),("logical",base.logicallyComplete(after:0.25)),
    ("delaySpeedLogical",base.delay(0.125).speed(2).logicallyComplete(after:0.25)),
    ("repeat",base.repeatCount(2,autoreverses:false)),("reverse",base.repeatCount(2,autoreverses:true)),
    ("nested",base.repeatCount(2,autoreverses:true).repeatCount(3,autoreverses:false)),
    ("repeatDelay",base.repeatCount(2,autoreverses:true).delay(0.125)),
    ("delayRepeat",base.delay(0.125).repeatCount(2,autoreverses:true)),
    ("repeatLogical",base.repeatCount(2,autoreverses:true).logicallyComplete(after:0.25)),
    ("logicalRepeat",base.logicallyComplete(after:0.25).repeatCount(2,autoreverses:true))]
   for (name,a) in variants{for target in (held ? [-0.375,1.625] : [0.625,-2.5]){
    var c=context.withState(AnimationState<Double>())
    var rows=[[String:Any]]()
    for t in times{
     let x=a.animate(value:target,time:t,context:&c)
     let v=a.velocity(value:target,time:t,context:c)
     rows.append(["t":word(t),"p":x.map(word) as Any? ?? NSNull(),"v":v.map(word) as Any? ?? NSNull(),"logical":c.isLogicallyComplete])
     if x==nil{break}
    }
    emit(["parameters":p.map(word),"name":name,"target":word(target),"rows":rows])
   }}
  }
  return nil
 }
}
@MainActor final class Model:ObservableObject{@Published var phase=false}
struct Probe:View{@ObservedObject var m:Model;var body:some View{Text("Glass").frame(width:m.phase ? 150:60,height:40).glassEffect(.regular).padding(30)}}
@MainActor func main(){
 precondition(MTLCreateSystemDefaultDevice()?.name=="Apple M2")
 let app=NSApplication.shared;app.setActivationPolicy(.accessory)
 let w=NSWindow(contentRect:NSRect(x:0,y:0,width:340,height:180),styleMask:[.titled],backing:.buffered,defer:false)
 w.isReleasedWhenClosed=false
 let m=Model();w.contentView=NSHostingView(rootView:Probe(m:m));w.orderBack(nil)
 CATransaction.flush();RunLoop.current.run(until:Date().addingTimeInterval(0.2))
 withAnimation(Animation(Batch())){m.phase=true}
 CATransaction.flush();RunLoop.current.run(until:Date().addingTimeInterval(0.6));w.orderOut(nil)
}
MainActor.assumeIsolated{main()}

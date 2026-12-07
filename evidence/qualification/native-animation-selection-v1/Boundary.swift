import AppKit
import SwiftUI
import QuartzCore
import Metal
func word(_ x:Double)->String {String(format:"%016llx",x.bitPattern)}
func emit(_ o:[String:Any]){
 let data=try! JSONSerialization.data(withJSONObject:o,options:[.sortedKeys])
 print(String(decoding:data,as:UTF8.self));fflush(stdout)
}
struct Batch:CustomAnimation{
 nonisolated(unsafe) static var ran=false
 func animate<V:VectorArithmetic>(value:V,time:TimeInterval,context:inout AnimationContext<V>)->V?{
  if Self.ran{return nil};Self.ran=true
  let q:Double=1.0/1048576.0
  let times:[Double]=[0,Double.leastNonzeroMagnitude,q.nextDown,q,q.nextUp,0.5.nextDown,0.5,0.5.nextUp,(1-q).nextDown,1-q,(1-q).nextUp,1.0.nextDown,1]
  let curves:[[Double]]=[[0,0,0,0],[0,1,0,1],[1,0,0,1],[1,1,0,0],[1,0,1,0],[0,0,1,1],[0.00001,-0.3,0.99999,1.3],[0.99,0.25,0.01,0.75],[0.25,-4,0.75,4],[0.15,0.75,0.85,0.25],[0.5,0.5,0.5,0.5]]
  for c in curves {
   let u=UnitCurve.bezier(startControlPoint:UnitPoint(x:c[0],y:c[1]),endControlPoint:UnitPoint(x:c[2],y:c[3]))
   for t in times {
    emit(["kind":"cubic","controls":c.map(word),"t":word(t),"p":word(u.value(at:t)),"v":word(u.velocity(at:t))])
   }
  }
  for (n,u) in [("in",UnitCurve.circularEaseIn),("out",UnitCurve.circularEaseOut),("inOut",UnitCurve.circularEaseInOut)] {
   for t in times {
    emit(["kind":"circular","curve":n,"t":word(t),"p":word(u.value(at:t)),"v":word(u.velocity(at:t))])
   }
   for duration in [0.0,0.017,0.35,1.125] {
    let a=Animation.timingCurve(u,duration:duration)
    for t in [0.0,duration/2,duration.nextDown,duration,duration.nextUp] {
     var ct=context.withState(AnimationState<Double>())
     let p=a.animate(value:0.0,time:t,context:&ct)
     let v=a.velocity(value:0.0,time:t,context:ct)
     emit(["kind":"circularZero","curve":n,"duration":word(duration),"t":word(t),"p":p.map(word) as Any? ?? NSNull(),"v":v.map(word) as Any? ?? NSNull(),"logical":ct.isLogicallyComplete])
    }
   }
  }
  for mass in [0.375,1.75,3.5] {for stiffness in [2.0,73.0,321.0]{for ratio in [0.0,0.03,0.25,0.8,1.0.nextDown,1.0,1.0.nextUp,1.25,2.75]{for iv in [-5.5,-0.17,0.0,2.25,5.75]{
   let damping=ratio*2*sqrt(mass*stiffness)
   let a=Animation.interpolatingSpring(mass:mass,stiffness:stiffness,damping:damping,initialVelocity:iv)
   func probe(_ t:Double,_ target:Double)->[String:Any] {
    var c=context.withState(AnimationState<Double>())
    let p=a.animate(value:target,time:t,context:&c)
    let v=a.velocity(value:target,time:t,context:c)
    return ["t":word(t),"p":p.map(word) as Any? ?? NSNull(),"v":v.map(word) as Any? ?? NSNull(),"logical":c.isLogicallyComplete]
   }
   func boundary(_ target:Double)->Double{
    if probe(1e6,target)["p"] is String{return .infinity}
    var lo=0.0,hi=1e6
    for _ in 0..<100{let mid=lo+(hi-lo)/2;if mid==lo || mid==hi{break};if probe(mid,target)["p"] is NSNull{hi=mid}else{lo=mid}}
    return hi
   }
   let logical=2*Double.pi/sqrt(stiffness)
   var results=[[String:Any]]()
   for target in [0.0,-0.625,3.125] {
    let end=boundary(target)
    let ts=[0.0,0.013,0.127,logical.nextDown,logical,logical.nextUp,1.37,9.1]+(end.isFinite ? [end.nextDown,end,end.nextUp]:[])
    results.append(["target":word(target),"end":word(end),"samples":ts.map{probe($0,target)}])
   }
   emit(["kind":"analytic","mass":word(mass),"stiffness":word(stiffness),"damping":word(damping),"iv":word(iv),"ratio":word(ratio),"results":results])
  }}}}
  return nil
 }
}
@MainActor final class Model:ObservableObject{@Published var phase=false}
struct Probe:View{
 @ObservedObject var m:Model
 var body:some View{Text("Glass").frame(width:m.phase ? 150:60,height:40).glassEffect(.regular).padding(30)}
}
@MainActor func main(){
 precondition(MTLCreateSystemDefaultDevice()?.name=="Apple M2")
 let app=NSApplication.shared;app.setActivationPolicy(.accessory)
 let w=NSWindow(contentRect:NSRect(x:0,y:0,width:340,height:180),styleMask:[.titled],backing:.buffered,defer:false)
 w.isReleasedWhenClosed=false
 let m=Model();w.contentView=NSHostingView(rootView:Probe(m:m));w.orderBack(nil)
 CATransaction.flush();RunLoop.current.run(until:Date().addingTimeInterval(0.2))
 withAnimation(Animation(Batch())){m.phase=true}
 CATransaction.flush();RunLoop.current.run(until:Date().addingTimeInterval(0.5));w.orderOut(nil)
}
MainActor.assumeIsolated{main()}

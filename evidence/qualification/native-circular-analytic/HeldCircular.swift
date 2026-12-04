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
  let curves:[UnitCurve]=[.linear,.circularEaseIn,.circularEaseOut,.circularEaseInOut]
  typealias Pair=AnimatablePair<AnimatablePair<CGFloat,CGFloat>,AnimatablePair<CGFloat,CGFloat>>
  let pair=Pair(AnimatablePair(CGFloat(1.2345),CGFloat(-2.6789)),AnimatablePair(CGFloat(0.13579),CGFloat(9.02468)))
  func pw(_ p:Pair)->[String]{[p.first.first,p.first.second,p.second.first,p.second.second].map{word(Double($0))}}
  let ts:[Double]=[0.0,Double.leastNonzeroMagnitude,1e-12,1e-8,0.49999999999999994,0.5,0.5000000000000001,1.0.nextDown,1.0]
  for (kind,c) in curves.enumerated(){
   for t in ts{
    emit(["kind":kind,"t":word(t),"p":word(c.value(at:t)),"v":word(c.velocity(at:t))])
   }
   for duration in [0.0037,0.1234567,0.333333333,0.71,1.1234,2.71828]{
    let a=Animation.timingCurve(c,duration:duration)
    var ct=context.withState(AnimationState<Double>())
    var cf=context.withState(AnimationState<Float>())
    var cp=context.withState(AnimationState<Pair>())
    for t in [-0.01,0.0,0.001,0.017,0.04,0.15,0.4,0.5,0.9,1.0,1.000000001].map({$0*(duration>0 ? duration:1)}){
     let p=a.animate(value:2.1234567,time:t,context:&ct);let f=a.animate(value:Float(2.1234567),time:t,context:&cf)
     let vp=a.animate(value:pair,time:t,context:&cp)
     let vv=a.velocity(value:pair,time:t,context:cp)
     let fv=a.velocity(value:Float(2.1234567),time:t,context:cf)
     emit(["pair":vp.map(pw) as Any? ?? NSNull(),"pairV":vv.map(pw) as Any? ?? NSNull(),"floatV":fv.map{String(format:"%08x",$0.bitPattern)} as Any? ?? NSNull(),"kind":kind,"duration":word(duration),"t":word(t),"p":p.map(word) as Any? ?? NSNull(),"f":f.map{String(format:"%08x",$0.bitPattern)} as Any? ?? NSNull(),"v":a.velocity(value:2.1234567,time:t,context:ct).map(word) as Any? ?? NSNull(),"complete":ct.isLogicallyComplete])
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

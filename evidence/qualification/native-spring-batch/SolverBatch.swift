import AppKit
import SwiftUI
import QuartzCore
import Metal

func word(_ v:Double)->String { String(format:"%016llx",v.bitPattern) }
func emit(_ o:[String:Any]){
 let d=try! JSONSerialization.data(withJSONObject:o,options:[.sortedKeys])
 print(String(decoding:d,as:UTF8.self));fflush(stdout)
}
struct Batch:CustomAnimation {
 func animate<V:VectorArithmetic>(value:V,time:TimeInterval,context:inout AnimationContext<V>)->V?{
  if !Self.ran {
   Self.ran=true
   context.state[DidRun.self]=true
   // Obtain fresh public animation states of arbitrary VectorArithmetic types
   // using the actual context supplied by SwiftUI.
   run(context:context)
  }
  return nil
 }
 nonisolated(unsafe) static var ran=false
 struct DidRun:AnimationStateKey { static let defaultValue=false }
 func run<V:VectorArithmetic>(context:AnimationContext<V>){
  let responses=[0.005,0.03,0.05,0.12,0.3,0.5,0.9,1.5]
  let damping=[0.2,0.65,1.0,1.4]
  let deltas=[-2.5,0.03125,1.0,100.0]
  let times=[0.0,0.0001,1.0/300,0.008,0.016,0.033,0.05,0.1,0.18,0.3,0.5,0.7,0.9,1.2,1.6,2.0,3.1,3.12,4.0]
  var cases=0
  for r in responses { for d in damping { for x in deltas {
   let a=Animation.spring(response:r,dampingFraction:d,blendDuration:0)
   var c=context.withState(AnimationState<Double>())
   var rows=[[String:Any]]()
   for t in times {
    let p=a.animate(value:x,time:t,context:&c)
    let v=a.velocity(value:x,time:t,context:c)
    rows.append(["t":word(t),"position":p.map(word) as Any? ?? NSNull(),"velocity":v.map(word) as Any? ?? NSNull(),"complete":c.isLogicallyComplete])
    if p==nil {break}
   }
   emit(["kind":"double","response":word(r),"damping":word(d),"delta":word(x),"rows":rows])
   cases+=1
  }}}
  // Direct generic Float, nonzero nested CGFloat vector, and multiple
  // response/damping/clock domains with the same native context.
  for r in responses { for d in damping { for x in deltas {
   let a=Animation.spring(response:r,dampingFraction:d,blendDuration:0)
   var c=context.withState(AnimationState<Float>())
   var rows=[[String:Any]]()
   for t in times {
    let p=a.animate(value:Float(x),time:t,context:&c)
    let v=a.velocity(value:Float(x),time:t,context:c)
    rows.append(["t":word(t),"position":p.map{String(format:"%08x",$0.bitPattern)} as Any? ?? NSNull(),"velocity":v.map{String(format:"%08x",$0.bitPattern)} as Any? ?? NSNull(),"complete":c.isLogicallyComplete])
    if p==nil {break}
   }
   emit(["kind":"float","response":word(r),"damping":word(d),"delta":word(x),"rows":rows]);cases+=1
  }}}
  typealias Pair=AnimatablePair<AnimatablePair<CGFloat,CGFloat>,AnimatablePair<CGFloat,CGFloat>>
  func pack(_ x:[Double])->Pair {Pair(AnimatablePair(CGFloat(x[0]),CGFloat(x[1])),AnimatablePair(CGFloat(x[2]),CGFloat(x[3])))}
  func words(_ p:Pair)->[String]{[p.first.first,p.first.second,p.second.first,p.second.second].map{word(Double($0))}}
  for r in responses { for d in damping { for x in [[1.0,-2.0,0.1,9.0],[-0.03,2.5,0.0,-100.0],[0.0,0.0,0.0,0.0]] {
   let a=Animation.spring(response:r,dampingFraction:d,blendDuration:0)
   var c=context.withState(AnimationState<Pair>())
   var rows=[[String:Any]]()
   for t in times {
    let p=a.animate(value:pack(x),time:t,context:&c)
    let v=a.velocity(value:pack(x),time:t,context:c)
    rows.append(["t":word(t),"position":p.map(words) as Any? ?? NSNull(),"velocity":v.map(words) as Any? ?? NSNull(),"complete":c.isLogicallyComplete])
    if p==nil {break}
   }
   emit(["kind":"pair","response":word(r),"damping":word(d),"delta":x.map(word),"rows":rows]);cases+=1
  }}}
  // Exercise shouldMerge with explicit old and new deltas. Capture the
  // same-time state before and after merge, plus subsequent samples.
  for r in [0.3,0.5,0.9] { for next in [0.12,0.5,1.1] { for blend in [0.0,0.15,0.4] { for t in [0.04,0.173,0.39] {
   let old=Animation.spring(response:r,dampingFraction:0.65,blendDuration:0)
   let new=Animation.spring(response:next,dampingFraction:1.0,blendDuration:blend)
   var c=context.withState(AnimationState<Double>())
   var before=[[String:Any]](),after=[[String:Any]]()
   for time in [0.0,t*0.5,t] {
    let p=old.animate(value:2.5,time:time,context:&c);let v=old.velocity(value:2.5,time:time,context:c)
    before.append(["t":word(time),"position":p.map(word) as Any? ?? NSNull(),"velocity":v.map(word) as Any? ?? NSNull(),"complete":c.isLogicallyComplete])
   }
   let merged=new.shouldMerge(previous:old,value:2.5,time:t,context:&c)
   for time in [t,t+0.001,t+0.017,t+0.04,t+0.15,t+0.4,t+0.9,t+1.4,t+2.6] {
    let p=new.animate(value:-1.25,time:time,context:&c);let v=new.velocity(value:-1.25,time:time,context:c)
    after.append(["t":word(time),"position":p.map(word) as Any? ?? NSNull(),"velocity":v.map(word) as Any? ?? NSNull(),"complete":c.isLogicallyComplete])
    if p==nil {break}
   }
   emit(["kind":"merge","oldResponse":word(r),"response":word(next),"blend":word(blend),"mergeTime":word(t),"oldDelta":word(2.5),"delta":word(-1.25),"merged":merged,"before":before,"after":after]);cases+=1
  }}}}
  emit(["kind":"done","cases":cases])
 }
}
@MainActor final class Model:ObservableObject {@Published var phase=false}
struct Probe:View{
 @ObservedObject var m:Model
 var body:some View{ Text("Glass").frame(width:m.phase ? 150:60,height:40).glassEffect(.regular).offset(x:m.phase ? 25:0).padding(30) }
}
@MainActor func main(){
 precondition(MTLCreateSystemDefaultDevice()?.name=="Apple M2")
 let app=NSApplication.shared;app.setActivationPolicy(.accessory)
 let w=NSWindow(contentRect:NSRect(x:0,y:0,width:340,height:180),styleMask:[.titled],backing:.buffered,defer:false)
 w.isReleasedWhenClosed=false;w.center()
 let m=Model();let h=NSHostingView(rootView:Probe(m:m));w.contentView=h;w.makeKeyAndOrderFront(nil)
 CATransaction.flush();RunLoop.current.run(until:Date().addingTimeInterval(0.5))
 withAnimation(Animation(Batch())){m.phase=true}
 CATransaction.flush();RunLoop.current.run(until:Date().addingTimeInterval(1))
 w.orderOut(nil)
}
MainActor.assumeIsolated{main()}

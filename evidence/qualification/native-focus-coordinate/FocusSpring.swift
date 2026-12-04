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
  typealias Pair=UnitPoint.AnimatableData
  func words(_ p:Pair)->[String]{[word(Double(p.first)),word(Double(p.second))]}
  var seed:UInt64=0x267519dc
  func random()->Double{seed=seed &* 6364136223846793005 &+ 1442695040888963407;return Double(seed>>11)/9007199254740992}
  let times=[0.0,0.0001,1.0/300,0.008,0.016,0.033,0.05,0.1,0.18,0.3,0.5,0.7,0.9,1.2,1.6,2.0,3.1,3.12,4.0]
  var cases=0
  for r in [0.005,0.03,0.12,0.3,0.5,0.9,1.5,2.0] {
   for d in [0.2,0.65,1.0,1.4] {
    for i in 0..<16 {
     let size=pow(2.0,Double(i-8))
     let a=UnitPoint(x:random()*2-1,y:random()*2-1)
     let b=UnitPoint(x:a.x+(random()*2-1)*size,y:a.y+(random()*2-1)*size)
     let delta=b.animatableData-a.animatableData
     let animation=Animation.spring(response:r,dampingFraction:d,blendDuration:0)
     var c=context.withState(AnimationState<Pair>())
     var rows=[[String:Any]]()
     for t in times {
      let p=animation.animate(value:delta,time:t,context:&c)
      let v=animation.velocity(value:delta,time:t,context:c)
      var result=a
      result.animatableData=a.animatableData+(p ?? delta)
      rows.append(["t":word(t),"position":p.map(words) as Any? ?? NSNull(),"velocity":v.map(words) as Any? ?? NSNull(),"point":[word(Double(result.x)),word(Double(result.y))],"complete":c.isLogicallyComplete])
      if p==nil {break}
     }
     emit(["kind":"focus","response":word(r),"damping":word(d),"a":[word(Double(a.x)),word(Double(a.y))],"b":[word(Double(b.x)),word(Double(b.y))],"delta":words(delta),"rows":rows]);cases+=1
    }
   }
  }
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

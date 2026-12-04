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
  var cases=0
  // Initial state has not necessarily been advanced to the merge timestamp.
  // Use previous animation on a fresh context, then a real native merge.
  for oldR in [0.12,0.5,0.9] { for newR in [0.12,0.5,1.1] { for blend in [0.0,0.15,0.4] { for t in [0.04,0.173,0.39] {
   let old=Animation.spring(response:oldR,dampingFraction:0.65,blendDuration:0)
   let new=Animation.spring(response:newR,dampingFraction:1,blendDuration:blend)
   var c=context.withState(AnimationState<Double>())
   var before=[[String:Any]](),after=[[String:Any]]()
   for time in [0.0,t*0.25] {
    let p=old.animate(value:2.5,time:time,context:&c);let v=old.velocity(value:2.5,time:time,context:c)
    before.append(["t":word(time),"position":p.map(word) as Any? ?? NSNull(),"velocity":v.map(word) as Any? ?? NSNull(),"complete":c.isLogicallyComplete])
   }
   let merged=new.shouldMerge(previous:old,value:2.5,time:t,context:&c)
   for time in [t,t+0.001,t+0.017,t+0.04,t+0.15,t+0.4,t+0.9,t+1.4,t+2.6] {
    let p=new.animate(value:-1.25,time:time,context:&c);let v=new.velocity(value:-1.25,time:time,context:c)
    after.append(["t":word(time),"position":p.map(word) as Any? ?? NSNull(),"velocity":v.map(word) as Any? ?? NSNull(),"complete":c.isLogicallyComplete])
    if p==nil {break}
   }
   emit(["kind":"merge-gap","oldResponse":word(oldR),"response":word(newR),"blend":word(blend),"mergeTime":word(t),"oldDelta":word(2.5),"delta":word(-1.25),"merged":merged,"before":before,"after":after]);cases+=1
  }}}}
  // A second retarget while the first response blend is still in progress.
  for r in [0.3,0.5,0.9] { for n in [0.12,0.5,1.1] { for z in [0.2,0.7] {
   let animations=[Animation.spring(response:r,dampingFraction:0.65,blendDuration:0),Animation.spring(response:n,dampingFraction:1,blendDuration:0.3),Animation.spring(response:z,dampingFraction:0.8,blendDuration:0.2)]
   let deltas=[2.5,-1.25,0.875],times=[[0.0,0.02,0.04],[0.04,0.05,0.08],[0.08,0.081,0.1,0.2,0.4,0.8,1.2,2.3]]
   var c=context.withState(AnimationState<Double>());var stages=[[String:Any]]()
   for i in 0..<3 {
    let a=animations[i];var stage:[String:Any]=["response":word([r,n,z][i]),"damping":word([0.65,1.0,0.8][i]),"blend":word([0.0,0.3,0.2][i]),"delta":word(deltas[i])]
    if i>0 {stage["merged"]=a.shouldMerge(previous:animations[i-1],value:deltas[i-1],time:times[i][0],context:&c)}
    var rows=[[String:Any]]()
    for t in times[i] {
     let p=a.animate(value:deltas[i],time:t,context:&c);let v=a.velocity(value:deltas[i],time:t,context:c)
     rows.append(["t":word(t),"position":p.map(word) as Any? ?? NSNull(),"velocity":v.map(word) as Any? ?? NSNull(),"complete":c.isLogicallyComplete])
     if p==nil {break}
    }
    stage["rows"]=rows;stages.append(stage)
   }
   emit(["kind":"multi-merge","stages":stages]);cases+=1
  }}}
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

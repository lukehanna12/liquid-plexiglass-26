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
  let names=["spring","linear","easeIn","easeOut","easeInOut","timingCurve","springDuration","interpolatingSpring"]
  let anims:[Animation]=[.spring(response:0.5,dampingFraction:0.8,blendDuration:0.1),.linear(duration:0.5),.easeIn(duration:0.5),.easeOut(duration:0.5),.easeInOut(duration:0.5),.timingCurve(0.1,0.7,0.8,0.2,duration:0.5),.spring(duration:0.5,bounce:0.2),.interpolatingSpring(mass:1,stiffness:150,damping:15,initialVelocity:0.2)]
  for i in names.indices {for j in names.indices {for t in [0.0,0.02,0.15,0.4,0.9] {for mode in [0,1,2]{
   let old=anims[i],new=anims[j];var c=context.withState(AnimationState<Double>())
   var before=[[String:Any]]()
   if mode>0 {for time in [0.0,mode==1 ? t:t*0.25]{
    let p=old.animate(value:2.5,time:time,context:&c);let v=old.velocity(value:2.5,time:time,context:c)
    before.append(["t":word(time),"position":p.map(word) as Any? ?? NSNull(),"velocity":v.map(word) as Any? ?? NSNull(),"complete":c.isLogicallyComplete])
   }}
   let merged=new.shouldMerge(previous:old,value:2.5,time:t,context:&c)
   var after=[[String:Any]]()
   if merged {for time in [t,t+0.001,t+0.017,t+0.04,t+0.15,t+0.4,t+0.9,t+1.4] {
    let p=new.animate(value:-1.25,time:time,context:&c);let v=new.velocity(value:-1.25,time:time,context:c)
    after.append(["t":word(time),"position":p.map(word) as Any? ?? NSNull(),"velocity":v.map(word) as Any? ?? NSNull(),"complete":c.isLogicallyComplete]);if p==nil{break}
   }}
   emit(["after":after,"kind":"merge-policy","old":names[i],"new":names[j],"time":word(t),"mode":mode,"merged":merged,"before":before,"complete":c.isLogicallyComplete]);cases+=1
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

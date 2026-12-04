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
  let names=["linear","easeIn","easeOut","easeInOut","timingCurve","interpolatingSpring"]
  let oldAnims:[Animation]=[.linear(duration:0.5),.easeIn(duration:0.5),.easeOut(duration:0.5),.easeInOut(duration:0.5),.timingCurve(0.1,0.7,0.8,0.2,duration:0.5),.interpolatingSpring(mass:1,stiffness:150,damping:15,initialVelocity:0.2)]
  typealias Pair=AnimatablePair<AnimatablePair<CGFloat,CGFloat>,AnimatablePair<CGFloat,CGFloat>>
  func pack(_ x:[Double])->Pair {Pair(AnimatablePair(CGFloat(x[0]),CGFloat(x[1])),AnimatablePair(CGFloat(x[2]),CGFloat(x[3])))}
  func words(_ p:Pair)->[String]{[p.first.first,p.first.second,p.second.first,p.second.second].map{word(Double($0))}}
  func batch<T:VectorArithmetic>(_ kind:String,_ x:T,_ y:T,_ target:Any,_ fmt:(T)->Any){
   for i in names.indices {for r in [0.12,0.5,0.9] {for t in [0.0,0.02,0.15,0.4,0.9] {for mode in [0,1,2]{
    let old=oldAnims[i],new=Animation.spring(response:r,dampingFraction:0.8,blendDuration:0.1)
    var c=context.withState(AnimationState<T>()),sampleContext=context.withState(AnimationState<T>())
    if mode>0 {for time in [0.0,mode==1 ? t:t*0.25] {
     _=old.animate(value:x,time:time,context:&c)
     _=old.animate(value:x,time:time,context:&sampleContext)
    }}
    let sampled=old.animate(value:x,time:t,context:&sampleContext)
    let pos=sampled ?? x
    let merged=new.shouldMerge(previous:old,value:x,time:t,context:&c)
    let complete=c.isLogicallyComplete
    var after=[[String:Any]]()
    for time in [t,t+0.001,t+0.017,t+0.04,t+0.15,t+0.4,t+0.9,t+1.4] {
     let p=new.animate(value:y,time:time,context:&c);let v=new.velocity(value:y,time:time,context:c)
     after.append(["t":word(time),"position":p.map(fmt) ?? NSNull(),"velocity":v.map(fmt) ?? NSNull(),"complete":c.isLogicallyComplete]);if p==nil{break}
    }
    emit(["kind":kind,"old":names[i],"response":word(r),"time":word(t),"mode":mode,"merged":merged,"sample":fmt(pos),"complete":complete,"target":target,"after":after]);cases+=1
   }}}}
  }
  batch("double",2.5,-1.25,word(-1.25),{word($0)})
  batch("float",Float(2.5),Float(-1.25),word(-1.25),{String(format:"%08x",$0.bitPattern)})
  batch("pair",pack([1.0,-2.0,0.1,9.0]),pack([-0.03,2.5,0.0,-100.0]),[-0.03,2.5,0.0,-100.0].map(word),{words($0)})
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

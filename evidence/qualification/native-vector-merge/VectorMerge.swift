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
  typealias Pair=AnimatablePair<AnimatablePair<CGFloat,CGFloat>,AnimatablePair<CGFloat,CGFloat>>
  func pack(_ x:[Double])->Pair {Pair(AnimatablePair(CGFloat(x[0]),CGFloat(x[1])),AnimatablePair(CGFloat(x[2]),CGFloat(x[3])))}
  func words(_ p:Pair)->[String]{[p.first.first,p.first.second,p.second.first,p.second.second].map{word(Double($0))}}
  func floatWord(_ x:Float)->String {String(format:"%08x",x.bitPattern)}
  func batch<T:VectorArithmetic>(_ kind:String,_ deltas:[T],_ encoded:[Any],_ fmt:(T)->Any){
   for oldR in [0.12,0.3,0.5,0.9] { for newR in [0.12,0.5,1.1] { for blend in [0.0,0.15,0.4] { for t in [0.04,0.173,0.39] { for gap in [false,true] {
    let responses=[oldR,newR,0.37],ds=[0.65,1.0,0.8],blends=[0.0,blend,0.2]
    let animations=(0..<3).map{Animation.spring(response:responses[$0],dampingFraction:ds[$0],blendDuration:blends[$0])}
    let times=[[0.0,t*0.25]+(gap ? []:[t]),[t,t+0.001,t+0.017,t+0.04],[t+0.063,t+0.064,t+0.08,t+0.15,t+0.4,t+0.9,t+1.4,t+2.6]]
    var c=context.withState(AnimationState<T>());var stages=[[String:Any]]()
    for i in 0..<3 {
     let a=animations[i];var stage:[String:Any]=["response":word(responses[i]),"damping":word(ds[i]),"blend":word(blends[i]),"delta":encoded[i]]
     if i>0 {stage["merged"]=a.shouldMerge(previous:animations[i-1],value:deltas[i-1],time:times[i][0],context:&c)}
     var rows=[[String:Any]]()
     for time in times[i] {
      let p=a.animate(value:deltas[i],time:time,context:&c);let v=a.velocity(value:deltas[i],time:time,context:c)
      rows.append(["t":word(time),"position":p.map(fmt) ?? NSNull(),"velocity":v.map(fmt) ?? NSNull(),"complete":c.isLogicallyComplete])
      if p==nil {break}
     }
     stage["rows"]=rows;stages.append(stage)
    }
    emit(["kind":kind,"stages":stages]);cases+=1
   }}}}}
  }
  let scalar=[2.5,-1.25,0.875]
  batch("float-merge",scalar.map(Float.init),scalar.map(word),{floatWord($0)})
  let pair=[[1.0,-2.0,0.1,9.0],[-0.03,2.5,0.0,-100.0],[0.875,0.0,1.5,-0.5]]
  batch("pair-merge",pair.map(pack),pair.map{$0.map(word)},{words($0)})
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

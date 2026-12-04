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
  var seed:UInt64=0x8329a7f1
  func rnd()->Double {seed=seed &* 6364136223846793005 &+ 1442695040888963407;return Double(seed>>11)/9007199254740992.0}
  var curves:[[Double]]=[]
  for _ in 0..<128 {curves.append([rnd(),4*rnd()-1.5,rnd(),4*rnd()-1.5])}
  curves += [[0,0,0,0],[1,1,1,1],[0,0,1,1],[0,1,1,0],[0,2,0,2],[1,-1,1,-1],[0.5,0,0.5,1]]
  let times:[Double]=[-0.01,0,0.00000001,0.0001,0.001,0.01,0.025,0.075,0.15,0.25,0.3333333333333,0.49,0.5,0.500000001,0.9,0.999999999,1,1.000000001,1.2]
  for c in curves{
   let u=UnitCurve.bezier(startControlPoint:UnitPoint(x:c[0],y:c[1]),endControlPoint:UnitPoint(x:c[2],y:c[3]))
   for t in times+Array(0...128).map({_ in rnd()}){
    emit(["kind":"curve","c":c.map(word),"t":word(t),"y":word(u.value(at:t)),"v":word(u.velocity(at:t))])
   }
   for duration in [0.0,0.001,0.5,1.0,2.0]{
    let a=Animation.timingCurve(c[0],c[1],c[2],c[3],duration:duration)
    var ct=context.withState(AnimationState<Double>())
    var cf=context.withState(AnimationState<Float>())
    for t in times.map({$0*(duration>0 ? duration:1)}){
     let p=a.animate(value:2.5,time:t,context:&ct);let v=a.velocity(value:2.5,time:t,context:ct)
     let f=a.animate(value:Float(2.5),time:t,context:&cf)
     emit(["kind":"animation","c":c.map(word),"duration":word(duration),"t":word(t),"p":p.map(word) as Any? ?? NSNull(),"v":v.map(word) as Any? ?? NSNull(),"f":f.map{String(format:"%08x",$0.bitPattern)} as Any? ?? NSNull(),"complete":ct.isLogicallyComplete])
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

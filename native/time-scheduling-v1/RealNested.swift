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
  var seed:UInt64=0x91af450b
  func rnd()->Double{seed=seed &* 6364136223846793005 &+ 1442695040888963407;return Double(seed>>11)/9007199254740992}
  typealias Pair=AnimatablePair<AnimatablePair<CGFloat,CGFloat>,AnimatablePair<CGFloat,CGFloat>>
  let pair=Pair(AnimatablePair(CGFloat(1.25),CGFloat(-2.5)),AnimatablePair(CGFloat(0.125),CGFloat(9.0)))
  func pw(_ p:Pair)->[String]{[p.first.first,p.first.second,p.second.first,p.second.second].map{word(Double($0))}}
  let types=[Animation.linear(duration:0.5),Animation.timingCurve(.circularEaseInOut,duration:0.5),Animation.spring(response:0.5,dampingFraction:0.8,blendDuration:0.1),Animation.interpolatingSpring(mass:1,stiffness:150,damping:15,initialVelocity:0.2)]
  for (i,base) in types.enumerated(){for caseID in 0..<32{
   var anim=base,wrappers=[[String:Any]]()
   // Actual stateful native children receive a single repeat with a
   // nondecreasing child clock. Multiple repeats on stateless children
   // deliberately exercise negative child elapsed and shared reset state.
   let depth=2+caseID%4
   for j in 0..<depth{
    let k=j==caseID%depth ? 3:Int(rnd()*Double(i<2 ? 4:3))
    if k==3{
     let count=caseID%4,forever=caseID%7==0,reverse=(j+caseID)%2==0
     anim=forever ? anim.repeatForever(autoreverses:reverse):anim.repeatCount(count,autoreverses:reverse)
     wrappers.append(["kind":k,"count":count,"forever":forever,"reverse":reverse])
    }else{
     let v=k==0 ? Double(Int(rnd()*7)-2)/32:k==1 ? [0.5,1.0,2.0][Int(rnd()*3)]:Double(Int(rnd()*16))/32
     if k==0{anim=anim.delay(v)}else if k==1{anim=anim.speed(v)}else{anim=anim.logicallyComplete(after:v)}
     wrappers.append(["kind":k,"value":word(v)])
    }
   }
   var c=context.withState(AnimationState<Double>()),f=context.withState(AnimationState<Float>()),p=context.withState(AnimationState<Pair>())
   var done=[false,false,false],t=0.0,rows=[[String:Any]]()
   for step in 0..<64{
    var row:[String:Any]=["t":word(t)]
    if !done[0]{let d=anim.animate(value:2.5,time:t,context:&c);done[0]=d==nil;row["p"]=d.map(word) as Any? ?? NSNull();row["logical"]=c.isLogicallyComplete}
    if !done[1]{let d=anim.animate(value:Float(2.5),time:t,context:&f);done[1]=d==nil;row["f"]=d.map{String(format:"%08x",$0.bitPattern)} as Any? ?? NSNull();row["floatLogical"]=f.isLogicallyComplete}
    if !done[2]{let d=anim.animate(value:pair,time:t,context:&p);done[2]=d==nil;row["pair"]=d.map(pw) as Any? ?? NSNull();row["pairLogical"]=p.isLogicallyComplete}
    rows.append(row)
    if done.allSatisfy({$0}){break}
    t += step%7==0 ? Double(8+Int(rnd()*24))/32 : Double(Int(rnd()*10))/64
   }
   emit(["base":i,"id":caseID,"wrappers":wrappers,"rows":rows])
  }}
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
 let app=NSApplication.shared;app.setActivationPolicy(.prohibited)
 let w=NSWindow(contentRect:NSRect(x:0,y:0,width:340,height:180),styleMask:[.titled],backing:.buffered,defer:false)
 w.isReleasedWhenClosed=false;w.center()
 let m=Model();w.contentView=NSHostingView(rootView:Probe(m:m));w.orderFront(nil)
 CATransaction.flush();RunLoop.current.run(until:Date().addingTimeInterval(0.5))
 withAnimation(Animation(Batch())){m.phase=true}
 CATransaction.flush();RunLoop.current.run(until:Date().addingTimeInterval(1));w.orderOut(nil)
}
MainActor.assumeIsolated{main()}

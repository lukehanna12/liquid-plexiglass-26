import AppKit
import SwiftUI
import QuartzCore
import Metal

func word(_ v:Double)->String { String(format:"%016llx",v.bitPattern) }
func emit(_ o:[String:Any]) {
 let d=try! JSONSerialization.data(withJSONObject:o,options:[.sortedKeys])
 print(String(decoding:d,as:UTF8.self));fflush(stdout)
}
// Owned custom public vector, NOT the private DesignLibrary vector. The
// finite arithmetic mirrors the previously qualified Pass 23 components.
// Two explicit sparse keys, two explicit HDR keys, fixed reduction order.
struct Mixed: VectorArithmetic {
 var scalar:Float
 var pair:[Double]
 var styles:[Double]
 var tints:[[Float]?]
 nonisolated(unsafe) static var record=false
 nonisolated(unsafe) static var ops=[[String:Any]]()
 static var zero:Self{.init(scalar:0,pair:[0,0],styles:[0,0],tints:[nil,nil])}
 func words()->[Any]{[word(Double(scalar)),pair.map(word),styles.map(word),tints.map{v in v.map{$0.map{word(Double($0))}} as Any? ?? NSNull()}]}
 static func combine(_ l:Self,_ r:Self,_ sub:Bool)->Self{
  let d:(Double,Double)->Double={sub ? $0-$1 : $0+$1}
  let f:(Float,Float)->Float={sub ? $0-$1 : $0+$1}
  var z=Self(scalar:f(l.scalar,r.scalar),pair:zip(l.pair,r.pair).map(d),styles:zip(l.styles,r.styles).map{let x=d($0,$1);return x==0 ? 0:x},tints:l.tints)
  for i in 0..<2 {
   guard let rhs=r.tints[i] else {continue}
   let lhs=l.tints[i] ?? [0,0,0,0,0]
   z.tints[i]=(0..<4).map{f(lhs[$0],rhs[$0])}+[lhs[4]>rhs[4] ? lhs[4]:rhs[4]]
  }
  if record{ops.append(["op":sub ? "sub":"add","a":l.words(),"b":r.words(),"out":z.words()])}
  return z
 }
 static func + (l:Self,r:Self)->Self{combine(l,r,false)}
 static func - (l:Self,r:Self)->Self{combine(l,r,true)}
 mutating func scale(by rhs:Double){
  let old=Self.record ? words():[]
  scalar *= Float(rhs)
  pair=pair.map{$0*rhs}
  styles=styles.map{let v=$0*rhs;return v==0 ? 0:v}
  tints=tints.map{$0.map{v in (0..<4).map{v[$0]*Float(rhs)}+[v[4]]}}
  if Self.record{Self.ops.append(["op":"scale","a":old,"factor":word(rhs),"out":words()])}
 }
 var magnitudeSquared:Double{
  var n=Double(scalar*scalar)
  for v in styles where v != 0 {n += v*v}
  n += pair[0]*pair[0]+pair[1]*pair[1]
  var extra=0.0
  for case let x? in tints {let a=(0..<4).map{Double(x[$0]*x[$0])};extra += ((a[2]+a[3])+a[1])+a[0]}
  n += extra
  if Self.record{Self.ops.append(["op":"norm","a":words(),"out":word(n)])}
  return n
 }
}
struct Batch:CustomAnimation {
 nonisolated(unsafe) static var ran=false
 func animate<V:VectorArithmetic>(value:V,time:TimeInterval,context:inout AnimationContext<V>)->V? {
  if !Self.ran {Self.ran=true;run(context:context)}
  return nil
 }
 func run<V:VectorArithmetic>(context:AnimationContext<V>){
  let held=CommandLine.arguments.contains("held")
  let names=["linear","easeInOut","timingCurve","interpolatingSpring","delayedLinear","speedLinear"]
  let old:[Animation]=[.linear(duration:0.5),.easeInOut(duration:0.5),.timingCurve(0.1,0.7,0.8,0.2,duration:0.5),.interpolatingSpring(mass:1,stiffness:150,damping:15,initialVelocity:0.2),.linear(duration:0.5).delay(0.05),.linear(duration:0.5).speed(2)]
  let x=Mixed(scalar:0.125,pair:[0.25,-0.5],styles:[1,-0.25],tints:[[0.125,0.25,-0.375,1,2],[-0.5,0.125,0.25,0.5,4]])
  let y=Mixed(scalar:-0.25,pair:[-0.3,0.75],styles:[-0.4,0.75],tints:[[0.25,-0.125,0.5,0.25,5],nil])
  let times=held ? [0.013,0.113,0.317,0.611,1.37]:[0,0.02,0.15,0.4,0.9]
  let responses=held ? [0.19,0.81]:[0.12,0.5]
  var cases=0
  for i in names.indices {for r in responses {for t in times {for mode in [0,1,2] {
   let new=Animation.spring(response:r,dampingFraction:0.8,blendDuration:0.1)
   var c=context.withState(AnimationState<Mixed>()),sampleContext=context.withState(AnimationState<Mixed>())
   if mode>0{for time in [0.0,mode==1 ? t:t*0.25]{_=old[i].animate(value:x,time:time,context:&c);_=old[i].animate(value:x,time:time,context:&sampleContext)}}
   let sampled=old[i].animate(value:x,time:t,context:&sampleContext)
   let pos=sampled ?? x
   let merged=new.shouldMerge(previous:old[i],value:x,time:t,context:&c)
   let complete=c.isLogicallyComplete
   var rows=[[String:Any]]()
   for time in [t,t+0.001,t+0.017,t+0.04,t+0.15,t+0.4,t+0.9,t+1.4,t+2.6] {
    let p=new.animate(value:y,time:time,context:&c),v=new.velocity(value:y,time:time,context:c)
    rows.append(["t":word(time),"position":p.map{$0.words()} as Any? ?? NSNull(),"velocity":v.map{$0.words()} as Any? ?? NSNull(),"complete":c.isLogicallyComplete]);if p==nil{break}
   }
   emit(["family":names[i],"response":word(r),"time":word(t),"mode":mode,"merged":merged,"sample":pos.words(),"oldNil":sampled==nil,"oldComplete":sampleContext.isLogicallyComplete,"complete":complete,"oldTarget":x.words(),"target":y.words(),"rows":rows]);cases+=1
  }}}}
  emit(["kind":"done","cases":cases])
 }
}
@MainActor final class Model:ObservableObject {@Published var phase=false}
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
 CATransaction.flush();RunLoop.current.run(until:Date().addingTimeInterval(1))
 w.orderOut(nil)
}
MainActor.assumeIsolated{main()}

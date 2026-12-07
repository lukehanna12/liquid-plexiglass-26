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
 func animate<V:VectorArithmetic>(value:V,time:TimeInterval,context:inout AnimationContext<V>)->V?{
  if !Self.ran {Self.ran=true;run(context:context)}
  return nil
 }
 func run<V:VectorArithmetic>(context:AnimationContext<V>){
  let held=CommandLine.arguments.contains("held")
  let rs=held ? [0.19,0.43,0.81]:[0.12,0.3,0.9]
  let ds=held ? [0.42,0.93,1.25]:[0.35,0.8,1.1]
  var cases=0
  for (ri,r) in rs.enumerated(){for (di,d) in ds.enumerated(){for mode in 0..<5 {
   let f=Float(ri+1)*0.125
   let targets=[
    Mixed(scalar:f,pair:[0.25+Double(di),-0.5],styles:[1,-0.25],tints:[[0.125,0.25,-0.375,1,2],[-0.5,0.125,0.25,0.5,4]]),
    Mixed(scalar:-f,pair:[-0.3,0.75],styles:[-0.4,0.75],tints:[[0.25,-0.125,0.5,0.25,5],nil]),
    Mixed(scalar:f/2,pair:[0.125,-0.25],styles:[0,-0.125],tints:[nil,[0.25,0.5,-0.125,0.75,3]])]
   let r2=rs[(ri+1)%3],r3=rs[(ri+2)%3]
   let responses=[r,r2,r3],damping=[d,ds[(di+1)%3],ds[(di+2)%3]],blends=[0.0,0.23,0.41]
   let animations=(0..<3).map{Animation.spring(response:responses[$0],dampingFraction:damping[$0],blendDuration:blends[$0])}
   let t=mode==0 ? 0.0 : mode==1 ? 0.003 : mode==2 ? 0.067 : mode==3 ? 0.21 : 1.35
   let t2=t+(mode==0 ? 0 : mode==4 ? 1.17 : 0.011)
   let before=Array(Set([0.0,t*0.3]+(mode==3 ? [t]:[]))).sorted()
   let times=[before,[t,t+0.0001,min(t+0.006,t2)].filter{$0<=t2},[t2,t2+0.0001,t2+0.007,t2+0.04,t2+0.18,t2+0.4,t2+0.8,t2+1.15,t2+2.4,t2+3.9,t2+5.5]]
   var c=context.withState(AnimationState<Mixed>());var stages=[[String:Any]]()
   for i in 0..<3{
    let a=animations[i],x=targets[i]
    var stage:[String:Any]=["response":word(responses[i]),"damping":word(damping[i]),"blend":word(blends[i]),"target":x.words()]
    if i>0 {
     Mixed.ops=[];Mixed.record=(ri==0 && di==0 && mode<=2)
     stage["merged"]=a.shouldMerge(previous:animations[i-1],value:targets[i-1],time:times[i][0],context:&c)
     Mixed.record=false;stage["mergeOps"]=Mixed.ops
    }
    var rows=[[String:Any]]()
    for time in times[i] {
     Mixed.ops=[];Mixed.record=(ri==0 && di==0 && mode<=2)
     let p=a.animate(value:x,time:time,context:&c)
     let v=a.velocity(value:x,time:time,context:c)
     Mixed.record=false
     rows.append(["t":word(time),"position":p.map{$0.words()} as Any? ?? NSNull(),"velocity":v.map{$0.words()} as Any? ?? NSNull(),"complete":c.isLogicallyComplete,"ops":Mixed.ops])
     if p==nil{break}
    }
    stage["rows"]=rows;stages.append(stage)
   }
   emit(["kind":"mixed","mode":mode,"stages":stages]);cases+=1
  }}}
  // Whole-vector termination discriminator: same velocity and acceleration
  // scale, separately small vs jointly too large. Fresh zero and
  // near-zero displacements include nonzero metadata and cancellation.
  for s in [0.0,0.000001,0.001,0.01,0.1,1.0] {
   for mask in [1,2,4,8,15] {
    let x=Mixed(scalar:mask&1 != 0 ? Float(s):0,pair:mask&2 != 0 ? [s,-s]:[0,0],styles:mask&4 != 0 ? [s,-s]:[0,0],tints:mask&8 != 0 ? [[Float(s),-Float(s),0,0,3],nil]:[nil,nil])
    let a=Animation.spring(response:0.5,dampingFraction:1,blendDuration:0)
    var c=context.withState(AnimationState<Mixed>()),rows=[[String:Any]]()
    for t in [0.0,0.0001,1.0/300,0.009,0.023,0.1,0.2,0.5,0.8,1.0,1.4,2.6]{
     Mixed.ops=[];Mixed.record=true
     let p=a.animate(value:x,time:t,context:&c),v=a.velocity(value:x,time:t,context:c)
     Mixed.record=false
     rows.append(["t":word(t),"position":p.map{$0.words()} as Any? ?? NSNull(),"velocity":v.map{$0.words()} as Any? ?? NSNull(),"complete":c.isLogicallyComplete,"ops":Mixed.ops])
     if p==nil{break}
    }
    emit(["kind":"boundary","mask":mask,"stages":[["response":word(0.5),"damping":word(1),"blend":word(0),"target":x.words(),"rows":rows]]]);cases+=1
   }
  }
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

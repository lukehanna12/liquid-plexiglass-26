let seeds:[[UInt64]] = [
 [0x3fd8000000000000,0x4000000000000000,0x3ffbb67ae8584ca9,0x4002000000000000],
 [0x3fd8000000000000,0x4052400000000000,0x4020be257ebc0d98,0xc016000000000000],
 [0x3fd8000000000000,0x4052400000000000,0x4020be257ebc0d98,0x4017000000000000],
 [0x3fd8000000000000,0x4074100000000000,0x4035f16f8af283ac,0xbfc5c28f5c28f5c3],
 [0x3ffc000000000000,0x4000000000000000,0x4007f254dab9cc3b,0x4002000000000000],
 [0x3ffc000000000000,0x4052400000000000,0x40169af589b35963,0xc016000000000000],
 [0x3ffc000000000000,0x4074100000000000,0x4042f604ec7dfcc3,0x4017000000000000],
 [0x400c000000000000,0x4074100000000000,0x400016c59b312849,0x4017000000000000],
 [0x3fd8000000000000,0x4074100000000000,0x40318df2d58ecfbe,0xbfc5c28f5c28f5c3],
 [0x3fd8000000000000,0x4074100000000000,0x40318df2d58ecfbe,0x0000000000000000]
]
import AppKit
import SwiftUI
import Metal
import QuartzCore
import Darwin
func word(_ x:Double)->String{String(format:"%016llx",x.bitPattern)}
func emit(_ o:[String:Any]){print(String(decoding:try! JSONSerialization.data(withJSONObject:o,options:[.sortedKeys]),as:UTF8.self));fflush(stdout)}
struct Batch:CustomAnimation{
 nonisolated(unsafe) static var ran=false
 func animate<V:VectorArithmetic>(value:V,time:TimeInterval,context:inout AnimationContext<V>)->V?{
  if Self.ran{return nil};Self.ran=true
  var contexts=[(String,[Double])]()
  for (i,words) in seeds.enumerated(){
   let p=words.map(Double.init(bitPattern:))
   contexts.append(("seed-\(i)",p))
   for j in 0..<4{
    for up in [false,true]{
     var q=p;q[j]=up ? p[j].nextUp:p[j].nextDown
     if q[0]>0 && q[1]>0 && q[2]>=0 {contexts.append(("neighbor-\(i)-\(j)-\(up ? 1:0)",q))}
    }
   }
  }
  for m in [0.625,1.125,2.375]{for k in [13.0,89.0,257.0]{for z in [0.1875,0.4375,0.875]{for iv in [-3.125,0.875,4.25]{
   contexts.append(("held",[m,k,z*2*sqrt(m*k),iv]))
  }}}}
  for (label,p) in contexts{
   let m=p[0],k=p[1],d=p[2],iv=p[3]
   let a=Animation.interpolatingSpring(mass:m,stiffness:k,damping:d,initialVelocity:iv)
   func sample(_ t:Double,_ target:Double)->[String:Any]{
    var c=context.withState(AnimationState<Double>())
    let x=a.animate(value:target,time:t,context:&c);let v=a.velocity(value:target,time:t,context:c)
    return ["t":word(t),"p":x.map(word) as Any? ?? NSNull(),"v":v.map(word) as Any? ?? NSNull(),"logical":c.isLogicallyComplete]
   }
   func boundary(_ target:Double)->Double{
    if sample(1e6,target)["p"] is String{return .infinity}
    var lo=0.0,hi=1e6
    for _ in 0..<100{let mid=lo+(hi-lo)/2;if mid==lo || mid==hi{break};if sample(mid,target)["p"] is NSNull{hi=mid}else{lo=mid}}
    return hi
   }
   let w=sqrt(k/m),z=min(d/(2*sqrt(m*k)),1),aa=z*w,b=w*sqrt(1-z*z),q=(aa-iv)/b
   let logArgument=(1+abs(q))/0.001
   let candidate=log(logArgument)/aa
   let t:Double=0.013
   let nativeEnd=boundary(1)
   var times=[0.0,t.nextDown,t,t.nextUp,0.03125,0.127,0.375,2*Double.pi/sqrt(k)]
   if nativeEnd.isFinite {
    var low=nativeEnd,high=nativeEnd
    for i in 1...64{low=low.nextDown;high=high.nextUp;if i<=8 || [16,24,32,48,64].contains(i){times.append(low);times.append(high)}}
    times.append(nativeEnd)
   }
   let results=[1.0,-0.625,3.125].map{target in ["target":word(target),"end":word(boundary(target)),"samples":times.map{sample($0,target)}] as [String:Any]}
   let e=exp(-aa*t),sinV=sin(b*t),cosV=cos(b*t)
   emit(["label":label,"parameters":p.map(word),"w":word(w),"z":word(z),"a":word(aa),"b":word(b),"q":word(q),"logArgument":word(logArgument),"log":word(log(logArgument)),"candidate":word(candidate),"exp":word(e),"sin":word(sinV),"cos":word(cosV),"results":results])
  }
  return nil
 }
}
@MainActor final class Model:ObservableObject{@Published var phase=false}
struct Probe:View{@ObservedObject var m:Model;var body:some View{Text("Glass").frame(width:m.phase ? 150:60,height:40).glassEffect(.regular).padding(30)}}
@MainActor func main(){
 precondition(MTLCreateSystemDefaultDevice()?.name=="Apple M2")
 let app=NSApplication.shared;app.setActivationPolicy(.accessory)
 let w=NSWindow(contentRect:NSRect(x:0,y:0,width:340,height:180),styleMask:[.titled],backing:.buffered,defer:false)
 w.isReleasedWhenClosed=false
 let m=Model();w.contentView=NSHostingView(rootView:Probe(m:m));w.orderBack(nil)
 CATransaction.flush();RunLoop.current.run(until:Date().addingTimeInterval(0.2))
 withAnimation(Animation(Batch())){m.phase=true}
 CATransaction.flush();RunLoop.current.run(until:Date().addingTimeInterval(0.6));w.orderOut(nil)
}
MainActor.assumeIsolated{main()}

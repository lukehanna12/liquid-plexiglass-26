// Public owned native clock witness. A custom animation records the elapsed
// time SwiftUI actually supplies, rather than substituting callback wall time.
// Public display-link stamps are separately observed, not inferred as source.
import AppKit
import SwiftUI
import QuartzCore
import Metal
func word(_ v:Double)->String{String(format:"%016llx",v.bitPattern)}
enum Log{
 nonisolated(unsafe) static var rows=[[String:Any]]()
 nonisolated(unsafe) static var scene = -1
 nonisolated(unsafe) static var seq=0
 nonisolated(unsafe) static var context=0
 static func add(_ kind:String,_ data:[String:Any]=[:]){
  precondition(Thread.isMainThread)
  var r=data;r["kind"]=kind;r["seq"]=seq;r["wall"]=word(CACurrentMediaTime());r["scene"]=scene
  rows.append(r);seq+=1
 }
 static func flush(){
  for r in rows{let d=try! JSONSerialization.data(withJSONObject:r,options:[.sortedKeys]);print(String(decoding:d,as:UTF8.self))}
  rows=[];fflush(stdout)
 }
}
enum Identity:AnimationStateKey{static let defaultValue=0}
enum Count:AnimationStateKey{static let defaultValue=0}
struct Witness:CustomAnimation{
 let id:Int
 let accept:Bool
 let duration:Double
 func animate<V:VectorArithmetic>(value:V,time:TimeInterval,context:inout AnimationContext<V>)->V?{
  if context.state[Identity.self]==0{Log.context+=1;context.state[Identity.self]=Log.context}
  let identity=context.state[Identity.self],count=context.state[Count.self]
  let old=context.isLogicallyComplete
  context.state[Count.self]+=1
  if time>=duration/2{context.isLogicallyComplete=true}
  var out=value;out.scale(by:max(0,min(1,time/duration)))
  let nilled=time>duration
  Log.add("animate",["event":id,"context":identity,"count":count,"t":word(time),"logicalIn":old,"logicalOut":context.isLogicallyComplete,"scalar":value is Double,"target":word(value as? Double ?? 0),"result":nilled ? NSNull() : word(out as? Double ?? 0) as Any])
  return nilled ? nil:out
 }
 func velocity<V:VectorArithmetic>(value:V,time:TimeInterval,context:AnimationContext<V>)->V?{
  Log.add("velocity",["event":id,"context":context.state[Identity.self],"count":context.state[Count.self],"t":word(time),"logical":context.isLogicallyComplete])
  var v=value;v.scale(by:1/duration);return v
 }
 func shouldMerge<V:VectorArithmetic>(previous:Animation,value:V,time:TimeInterval,context:inout AnimationContext<V>)->Bool{
  Log.add("merge",["event":id,"context":context.state[Identity.self],"count":context.state[Count.self],"t":word(time),"logical":context.isLogicallyComplete,"accept":accept,"target":word(value as? Double ?? 0)])
  return accept
 }
}
@MainActor final class Model:ObservableObject{@Published var x:Double=0}
struct Probe:View{
 @ObservedObject var m:Model
 let glass:Bool
 var body:some View{
  let base=Color.blue.frame(width:60,height:28)
  Group{if glass{base.glassEffect(.regular)}else{base}}.offset(x:m.x)
 }
}
@MainActor final class DisplayWitness:NSObject{
 @objc func tick(_ l:CADisplayLink){
  Log.add("display",["timestamp":word(l.timestamp),"targetTimestamp":word(l.targetTimestamp),"duration":word(l.duration)])
 }
}
@MainActor func main(){
 precondition(MTLCreateSystemDefaultDevice()?.name=="Apple M2")
 let app=NSApplication.shared;app.setActivationPolicy(.prohibited)
 let win=NSWindow(contentRect:NSRect(x:15,y:15,width:260,height:100),styleMask:[.borderless],backing:.buffered,defer:false)
 win.isReleasedWhenClosed=false
 let witness=DisplayWitness()
 var event=0
 for i in 0..<16{
  Log.scene=i;let m=Model(),glass=i%2==0,mode=i%8
  let host=NSHostingView(rootView:Probe(m:m,glass:glass));win.contentView=host;win.orderFront(nil)
  let link=host.displayLink(target:witness,selector:#selector(DisplayWitness.tick(_:)));link.add(to:.current,forMode:.common)
  Log.add("configuration",["mode":mode,"glass":glass,"active":app.isActive,"key":win.isKeyWindow])
  CATransaction.flush();RunLoop.current.run(until:Date().addingTimeInterval(0.12));host.layoutSubtreeIfNeeded()
  for k in 0..<3{
   event+=1;let id=event,accept=k==1 && mode==0
   let duration=0.1875
   var a=Animation(Witness(id:id,accept:accept,duration:duration))
   switch mode{
    case 1:a=a.delay(0.0625).speed(2).logicallyComplete(after:0.09375)
    case 2:a=a.speed(0.5).delay(0.03125)
    case 3:a=a.repeatCount(2,autoreverses:true).delay(0.03125)
    case 4:a=a.delay(-0.03125).repeatCount(2,autoreverses:false).logicallyComplete(after:0.125)
    case 5:a=a.speed(0)
    case 6:a=a.speed(-1)
    case 7:a=a.repeatCount(2,autoreverses:true).repeatCount(2,autoreverses:false)
    default:break
   }
   var t=Transaction(animation:a)
   t.addAnimationCompletion(criteria:.logicallyComplete){Log.add("completion",["event":id,"criteria":"logical"])}
   t.addAnimationCompletion(criteria:.removed){Log.add("completion",["event":id,"criteria":"removed"])}
   let x=Double([32,-8,55][k])
   Log.add("eventBegin",["event":id,"target":word(x),"accept":accept,"mode":mode])
   withTransaction(t){m.x=x}
   Log.add("eventEnd",["event":id]);CATransaction.flush()
   // Deliberately irregular cadence and one main-thread stall, followed by
   // an explicit retarget. No synthetic elapsed time is fed to the view.
   if k==0{RunLoop.current.run(until:Date().addingTimeInterval(0.048+Double(i%3)*0.013))}
   if k==1{Log.add("stallBegin");Thread.sleep(forTimeInterval:0.095);Log.add("stallEnd");RunLoop.current.run(until:Date().addingTimeInterval(0.065))}
   if k==2{RunLoop.current.run(until:Date().addingTimeInterval(mode==5||mode==6 ? 0.15:0.38))}
   host.layoutSubtreeIfNeeded()
   Log.add("drain",["event":id])
  }
  // Explicit nonanimated cancellation, not an inference about terminal nil.
  withTransaction(Transaction(animation:nil)){m.x=0}
  CATransaction.flush();RunLoop.current.run(until:Date().addingTimeInterval(0.12))
  link.invalidate();win.orderOut(nil);Log.add("sceneEnd",["active":app.isActive,"key":win.isKeyWindow]);Log.flush()
 }
}
MainActor.assumeIsolated{main()}

// Public owned-view transaction and clock witness. Never samples another
// process, screen pixels or private SwiftUI state. Callback latency is
// recorded independently of native elapsed and display-link timestamps.
import AppKit
import SwiftUI
import QuartzCore
import Metal
func word(_ v:Double)->String{String(format:"%016llx",v.bitPattern)}
enum EventKey:TransactionKey{static let defaultValue=0}
extension Transaction{
 var eventID:Int{get{self[EventKey.self]}set{self[EventKey.self]=newValue}}
}
enum Log{
 nonisolated(unsafe) static var rows=[[String:Any]]()
 nonisolated(unsafe) static var scene = -1
 nonisolated(unsafe) static var seq=0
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
enum CountKey:AnimationStateKey{static let defaultValue=0}
struct Witness:CustomAnimation{
 let id:Int
 let duration:Double
 let accept:Bool
 func animate<V:VectorArithmetic>(value:V,time:TimeInterval,context:inout AnimationContext<V>)->V?{
  let count=context.state[CountKey.self],old=context.isLogicallyComplete
  context.state[CountKey.self]=count+1
  if time>=duration/2{context.isLogicallyComplete=true}
  var out=value;out.scale(by:max(0,min(1,time/duration)))
  let nilled=time>duration
  Log.add("animate",["animation":id,"t":word(time),"count":count,"logicalIn":old,"logicalOut":context.isLogicallyComplete,"target":word(value as? Double ?? 0),"scalar":value is Double,"result":nilled ? NSNull() : word(out as? Double ?? 0) as Any])
  return nilled ? nil:out
 }
 func velocity<V:VectorArithmetic>(value:V,time:TimeInterval,context:AnimationContext<V>)->V?{
  Log.add("velocity",["animation":id,"t":word(time),"logical":context.isLogicallyComplete,"count":context.state[CountKey.self]])
  var v=value;v.scale(by:1/duration);return v
 }
 func shouldMerge<V:VectorArithmetic>(previous:Animation,value:V,time:TimeInterval,context:inout AnimationContext<V>)->Bool{
  Log.add("merge",["animation":id,"t":word(time),"logical":context.isLogicallyComplete,"count":context.state[CountKey.self],"accept":accept,"target":word(value as? Double ?? 0)])
  return accept
 }
}
func anim(_ id:Int,_ accept:Bool=false)->Animation{Animation(Witness(id:id,duration:0.1875,accept:accept))}
func animationName(_ a:Animation?)->Int{
 guard let a else{return 0}
 for i in [1,2,3,11,12,13,21,22,23] {if a==anim(i)||a==anim(i,true){return i}}
 return -1
}
@MainActor final class Model:ObservableObject{
 struct Input:Equatable{var outer=0;var inner=0;var payload=0;var value:Double=0}
 @Published var input=Input()
}
struct Scalar:View,Animatable{
 var animatableData:Double{
  get{value}
  set{value=newValue;Log.add("scalar",["value":word(newValue)])}
 }
 var value:Double
 var body:some View{
  Color.blue.opacity(0.2+min(1,max(0,value/100))*0.5).frame(width:60+max(0,min(90,value)),height:24)
 }
}
struct Probe:View{
 @ObservedObject var model:Model
 let policy:Int
 let nilOuter:Bool
 let nilInner:Bool
 let glass:Bool
 var body:some View{
  let x=model.input
  let core=Scalar(value:x.value)
  Group{if glass{core.glassEffect(.regular)}else{core}}
   .transaction{t in record("leaf",t,x)}
   .animation(nilInner ? nil:anim(12),value:x.inner)
   .transaction{t in record("between",t,x)}
   .transaction{t in
    record("overrideIn",t,x)
    if policy==1{t.animation=anim(13)}
    if policy==2{t.animation=nil}
    if policy==3{t.disablesAnimations=true}
    if policy==4{t.disablesAnimations=false}
    record("overrideOut",t,x)
   }
   .animation(nilOuter ? nil:anim(11),value:x.outer)
   .transaction{t in record("root",t,x)}
 }
 func record(_ stage:String,_ t:Transaction,_ x:Model.Input){
  Log.add("traversal",["stage":stage,"event":t.eventID,"animation":animationName(t.animation),"disabled":t.disablesAnimations,"payload":x.payload,"outer":x.outer,"inner":x.inner,"value":word(x.value)])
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
 var serial=0
 // Each owned scene uses a newly mounted view and independent model.
 for i in 0..<20{
  Log.scene=i
  let m=Model(),policy=i%5,nilOuter=i%4==0,nilInner=i%3==0,glass=i%2==0
  let host=NSHostingView(rootView:Probe(model:m,policy:policy,nilOuter:nilOuter,nilInner:nilInner,glass:glass))
  win.contentView=host;win.orderFront(nil)
  let link=host.displayLink(target:witness,selector:#selector(DisplayWitness.tick(_:)))
  link.add(to:.current,forMode:.common)
  Log.add("configuration",["policy":policy,"nilOuter":nilOuter,"nilInner":nilInner,"glass":glass,"active":app.isActive,"key":win.isKeyWindow])
  CATransaction.flush();RunLoop.current.run(until:Date().addingTimeInterval(0.12));host.layoutSubtreeIfNeeded()
  for k in 0..<6{
   // k=1,2 writes in the same actor turn; k=4 a dropped/long frame.
   serial+=1;let event=serial,mask=(i+k)%4
   let id=k%3+1,explicit=(i+k)%3 != 0,disabled=(i+k)%5==0
   var x=m.input;x.payload+=1;x.value=Double((i*17+k*19)%80+10)
   if mask&1 != 0{x.outer+=1};if mask&2 != 0{x.inner+=1}
   var t=Transaction(animation:explicit ? anim(id,k==3):nil);t.disablesAnimations=disabled;t.eventID=event
   t.addAnimationCompletion(criteria:.logicallyComplete){Log.add("completion",["event":event,"criteria":"logical"])}
   t.addAnimationCompletion(criteria:.removed){Log.add("completion",["event":event,"criteria":"removed"])}
   Log.add("eventBegin",["event":event,"animation":explicit ? id:0,"disabled":disabled,"mask":mask,"payload":x.payload,"outer":x.outer,"inner":x.inner,"value":word(x.value)])
   withTransaction(t){m.input=x}
   Log.add("eventEnd",["event":event])
   if k==1{continue}
   CATransaction.flush()
   if k==4{Log.add("stallBegin");Thread.sleep(forTimeInterval:0.11);Log.add("stallEnd")}
   RunLoop.current.run(until:Date().addingTimeInterval(k==5 ? 0.28:0.035+Double((i+k)%3)*0.012))
   host.layoutSubtreeIfNeeded()
   Log.add("drain",["event":event])
  }
  RunLoop.current.run(until:Date().addingTimeInterval(0.22))
  link.invalidate();win.orderOut(nil)
  Log.add("sceneEnd",["active":app.isActive,"key":win.isKeyWindow]);Log.flush()
 }
}
MainActor.assumeIsolated{main()}

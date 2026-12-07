// Public transaction marker and owned-view visit tracing. Distinct native
// animations identify assignment/clear; markers distinguish default replay.
import AppKit
import SwiftUI
import QuartzCore
import Metal
func word(_ v:Double)->String{String(format:"%016llx",v.bitPattern)}
enum EventKey:TransactionKey{static let defaultValue=0}
extension Transaction{
 var eventID:Int{get{self[EventKey.self]}set{self[EventKey.self]=newValue}}
}
@MainActor enum Trace{
 static var rows=[[String:Any]](),scene = -1,seq=0
 static func add(_ kind:String,_ data:[String:Any]=[:]){
  var r=data;r["kind"]=kind;r["scene"]=scene;r["seq"]=seq;r["wall"]=word(CACurrentMediaTime());rows.append(r);seq+=1
 }
 static func flush(){for r in rows{let d=try! JSONSerialization.data(withJSONObject:r,options:[.sortedKeys]);print(String(decoding:d,as:UTF8.self))};rows=[];fflush(stdout)}
}
func anim(_ id:Int)->Animation{.linear(duration:Double(id+2)/64)}
func name(_ a:Animation?)->Int{
 guard let a else{return 0}
 for i in [1,2,3,11,12,13]{if a==anim(i){return i}}
 return -1
}
@MainActor final class Model:ObservableObject{
 struct Input:Equatable{var payload=0;var outer=0;var inner=0}
 @Published var input=Input()
}
struct Probe:View{
 @ObservedObject var m:Model
 let policy:Int,nilOuter:Bool,nilInner:Bool,glass:Bool
 var body:some View{
  let x=m.input
  let text=Text("\(x.payload)").frame(width:60+Double(x.payload%5)*4,height:30)
  Group{if glass{text.glassEffect(.regular)}else{text}}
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
 func record(_ s:String,_ t:Transaction,_ x:Model.Input){
  Trace.add("traversal",["stage":s,"event":t.eventID,"animation":name(t.animation),"disabled":t.disablesAnimations,"payload":x.payload,"outer":x.outer,"inner":x.inner])
 }
}
@MainActor func main(){
 precondition(MTLCreateSystemDefaultDevice()?.name=="Apple M2")
 let app=NSApplication.shared;app.setActivationPolicy(.prohibited)
 let win=NSWindow(contentRect:NSRect(x:15,y:15,width:260,height:100),styleMask:[.borderless],backing:.buffered,defer:false);win.isReleasedWhenClosed=false
 var eid=0
 for i in 0..<48{
  Trace.scene=i;let m=Model(),policy=i%5,nilOuter=i%3==0,nilInner=i%4==0,glass=i%2==0,completion=false
  let marked=i>=32
  let registration=i%8
  let host=NSHostingView(rootView:Probe(m:m,policy:policy,nilOuter:nilOuter,nilInner:nilInner,glass:glass));win.contentView=host;win.orderFront(nil)
  Trace.add("configuration",["policy":policy,"nilOuter":nilOuter,"nilInner":nilInner,"glass":glass,"completion":completion,"registration":registration,"marked":marked,"active":app.isActive,"key":win.isKeyWindow])
  CATransaction.flush();RunLoop.current.run(until:Date().addingTimeInterval(0.09));host.layoutSubtreeIfNeeded()
  func scope(_ a:Int,_ disabled:Bool,_ reg:Int,_ f:(Int)->Void){
   eid+=1;let id=eid;var t=Transaction(animation:a==0 ? nil:anim(a));if marked{t.eventID=id};t.disablesAnimations=disabled
   if reg&1 != 0{t.addAnimationCompletion(criteria:.logicallyComplete){Trace.add("completion",["event":id,"criteria":"logical"])}}
   if reg&2 != 0{t.addAnimationCompletion(criteria:.removed){Trace.add("completion",["event":id,"criteria":"removed"])}}
   Trace.add("eventBegin",["event":id,"animation":a,"disabled":disabled,"registration":reg])
   withTransaction(t){f(id)}
   Trace.add("eventEnd",["event":id])
  }
  func mutate(_ id:Int,_ mask:Int){
   var x=m.input;x.payload+=1;if mask&1 != 0{x.outer+=1};if mask&2 != 0{x.inner+=1}
   Trace.add("mutation",["event":id,"payload":x.payload,"outer":x.outer,"inner":x.inner])
   m.input=x
  }
  func drain(_ name:String){
   Trace.add("drainBegin",["name":name]);CATransaction.flush();RunLoop.current.run(until:Date().addingTimeInterval(0.025+Double(i%4)/100));host.layoutSubtreeIfNeeded();Trace.add("drain",["name":name])
  }
  scope(1,false,0){id in mutate(id,1);mutate(id,2)}
  drain("initial")
  scope(1,false,registration&3){id in mutate(id,1)}
  scope(1,false,(registration>>1)&3){id in mutate(id,2)}
  scope(1,false,0){id in mutate(id,0)}
  drain("registration-mix")
  scope(1,false,0){id in mutate(id,1)}
  scope(1,i%2==0,0){id in mutate(id,2)}
  scope(i%3==0 ? 1:2,false,0){id in mutate(id,0)}
  drain("flag-animation-mix")
  scope(3,false,registration&3){outer in
   mutate(outer,1)
   scope(3,false,(registration>>1)&3){inner in mutate(inner,2);mutate(inner,0)}
   mutate(outer,3)
  }
  drain("nested")
  drain("empty")
  RunLoop.current.run(until:Date().addingTimeInterval(0.22))
  win.orderOut(nil);Trace.add("sceneEnd",["active":app.isActive,"key":win.isKeyWindow]);Trace.flush()
 }
}
MainActor.assumeIsolated{main()}

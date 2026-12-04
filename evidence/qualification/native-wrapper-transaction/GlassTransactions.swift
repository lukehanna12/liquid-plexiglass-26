import AppKit
import SwiftUI
import QuartzCore
import Metal
func emit(_ d:[String:Any]){
 let data=try! JSONSerialization.data(withJSONObject:d,options:[.sortedKeys]);print(String(decoding:data,as:UTF8.self));fflush(stdout)
}
let rootAnim=Animation.linear(duration:0.123)
let outerAnim=Animation.easeIn(duration:0.456)
let innerAnim=Animation.easeOut(duration:0.789)
let forcedAnim=Animation.easeInOut(duration:0.987)
func name(_ a:Animation?)->String {
 guard let a else{return "nil"}
 if a==rootAnim{return "root"}
 if a==outerAnim{return "outer"}
 if a==innerAnim{return "inner"}
 if a==forcedAnim{return "forced"}
 return "other"
}
@MainActor final class Model:ObservableObject {
 struct Input:Equatable{var outer=0;var inner=0;var payload=0}
 @Published var input=Input()
}
@MainActor enum Trace {
 static var current=0
 static var records=[[String:Any]]()
 static func record(_ stage:String,_ t:Transaction){
  records.append(["stage":stage,"animation":name(t.animation),"disabled":t.disablesAnimations])
 }
}
struct Probe:View {
 @ObservedObject var m:Model
 let policy:Int
 let nilOuter:Bool
 let nilInner:Bool
 var body:some View {
  let input=m.input
  Text("\(input.payload) / \(input.inner) / \(input.outer)").frame(width:140,height:50)
   .glassEffect(.regular)
   .transaction{t in Trace.record("leaf",t)}
   .animation(nilInner ? nil:innerAnim,value:input.inner)
   .transaction{t in Trace.record("between",t)}
   .transaction{t in
    Trace.record("overrideIn",t)
    if policy==1{t.animation=forcedAnim}
    if policy==2{t.animation=nil}
    if policy==3{t.disablesAnimations=true}
    if policy==4{t.disablesAnimations=false}
    Trace.record("overrideOut",t)
   }
   .animation(nilOuter ? nil:outerAnim,value:input.outer)
   .transaction{t in Trace.record("root",t)}
 }
}
@MainActor func main(){
 precondition(MTLCreateSystemDefaultDevice()?.name=="Apple M2")
 let app=NSApplication.shared;app.setActivationPolicy(.accessory)
 let w=NSWindow(contentRect:NSRect(x:0,y:0,width:250,height:120),styleMask:[.titled],backing:.buffered,defer:false)
 w.isReleasedWhenClosed=false;w.center()
 for policy in 0...4{for nilOuter in [false,true]{for nilInner in [false,true]{
  let m=Model();let view=NSHostingView(rootView:Probe(m:m,policy:policy,nilOuter:nilOuter,nilInner:nilInner))
  w.contentView=view;w.makeKeyAndOrderFront(nil)
  CATransaction.flush();RunLoop.current.run(until:Date().addingTimeInterval(0.12));view.layoutSubtreeIfNeeded()
  for explicit in [false,true]{for disabled in [false,true]{for mask in 0...3{
   Trace.records=[]
   var tr=Transaction(animation:explicit ? rootAnim:nil);tr.disablesAnimations=disabled
   var input=m.input
   input.payload+=1
   if mask&1 != 0{input.outer+=1}
   if mask&2 != 0{input.inner+=1}
   withTransaction(tr){m.input=input}
   CATransaction.flush();RunLoop.current.run(until:Date().addingTimeInterval(0.025));view.layoutSubtreeIfNeeded()
   emit(["nilOuter":nilOuter,"nilInner":nilInner,"policy":policy,"explicit":explicit,"disabled":disabled,"mask":mask,"records":Trace.records])
  }}}
 }
 }}
 w.orderOut(nil)
}
MainActor.assumeIsolated{main()}

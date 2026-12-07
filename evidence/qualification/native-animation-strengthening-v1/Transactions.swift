import AppKit
import SwiftUI
import QuartzCore
import Metal
func word(_ x:Double)->String{String(format:"%016llx",x.bitPattern)}
func emit(_ o:[String:Any]){print(String(decoding:try! JSONSerialization.data(withJSONObject:o,options:[.sortedKeys]),as:UTF8.self));fflush(stdout)}
func field(_ x:Any,_ label:String)->Any?{Mirror(reflecting:x).children.first{$0.label==label}?.value}
func descriptor(_ a:Animation?)->[String:Any]{
 guard let a else{return ["kind":"nil"]}
 func describe(_ obj:Any,_ depth:Int=0)->[String:Any]{
  let name=String(reflecting:type(of:obj))
  func d(_ key:String)->String?{(field(obj,key) as? Double).map(word)}
  if depth>16{return ["kind":"unsupported"]}
  if name=="SwiftUI.DefaultAnimation"{return ["kind":"default","wrappers":[]]}
  if name=="SwiftUI.FluidSpringAnimation",let r=d("response"),let f=d("dampingFraction"),let b=d("blendDuration"){return ["kind":"spring","parameters":[r,f,b],"wrappers":[]]}
  if name=="SwiftUI.SpringAnimation",let m=d("mass"),let k=d("stiffness"),let c=d("damping"),let v=field(obj,"initialVelocity"),let iv=field(v,"valuePerSecond") as? Double{return ["kind":"interpolating","parameters":[m,k,c,word(iv)],"wrappers":[]]}
  if name=="SwiftUI.BezierAnimation",let dur=d("duration"),let curve=field(obj,"curve"){
   let ks=["ax","bx","cx","ay","by","cy"]
   let vs=ks.compactMap{(field(curve,$0) as? Double).map(word)}
   if vs.count==6{return ["kind":"cubic","duration":dur,"coefficients":vs,"wrappers":[]]}
  }
  if name=="SwiftUI.UnitCurveAnimation",let dur=d("duration"),let curve=field(obj,"curve"),let f=field(curve,"function"){
   let k=String(describing:f)
   if ["circularEaseIn","circularEaseOut","circularEaseInOut"].contains(k){return ["kind":"circular","duration":dur,"curve":k,"wrappers":[]]}
  }
  if name.hasPrefix("SwiftUI.InternalCustomAnimationModifiedContent"),let mod=field(obj,"_base"),let base=field(mod,"base"),let wrapper=field(mod,"modifier"){
   var result=describe(base,depth+1);guard var ws=result["wrappers"] as? [[String:Any]] else{return ["kind":"unsupported"]}
   let n=String(reflecting:type(of:wrapper));var w:[String:Any]
   if n=="SwiftUI.DelayAnimation",let x=field(wrapper,"delay") as? Double{w=["kind":"delay","value":word(x)]}
   else if n=="SwiftUI.SpeedAnimation",let x=field(wrapper,"speed") as? Double{w=["kind":"speed","value":word(x)]}
   else if n.hasSuffix(".LogicalCompletionModifier"),let x=field(wrapper,"duration") as? Double{w=["kind":"logical","value":word(x)]}
   else if n=="SwiftUI.RepeatAnimation",let x=field(wrapper,"repeatCount"),let ar=field(wrapper,"autoreverses") as? Bool{let count=x as! Int?;w=["kind":"repeat","count":count as Any? ?? NSNull(),"autoreverses":ar]}
   else{return ["kind":"unsupported"]}
   ws.append(w);result["wrappers"]=ws;return result
  }
  return ["kind":"unsupported"]
 }
 return describe(a.base)
}
struct Captured:Sendable,Hashable {let label:String;let stage:String;let a:Animation?;let disabled:Bool}
@MainActor enum Trace{
 static var label=""
 static var records=[Captured]()
 static func add(_ stage:String,_ tx:Transaction){if !label.isEmpty{records.append(Captured(label:label,stage:stage,a:tx.animation,disabled:tx.disablesAnimations))}}
}
@MainActor final class Model:ObservableObject{
 @Published var phase=0
 @Published var selected=0
 @Published var on=false
 @Published var slider=0.25
 @Published var clicks=0
}
struct Probe:View{
 @ObservedObject var m:Model
 let implicit:Animation?
 let explicit:Animation?
 let explicitEnabled:Bool
 var body:some View{
  VStack(spacing:8){
   Text("\(m.phase)").frame(width:m.phase%2==0 ? 90:140,height:36).glassEffect(m.phase%2==0 ? .regular:.clear)
    .transaction{Trace.add("glass-leaf",$0)}
    .transaction{if explicitEnabled{$0.animation=explicit};Trace.add("glass-explicit",$0)}
    .animation(implicit,value:m.phase)
    .transaction{Trace.add("glass-root",$0)}
   Toggle("Toggle",isOn:Binding(get:{m.on},set:{v,tx in Trace.add("switch-binding",tx);withTransaction(tx){m.on=v;m.phase+=1}})).toggleStyle(.switch).frame(width:200)
    .transaction{Trace.add("switch",$0)}
   Slider(value:Binding(get:{m.slider},set:{v,tx in Trace.add("slider-binding",tx);withTransaction(tx){m.slider=v;m.phase+=1}})).frame(width:200)
    .transaction{Trace.add("slider",$0)}
   Picker("Picker",selection:Binding(get:{m.selected},set:{v,tx in Trace.add("picker-binding",tx);withTransaction(tx){m.selected=v;m.phase+=1}})){Text("A").tag(0);Text("B").tag(1);Text("C").tag(2)}.pickerStyle(.segmented).frame(width:200)
    .transaction{Trace.add("picker",$0)}
   Button("Button"){m.clicks+=1;m.phase+=1}.buttonStyle(.glass).frame(width:200)
    .transaction{Trace.add("button",$0)}
  }.padding(20)
 }
}
struct Batch:CustomAnimation{
 nonisolated(unsafe) static var ran=false
 let captures:[Captured]
 let held:Bool
 func animate<V:VectorArithmetic>(value:V,time:TimeInterval,context:inout AnimationContext<V>)->V?{
  if Self.ran{return nil};Self.ran=true
  let ts:[Double]=held ? [0,0.03125,0.09375,0.1875,0.3125,0.5,0.625,0.875,1.25,2,4,8] : [0,0.0625,0.125,0.25,0.375,0.5,0.75,1,1.5,2.5,5,10]
  for cap in captures {
   let desc=descriptor(cap.a);var rows=[[String:Any]]()
   if let a=cap.a,desc["kind"] as? String != "unsupported"{
    for target in [held ? -0.375:0.625,held ? 1.625:-2.5]{
     var c=context.withState(AnimationState<Double>())
     var ss=[[String:Any]]()
     for t in ts{let p=a.animate(value:target,time:t,context:&c);let v=a.velocity(value:target,time:t,context:c);ss.append(["t":word(t),"p":p.map(word) as Any? ?? NSNull(),"v":v.map(word) as Any? ?? NSNull(),"logical":c.isLogicallyComplete]);if p==nil{break}}
     rows.append(["target":word(target),"samples":ss])
    }
   }
   emit(["kind":"capture","label":cap.label,"stage":cap.stage,"disabled":cap.disabled,"descriptor":desc,"rows":rows])
  }
  return nil
 }
}
@MainActor func main(){
 precondition(MTLCreateSystemDefaultDevice()?.name=="Apple M2")
 let held=CommandLine.arguments.contains("--held")
 let app=NSApplication.shared;app.setActivationPolicy(.accessory)
 let w=NSWindow(contentRect:NSRect(x:0,y:0,width:340,height:280),styleMask:[.titled],backing:.buffered,defer:false)
 w.isReleasedWhenClosed=false
 let m=Model()
 let spring=Animation.spring(response:held ? 0.375:0.625,dampingFraction:held ? 0.75:0.875,blendDuration:0.125)
 let cubic=Animation.timingCurve(held ? 0.25:0.125,held ? -0.25:0.25,held ? 0.75:0.875,held ? 1.25:0.75,duration:0.625)
 let circular=Animation.timingCurve(held ? .circularEaseOut:.circularEaseInOut,duration:0.5)
 let analytic=Animation.interpolatingSpring(mass:held ? 0.75:1,stiffness:held ? 100:64,damping:held ? 20:16,initialVelocity:held ? 1.25:0).delay(0.125).speed(2).logicallyComplete(after:0.25)
 let families:[(String,Animation?)]=[("nil",nil),("default",.default),("fluid",spring),("cubic",cubic),("circular",circular),("analytic",analytic)]
 func settle(_ n:Double=0.09){CATransaction.flush();RunLoop.current.run(until:Date().addingTimeInterval(n))}
 func mount(_ imp:Animation?,_ exp:Animation?,_ flag:Bool){
  w.contentView=NSHostingView(rootView:Probe(m:m,implicit:imp,explicit:exp,explicitEnabled:flag));w.orderBack(nil);settle(0.15)
 }
 var all=[Captured]()
 for (i,implicit) in families.enumerated(){
  for flag in [false,true]{
   let exp=families[(i+2)%families.count]
   mount(implicit.1,exp.1,flag)
   for (j,root) in families.enumerated(){
    for disabled in [false,true]{
     let label="m-\(i)-\(flag ? 1:0)-\(j)-\(disabled ? 1:0)"
     Trace.records=[];Trace.label=label
     var tr=Transaction(animation:root.1);tr.disablesAnimations=disabled
     if j==1 && !disabled{withAnimation{m.phase+=1}}else{withTransaction(tr){m.phase+=1}}
     settle();Trace.label=""
     // Only first root/leaf for each actual mounted visit, not inferred replay.
     for stage in ["glass-root","glass-explicit","glass-leaf"]{if let c=Trace.records.first(where:{$0.stage==stage}){all.append(c)}}
    }
   }
  }
 }
 // Programmatic owned NSControl action path, not global pointer injection.
 mount(nil,nil,false)
 func views(_ v:NSView)->[NSView]{[v]+v.subviews.flatMap(views)}
 let owned=views(w.contentView!)
 for (index,control) in owned.enumerated(){
  guard let c=control as? NSControl else{continue}
  let stage="control-\(index)-\(String(describing:type(of:c)))"
  let before=[Double(m.phase),m.slider,Double(m.selected),m.on ? 1:0,Double(m.clicks)]
  Trace.records=[];Trace.label=stage
  var sent=false
  if let s=c as? NSSlider{s.doubleValue=held ? 0.625:0.75;sent=s.sendAction(s.action,to:s.target)}
  else if let s=c as? NSSwitch{s.state=s.state == .on ? .off:.on;sent=s.sendAction(s.action,to:s.target)}
  else if let s=c as? NSSegmentedControl{s.selectedSegment=held ? 2:1;sent=s.sendAction(s.action,to:s.target)}
  else if let b=c as? NSButton{b.performClick(nil);sent=true}
  settle(0.15);Trace.label=""
  let after=[Double(m.phase),m.slider,Double(m.selected),m.on ? 1:0,Double(m.clicks)]
  emit(["kind":"control","label":stage,"sent":sent,"before":before.map(word),"after":after.map(word),"stages":Trace.records.map{$0.stage}])
  for stage in Set(Trace.records.map{$0.stage}).sorted(){if let cap=Trace.records.first(where:{$0.stage==stage}){all.append(cap)}}
 }
 // Feed actual selected objects to the independent public Animation evaluator.
 let a=Animation(Batch(captures:all,held:held))
 w.contentView=NSHostingView(rootView:Text("\(m.phase)").frame(width:m.phase%2==0 ? 100:160,height:40).animation(a,value:m.phase))
 // Use separate observed view so the custom callback is invoked by the update.
 struct Driver:View{@ObservedObject var m:Model;let a:Animation;var body:some View{Text("\(m.phase)").frame(width:m.phase%2==0 ? 100:160,height:40).animation(a,value:m.phase)}}
 w.contentView=NSHostingView(rootView:Driver(m:m,a:a));settle(0.2)
 withAnimation(a){m.phase+=1};settle(1);w.orderOut(nil)
}
MainActor.assumeIsolated{main()}

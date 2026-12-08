import AppKit
import SwiftUI
import QuartzCore
import Metal
import Foundation

@MainActor final class Model: ObservableObject {
 @Published var selection=0
 @Published var on=false
 @Published var value=0.25
 @Published var clicks=0
}
struct Probe: View {
 @ObservedObject var m:Model
 let kind:String
 let dark:Bool
 let disabled:Bool
 @ViewBuilder var control:some View {
  if kind=="glass-segment" {
   Picker("",selection:$m.selection){Text(CommandLine.arguments.contains("--held") ? "Wider label":"One").tag(0);Text("Two").tag(1);Text(CommandLine.arguments.contains("--held") ? "Another":"Three").tag(2)}.pickerStyle(.segmented).labelsHidden().glassEffect(.regular.interactive())
  } else if kind=="toggle" {
   Toggle("",isOn:$m.on).toggleStyle(.switch).labelsHidden()
  } else if kind=="glass-toggle" {
   Toggle("",isOn:$m.on).toggleStyle(.switch).labelsHidden().glassEffect(.regular.interactive())
  } else if kind=="tabs" {
   Picker("",selection:$m.selection){Text(CommandLine.arguments.contains("--held") ? "Wider label":"One").tag(0);Text("Two").tag(1);Text(CommandLine.arguments.contains("--held") ? "Another":"Three").tag(2)}.pickerStyle(.segmented).labelsHidden()
  } else if kind=="segment" {
   Picker("",selection:$m.selection){Text(CommandLine.arguments.contains("--held") ? "Wider label":"One").tag(0);Text("Two").tag(1);Text(CommandLine.arguments.contains("--held") ? "Another":"Three").tag(2)}.pickerStyle(.segmented).labelsHidden().frame(width:240)
  } else if kind=="slider" {
   Slider(value:$m.value,in:0...1).labelsHidden().frame(width:240)
  } else if kind=="menu" {
   Menu("Choose"){Button("One"){m.selection=0;m.clicks+=1};Button("Two"){m.selection=1;m.clicks+=1};Button("Three"){m.selection=2;m.clicks+=1}}.menuStyle(.button).frame(width:120)
  } else if kind=="clear" {
   Button("Control"){m.clicks+=1}.buttonStyle(.glass(.clear)).frame(width:240)
  } else if kind=="prominent" {
   Button("Control"){m.clicks+=1}.buttonStyle(.glassProminent).frame(width:240)
  } else {
   Button("Control"){m.clicks+=1}.buttonStyle(.glass).frame(width:240)
  }
 }
 var body:some View {ZStack{Color.gray;control.disabled(disabled)}.frame(width:340,height:180).environment(\.colorScheme,dark ? .dark:.light)}
}
func encode(_ o:Any?)->Any {
 if let v=o as? NSNumber{return v.doubleValue.isFinite ? v : String(describing:v)}
 if let v=o,CFGetTypeID(v as CFTypeRef)==CGColor.typeID {let c=v as! CGColor;return ["components":c.components ?? [],"space":c.colorSpace?.name.map{String($0)} ?? "unknown"] as [String:Any]}
 if let v=o as? NSValue {
  let t=String(cString:v.objCType)
  if t=="{CAColorMatrix=ffffffffffffffffffff}"{var a=[UInt8](repeating:0,count:80);a.withUnsafeMutableBytes{v.getValue($0.baseAddress!,size:80)};return a.map{String(format:"%02x",$0)}.joined()}
  if t=="{CGSize=dd}"{return [v.sizeValue.width,v.sizeValue.height]}
  if t=="{CGPoint=dd}"{return [v.pointValue.x,v.pointValue.y]}
  if t=="{CGRect={CGPoint=dd}{CGSize=dd}}"{let r=v.rectValue;return [r.minX,r.minY,r.width,r.height]}
  return t
 }
 if let v=o as? String{return v}
 if let v=o as? [Any]{return v.map{encode($0)}}
 return o == nil ? NSNull() : String(describing:type(of:o!)) as Any
}
func rect(_ r:CGRect)->[Double]{[r.minX,r.minY,r.width,r.height]}
func transform(_ t:CATransform3D)->[Double]{[t.m11,t.m12,t.m13,t.m14,t.m21,t.m22,t.m23,t.m24,t.m31,t.m32,t.m33,t.m34,t.m41,t.m42,t.m43,t.m44]}
func state(_ l:CALayer)->[String:Any]{["bounds":rect(l.bounds),"position":[l.position.x,l.position.y],"opacity":l.opacity,"radius":l.cornerRadius,"transform":transform(l.transform),"hidden":l.isHidden,"background":encode(l.backgroundColor)]}
func animation(_ a:CAAnimation)->[String:Any] {
 var v:[String:Any]=["class":NSStringFromClass(type(of:a)),"duration":a.duration,"speed":a.speed,"beginTime":a.beginTime,"timeOffset":a.timeOffset,"removed":a.isRemovedOnCompletion,"fillMode":a.fillMode.rawValue]
 if let f=a.timingFunction{var p=[Float](repeating:0,count:2);var points=[[Float]]();for i in 0..<4{f.getControlPoint(at:i,values:&p);points.append(p)};v["timing"]=points}
 if let b=a as? CABasicAnimation{v["keyPath"]=b.keyPath ?? "";v["from"]=encode(b.fromValue);v["to"]=encode(b.toValue);v["by"]=encode(b.byValue)}
 if let s=a as? CASpringAnimation{v["mass"]=s.mass;v["stiffness"]=s.stiffness;v["damping"]=s.damping;v["initialVelocity"]=s.initialVelocity;v["settlingDuration"]=s.settlingDuration}
 if let k=a as? CAKeyframeAnimation{v["values"]=encode(k.values);v["keyTimes"]=encode(k.keyTimes);v["keyPath"]=k.keyPath ?? ""}
 if let g=a as? CAAnimationGroup{v["children"]=(g.animations ?? []).map(animation)}
 return v
}
func graph(_ root:CALayer)->[[String:Any]]{
 var out=[[String:Any]]()
 func visit(_ l:CALayer,_ path:String){
  let filters=(l.filters ?? []).compactMap{f -> [String:Any]? in guard let o=f as? NSObject else{return nil};var inputs:[String:Any]=[:];for k in (o.value(forKey:"inputKeys") as? [String] ?? []).sorted(){inputs[k]=encode(o.value(forKey:k))};return ["type":encode(o.value(forKey:"type")),"inputs":inputs]}
  out.append(["path":path,"class":NSStringFromClass(type(of:l)),"model":state(l),"presentation":l.presentation().map(state) as Any? ?? NSNull(),"filters":filters,"animations":(l.animationKeys() ?? []).compactMap{key -> [String:Any]? in guard let a=l.animation(forKey:key) else{return nil};return ["key":key,"animation":animation(a)]}])
  for (i,c) in (l.sublayers ?? []).enumerated(){visit(c,path+"/"+String(i))}
 }
 visit(root,"0");return out
}
func emit(_ v:[String:Any]){let d=try! JSONSerialization.data(withJSONObject:v,options:[.sortedKeys]);let h=FileHandle(forWritingAtPath:CommandLine.arguments.last!)!;h.seekToEndOfFile();h.write(d);h.write(Data([10]));try! h.close()}
@MainActor final class ToolbarModel: ObservableObject {
 @Published var selection=0
 var started=false
 static let shared=ToolbarModel()
}
struct ToolbarContent: View {
 @ObservedObject var m:ToolbarModel
 var body:some View {
  Color.gray.frame(width:560,height:280)
   .toolbar {
    ToolbarItem(placement:.principal) {
     Picker("Mode",selection:$m.selection){Text(CommandLine.arguments.contains("--held") ? "Wider label":"One").tag(0);Text("Two").tag(1);Text(CommandLine.arguments.contains("--held") ? "Another":"Three").tag(2)}
      .pickerStyle(.segmented).labelsHidden()
    }
   }
   .onAppear{emit(["stage":"appeared"])}
 }
}
@MainActor final class ToolbarDelegate:NSObject,NSApplicationDelegate {
 func applicationDidFinishLaunching(_ notification:Notification){
  emit(["stage":"launch","windows":NSApplication.shared.windows.count])
  DispatchQueue.main.asyncAfter(deadline:.now()+3){
   let m=ToolbarModel.shared
   if !m.started{m.started=true;runToolbar(m)}
  }
 }
}
@main struct ToolbarProbe: App {
 @NSApplicationDelegateAdaptor(ToolbarDelegate.self) var delegate
 @StateObject var m=ToolbarModel.shared
 var body:some Scene{WindowGroup("Glass Segment Probe",id:"main"){ToolbarContent(m:m).environment(\.colorScheme,CommandLine.arguments.contains("--dark") ? .dark:.light).environment(\.layoutDirection,CommandLine.arguments.contains("--held") ? .rightToLeft:.leftToRight)}.defaultSize(width:560,height:280).windowToolbarStyle(.unified).defaultLaunchBehavior(.presented)}
}
@MainActor func runToolbar(_ m:ToolbarModel){
 let app=NSApplication.shared,previous=NSWorkspace.shared.frontmostApplication
 defer{if let p=previous,p.processIdentifier != ProcessInfo.processInfo.processIdentifier{_=p.activate(options:[])}}
 app.activate(ignoringOtherApps:true)
 guard let w=app.windows.first(where:{$0.isVisible && $0.contentView != nil}) else {emit(["stage":"no-window","windows":app.windows.count]);app.terminate(nil);return}
 w.makeKeyAndOrderFront(nil)
 func settle(_ t:Double){CATransaction.flush();RunLoop.current.run(until:Date().addingTimeInterval(t))}
 settle(0.2)
 guard app.isActive,w.isKeyWindow,w.isMainWindow,w.isVisible,w.occlusionState.contains(.visible),w.backingScaleFactor==2 else{emit(["stage":"rejected"]);app.terminate(nil);return}
 let root=w.contentView!.superview!
 func views(_ v:NSView)->[NSView]{[v]+v.subviews.flatMap(views)}
 let vs=views(root)
 let segments=vs.compactMap{$0 as? NSSegmentedControl}
 emit(["stage":"view-tree","views":vs.map{["class":NSStringFromClass(type(of:$0)),"rect":rect($0.convert($0.bounds,to:nil))]},"key":w.isKeyWindow,"main":w.isMainWindow,"frontmost":NSWorkspace.shared.frontmostApplication?.processIdentifier==ProcessInfo.processInfo.processIdentifier,"visible":w.isVisible,"occlusionVisible":w.occlusionState.contains(.visible),"scale":w.backingScaleFactor,"appActive":app.isActive])
 guard let seg=segments.first else{app.terminate(nil);return}
 seg.wantsLayer=true
 let box=seg.convert(seg.bounds,to:nil),cx=box.minX+box.width/6,mid=box.midX,end=box.maxX-box.width/6,cy=box.midY
 func cap(_ stage:String,_ start:Double){emit(["stage":stage,"elapsed":ProcessInfo.processInfo.systemUptime-start,"selection":m.selection,"nativeSelection":seg.selectedSegment,"key":w.isKeyWindow,"main":w.isMainWindow,"frontmost":NSWorkspace.shared.frontmostApplication?.processIdentifier==ProcessInfo.processInfo.processIdentifier,"visible":w.isVisible,"occlusionVisible":w.occlusionState.contains(.visible),"scale":w.backingScaleFactor,"focused":w.firstResponder === seg,"appActive":app.isActive,"box":rect(box),"graph":graph(seg.layer!),"windowGraph":root.layer.map(graph) ?? []])}
 func post(_ type:NSEvent.EventType,_ x:Double,_ y:Double){
  let e=NSEvent.mouseEvent(with:type,location:NSPoint(x:x,y:y),modifierFlags:[],timestamp:ProcessInfo.processInfo.systemUptime,windowNumber:w.windowNumber,context:nil,eventNumber:1,clickCount:1,pressure:type == .leftMouseUp ? 0:1)!
  app.postEvent(e,atStart:false)
 }
 func gesture(_ label:String,_ x:Double,_ moves:[(Double,Double,Double)],_ release:(Double,Double,Double)){
  let start=ProcessInfo.processInfo.systemUptime
  func timer(_ delay:Double,_ f:@escaping @MainActor ()->Void){let t=Timer(timeInterval:delay,repeats:false){_ in MainActor.assumeIsolated{f()}};RunLoop.current.add(t,forMode:.common);RunLoop.current.add(t,forMode:.eventTracking)}
  for (i,t) in [0.004,0.012,0.022,0.035,0.06,0.10,0.14,0.19,0.24,0.29,0.34,0.39,0.44,0.49,0.54,0.59,0.64,0.70,0.76,0.82,0.9].enumerated(){timer(t){cap(label+"-sample-"+String(i),start)}}
  for (t,x,y) in moves{timer(t){post(.leftMouseDragged,x,y);cap(label+"-post-move",start)}}
  timer(release.0){post(.leftMouseUp,release.1,release.2);cap(label+"-post-up",start)}
  let e=NSEvent.mouseEvent(with:.leftMouseDown,location:NSPoint(x:x,y:cy),modifierFlags:[],timestamp:ProcessInfo.processInfo.systemUptime,windowNumber:w.windowNumber,context:nil,eventNumber:1,clickCount:1,pressure:1)!
  w.sendEvent(e)
  settle(1.0)
 }
 cap("baseline",ProcessInfo.processInfo.systemUptime)
 gesture("selected",cx,[(0.15,mid,cy),(0.30,end,cy)],(0.5,end,cy))
 gesture("unselected",mid,[],(0.32,mid,cy))
 gesture("out",cx,[(0.15,box.minX-40,cy-40)],(0.40,box.minX-40,cy-40))
 let t=ProcessInfo.processInfo.systemUptime;m.selection=0;cap("programmatic",t);for d in [0.01,0.02,0.03,0.06,0.12,0.24]{settle(d);cap("programmatic",t)}
 emit(["stage":"done","appActive":app.isActive,"key":w.isKeyWindow,"main":w.isMainWindow]);w.orderOut(nil);if let p=previous,p.processIdentifier != ProcessInfo.processInfo.processIdentifier{_=p.activate(options:[])};app.terminate(nil)
}

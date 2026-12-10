import AppKit
import SwiftUI
import QuartzCore
import Metal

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
 let size:ControlSize
 let rtl:Bool
 @ViewBuilder var picker:some View {
  Picker("",selection:$m.selection){Text("Wide title").tag(0);Text("B").tag(1);Text("Different label").tag(2);Text("Four").tag(3)}.pickerStyle(.segmented).labelsHidden()
 }
 @ViewBuilder var control:some View {
  if kind=="glass-segmented" {picker.glassEffect(.regular)}
  else {picker}
 }
 var body:some View {ZStack{Color.gray;control.disabled(disabled).controlSize(size)}.frame(width:300,height:180).environment(\.colorScheme,dark ? .dark:.light).environment(\.layoutDirection,rtl ? .rightToLeft:.leftToRight)}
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
@MainActor var ids=NSMapTable<CALayer,NSNumber>(keyOptions:[.weakMemory,.objectPointerPersonality],valueOptions:.strongMemory)
@MainActor var nextID=0
@MainActor func layerID(_ l:CALayer)->Int {
 if let v=ids.object(forKey:l){return v.intValue}
 nextID+=1;ids.setObject(NSNumber(value:nextID),forKey:l);return nextID
}
@MainActor func graph(_ root:CALayer)->[[String:Any]]{
 var out=[[String:Any]]()
 func visit(_ l:CALayer,_ path:String){
  let filters=(l.filters ?? []).compactMap{f -> [String:Any]? in guard let o=f as? NSObject else{return nil};var inputs:[String:Any]=[:];for k in (o.value(forKey:"inputKeys") as? [String] ?? []).sorted(){inputs[k]=encode(o.value(forKey:k))};return ["type":encode(o.value(forKey:"type")),"inputs":inputs]}
  out.append(["id":layerID(l),"path":path,"class":NSStringFromClass(type(of:l)),"model":state(l),"presentation":l.presentation().map(state) as Any? ?? NSNull(),"filters":filters,"animations":(l.animationKeys() ?? []).compactMap{key -> [String:Any]? in guard let a=l.animation(forKey:key) else{return nil};return ["key":key,"animation":animation(a)]}])
  for (i,c) in (l.sublayers ?? []).enumerated(){visit(c,path+"/"+String(i))}
 }
 visit(root,"0");return out
}
func emit(_ v:[String:Any]){let d=try! JSONSerialization.data(withJSONObject:v,options:[.sortedKeys]);let h=FileHandle(forWritingAtPath:CommandLine.arguments.last!)!;h.seekToEndOfFile();h.write(d);h.write(Data([10]));try! h.close()}
@MainActor func run(){
 let args=CommandLine.arguments,kind=args[1],dark=args[2]=="dark",sizeIndex=Int(args[3])!,rtl=args[4]=="rtl",disabled=args[5]=="disabled"
 let sizes:[ControlSize]=[.mini,.small,.regular,.large]
 let app=NSApplication.shared,previous=NSWorkspace.shared.frontmostApplication
 app.setActivationPolicy(.regular)
 let screen=NSScreen.main!,f=screen.visibleFrame
 precondition(screen.backingScaleFactor==2 && MTLCreateSystemDefaultDevice()?.name=="Apple M2")
 let w=NSWindow(contentRect:NSRect(x:f.midX-150,y:f.midY-90,width:300,height:180),styleMask:[.titled,.closable],backing:.buffered,defer:false)
 w.isReleasedWhenClosed=false;w.appearance=NSAppearance(named:dark ? .darkAqua:.aqua)
 defer{w.orderOut(nil);w.close();if let previous,previous.processIdentifier != ProcessInfo.processInfo.processIdentifier{_=previous.activate(options:[])}}
 let m=Model(),host=NSHostingView(rootView:Probe(m:m,kind:kind,dark:dark,disabled:disabled,size:sizes[sizeIndex],rtl:rtl));w.contentView=host;host.wantsLayer=true
 w.makeKeyAndOrderFront(nil);app.activate();w.makeKeyAndOrderFront(nil)
 func settle(_ t:Double){CATransaction.flush();RunLoop.current.run(until:Date().addingTimeInterval(t))}
 settle(0.8);w.makeKeyAndOrderFront(nil);settle(0.3)
 precondition(w.isKeyWindow && app.isActive)
 func find(_ v:NSView)->NSSegmentedControl?{if let s=v as? NSSegmentedControl{return s};for c in v.subviews{if let s=find(c){return s}};return nil}
 let seg=find(host)!
 let requested=rtl ? NSUserInterfaceLayoutDirection.rightToLeft : .leftToRight
 let initialDirection=seg.userInterfaceLayoutDirection
 seg.userInterfaceLayoutDirection=requested
 seg.needsLayout=true
 seg.layoutSubtreeIfNeeded()
 settle(0.3)
 emit(["kind":"header","control":kind,"os":ProcessInfo.processInfo.operatingSystemVersionString,"device":MTLCreateSystemDefaultDevice()!.name,"sizeIndex":sizeIndex,"rtl":rtl,"initialDirection":initialDirection.rawValue,"resolvedDirection":seg.userInterfaceLayoutDirection.rawValue,"dark":dark,"disabled":disabled,"scale":w.backingScaleFactor,"frame":rect(seg.bounds),"widths":(0..<seg.segmentCount).map{seg.width(forSegment:$0)}])
 var seq=0
 func cap(_ label:String,_ start:Double){
  seq+=1
  emit(["kind":"sample","sequence":seq,"stage":label,"elapsed":ProcessInfo.processInfo.systemUptime-start,"now":CACurrentMediaTime(),"resolvedDirection":seg.userInterfaceLayoutDirection.rawValue,"selection":m.selection,"nativeSelection":seg.selectedSegment,"graph":graph(seg.layer!),"active":app.isActive,"key":w.isKeyWindow])
 }
 func motion(_ label:String,_ count:Int,_ f:()->Void){
  let start=ProcessInfo.processInfo.systemUptime;f();cap(label,start)
  for i in 0..<count{let remain=Double(i+1)/60-(ProcessInfo.processInfo.systemUptime-start);if remain>0{settle(remain)};cap(label,start)}
 }
 motion("baseline",0){}
 motion("plain-3",36){m.selection=3}
 motion("linear-1",36){withAnimation(.linear(duration:0.3)){m.selection=1}}
 motion("spring-0",42){withAnimation(.spring(response:0.4,dampingFraction:0.65)){m.selection=0}}
 motion("interrupt-2",3){withAnimation(.linear(duration:0.3)){m.selection=2}}
 motion("interrupt-3",42){withAnimation(.linear(duration:0.3)){m.selection=3}}
 motion("plain-0",36){m.selection=0}
 emit(["kind":"done","samples":seq])
}
MainActor.assumeIsolated{run()}

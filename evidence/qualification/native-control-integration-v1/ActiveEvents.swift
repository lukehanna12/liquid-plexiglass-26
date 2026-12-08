import AppKit
import SwiftUI
import QuartzCore
import Metal

@MainActor final class Model: ObservableObject {
 @Published var selected = 0
 @Published var value = 0.13
 @Published var on = false
 @Published var enabled = true
 @Published var actions = 0
 @Published var gray = 0.25
}
struct Control: View {
 @ObservedObject var m: Model
 let route:String
 let labels:[String]
 let dark:Bool
 let rtl:Bool
 let size:ControlSize
 @ViewBuilder var picker:some View {
  Picker("Mode",selection:$m.selected){ForEach(labels.indices,id:\.self){i in Text(labels[i]).tag(i).disabled(i==1)}}.labelsHidden()
 }
 @ViewBuilder var content:some View {
  switch route {
   case "button-regular": Button(labels[0]){m.actions+=1}.buttonStyle(.glass)
   case "button-clear": Button(labels[0]){m.actions+=1}.buttonStyle(.glass(.clear))
   case "button-prominent": Button(labels[0]){m.actions+=1}.buttonStyle(.glassProminent)
   case "segmented": picker.pickerStyle(.segmented)
   case "glass-segmented": picker.pickerStyle(.segmented).glassEffect(.regular.interactive())
   case "slider": Slider(value:$m.value,in:0...1).labelsHidden().frame(width:220)
   case "toggle": Toggle("Switch",isOn:$m.on).toggleStyle(.switch).labelsHidden()
   case "glass-toggle": Toggle("Switch",isOn:$m.on).toggleStyle(.switch).labelsHidden().glassEffect(.regular.interactive())
   case "dropdown": picker.pickerStyle(.menu)
   default: Menu("Choose"){ForEach(labels.indices,id:\.self){i in Button(labels[i]){m.selected=i;m.actions+=1}.keyboardShortcut(KeyEquivalent(Character(String(i+1))),modifiers:.command).disabled(i==1)}}.menuStyle(.button)
  }
 }
 var body:some View {ZStack{Color(.sRGB,red:m.gray,green:m.gray,blue:m.gray,opacity:1);content.disabled(!m.enabled).controlSize(size)}.frame(width:420,height:140).environment(\.colorScheme,dark ? .dark:.light).environment(\.layoutDirection,rtl ? .rightToLeft:.leftToRight)}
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
func views(_ v:NSView)->[[String:Any]]{
 var d:[String:Any]=["class":NSStringFromClass(type(of:v)),"rect":rect(v.frame),"hidden":v.isHidden]
 if let c=v as? NSSegmentedControl {d["control"]="segment";d["selected"]=c.selectedSegment;d["enabled"]=c.isEnabled;d["items"]=(0..<c.segmentCount).map{["width":c.width(forSegment:$0),"enabled":c.isEnabled(forSegment:$0)] as [String:Any]}}
 if let c=v as? NSSlider {d["control"]="slider";d["value"]=c.doubleValue;d["enabled"]=c.isEnabled}
 if let c=v as? NSSwitch {d["control"]="switch";d["state"]=c.state.rawValue;d["enabled"]=c.isEnabled}
 if let c=v as? NSPopUpButton {d["control"]="popup";d["selected"]=c.indexOfSelectedItem;d["enabled"]=c.isEnabled}
 return [d]+v.subviews.flatMap(views)
}
func allViews(_ v:NSView)->[NSView]{[v]+v.subviews.flatMap(allViews)}
@MainActor func run() async {
 let app=NSApplication.shared,previous=NSWorkspace.shared.frontmostApplication
 let held=CommandLine.arguments.contains("--held"),dark=CommandLine.arguments.contains("--dark")
 let size:ControlSize=held ? .large:.small
 let labels=held ? ["Wider label","B","Fourth option","D"]:["A","Long second","C"]
 let screen=NSScreen.main!,f=screen.visibleFrame
 guard screen.backingScaleFactor==2 else {emit(["kind":"rejected","reason":"not 2x"]);return}
 let w=NSWindow(contentRect:NSRect(x:f.midX-210,y:f.midY-70,width:420,height:140),styleMask:[.titled,.closable],backing:.buffered,defer:false)
 let other=NSWindow(contentRect:NSRect(x:f.minX+12,y:f.minY+40,width:120,height:90),styleMask:[.titled,.closable],backing:.buffered,defer:false)
 w.isReleasedWhenClosed=false;other.isReleasedWhenClosed=false;w.title="LP26 | Owned control"
 w.appearance=NSAppearance(named:dark ? .darkAqua:.aqua)
 defer {other.orderOut(nil);other.close();w.orderOut(nil);w.close();if let p=previous,p.processIdentifier != ProcessInfo.processInfo.processIdentifier{_=p.activate(options:[])}}
 func settle(_ t:Double) async {CATransaction.flush();try? await Task.sleep(nanoseconds:UInt64(t*1e9))}
 func status()->[String:Any]{["active":app.isActive,"frontmost":NSWorkspace.shared.frontmostApplication?.processIdentifier==ProcessInfo.processInfo.processIdentifier,"key":w.isKeyWindow,"main":w.isMainWindow,"visible":w.isVisible,"occlusionVisible":w.occlusionState.contains(.visible),"scale":w.backingScaleFactor,"firstResponderClass":w.firstResponder.map{NSStringFromClass(type(of:$0))} ?? "nil","scheme":w.effectiveAppearance.bestMatch(from:[.darkAqua,.aqua]) == .darkAqua ? "dark":"light"]}
 w.makeKeyAndOrderFront(nil);app.activate();await settle(0.7);w.makeKeyAndOrderFront(nil);await settle(0.4)
 emit(["kind":"header","os":ProcessInfo.processInfo.operatingSystemVersionString,"device":MTLCreateSystemDefaultDevice()?.name ?? "none","held":held,"dark":dark,"state":status()])
 guard app.isActive,w.isKeyWindow,w.isMainWindow,w.occlusionState.contains(.visible) else {emit(["kind":"rejected","reason":"initial state"]);return}
 for route in ["button-regular","button-clear","button-prominent","segmented","glass-segmented","slider","toggle","glass-toggle","dropdown","menu"] {
  let m=Model();m.gray=held ? 0.625:0.25
  let host=NSHostingView(rootView:Control(m:m,route:route,labels:labels,dark:dark,rtl:held,size:size))
  host.wantsLayer=true;w.contentView=host
  func cap(_ phase:String,_ t:Double){
   let v=allViews(host).first{v in v is NSSegmentedControl || v is NSSlider || v is NSSwitch || v is NSPopUpButton}
   emit(["kind":"sample","route":route,"phase":phase,"time":ProcessInfo.processInfo.systemUptime,"elapsed":ProcessInfo.processInfo.systemUptime-t,"state":status(),"focused":v != nil && w.firstResponder === v,"selected":m.selected,"value":m.value,"on":m.on,"enabled":m.enabled,"actions":m.actions,"gray":m.gray,"graph":host.layer.map(graph) ?? [],"views":views(host)])
  }
  await settle(0.5);cap("baseline",ProcessInfo.processInfo.systemUptime)
  let native=allViews(host).first{v in v is NSSegmentedControl || v is NSSlider || v is NSSwitch || v is NSPopUpButton}
  var t=ProcessInfo.processInfo.systemUptime
  let focusAccepted=native.map{w.makeFirstResponder($0)} ?? false
  await settle(0.08);cap("focus",t)
  emit(["kind":"focusRequest","route":route,"accepted":focusAccepted,"state":status()])
  // Synthetic events are delivered only to this owned window. No system event injection.
  func key(_ ch:String,_ code:UInt16,_ flags:NSEvent.ModifierFlags=[]){
   guard let e=NSEvent.keyEvent(with:.keyDown,location:.zero,modifierFlags:flags,timestamp:ProcessInfo.processInfo.systemUptime,windowNumber:w.windowNumber,context:nil,characters:ch,charactersIgnoringModifiers:ch,isARepeat:false,keyCode:code) else{return}
   w.sendEvent(e)
  }
  func pointer(_ type:NSEvent.EventType,_ p:NSPoint){
   let e=NSEvent.mouseEvent(with:type,location:p,modifierFlags:[],timestamp:ProcessInfo.processInfo.systemUptime,windowNumber:w.windowNumber,context:nil,eventNumber:1,clickCount:1,pressure:type == .leftMouseUp ? 0:1)!
   w.sendEvent(e)
  }
  if route.hasPrefix("button-"){
   let p=NSPoint(x:210,y:70),outside=NSPoint(x:8,y:8)
   for (label,type,loc) in [("down",NSEvent.EventType.leftMouseDown,p),("exit",.leftMouseDragged,outside),("reenter",.leftMouseDragged,p),("up",.leftMouseUp,p)]{
    t=ProcessInfo.processInfo.systemUptime;pointer(type,loc);cap(label+"-immediate",t);await settle(0.04);cap(label+"-early",t);await settle(0.20);cap(label+"-settled",t)
   }
   m.enabled=false;await settle(0.1);t=ProcessInfo.processInfo.systemUptime;pointer(.leftMouseDown,p);pointer(.leftMouseUp,p);await settle(0.15);cap("disabled-click",t)
  }else if route=="slider" || route=="segmented" || route=="glass-segmented" || route=="toggle" || route=="glass-toggle" {
   let cases:[(String,String,UInt16)]=route=="slider" || route.contains("segment") ? [("right","\u{f703}",124),("left","\u{f702}",123),("home","\u{f729}",115),("end","\u{f72b}",119)] : [("space"," ",49),("return","\r",36),("space"," ",49)]
   for (label,ch,code) in cases{
    t=ProcessInfo.processInfo.systemUptime;key(ch,code);cap(label+"-immediate",t);await settle(0.02);cap(label+"-early",t);await settle(0.45);cap(label+"-settled",t)
   }
   m.enabled=false;await settle(0.1);t=ProcessInfo.processInfo.systemUptime;key(cases[0].1,cases[0].2);await settle(0.15);cap("disabled-key",t)
  }else if route=="menu" {
   if let p=native as? NSPopUpButton,let menu=p.menu{
    for i in [0,1,2,0]{
     let ch=String(i+1);t=ProcessInfo.processInfo.systemUptime
     let e=NSEvent.keyEvent(with:.keyDown,location:.zero,modifierFlags:.command,timestamp:t,windowNumber:w.windowNumber,context:nil,characters:ch,charactersIgnoringModifiers:ch,isARepeat:false,keyCode:0)!
     let consumed=menu.performKeyEquivalent(with:e)
     await settle(0.1);cap("menu-direct-\(i)",t);emit(["kind":"menuKey","index":i,"consumed":consumed,"route":route,"state":status(),"items":menu.items.map{["title":$0.title,"enabled":$0.isEnabled,"key":$0.keyEquivalent]}])
    }
   }
  }
  w.makeFirstResponder(nil);await settle(0.04);cap("unfocused",ProcessInfo.processInfo.systemUptime)
 }
 emit(["kind":"done","state":status()])
}
MainActor.assumeIsolated{let app=NSApplication.shared;app.setActivationPolicy(.regular);Task{@MainActor in await run();app.terminate(nil)};app.run()}

import AppKit
import SwiftUI
import QuartzCore
import Metal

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
  out.append(["id":layerID(l),"path":path,"name":l.name ?? "", "frame":rect(l.frame), "anchor":[l.anchorPoint.x,l.anchorPoint.y], "contentsScale":l.contentsScale,"class":NSStringFromClass(type(of:l)),"model":state(l),"presentation":l.presentation().map(state) as Any? ?? NSNull(),"filters":filters,"backgroundFilters":(l.backgroundFilters ?? []).compactMap{f -> [String:Any]? in guard let o=f as? NSObject else{return nil};var inputs:[String:Any]=[:];for k in (o.value(forKey:"inputKeys") as? [String] ?? []).sorted(){inputs[k]=encode(o.value(forKey:k))};return ["type":encode(o.value(forKey:"type")),"inputs":inputs]}, "compositingFilter":encode(l.compositingFilter), "animations":(l.animationKeys() ?? []).compactMap{key -> [String:Any]? in guard let a=l.animation(forKey:key) else{return nil};return ["key":key,"animation":animation(a)]}])
  for (i,c) in (l.sublayers ?? []).enumerated(){visit(c,path+"/"+String(i))}
 }
 visit(root,"0");return out
}
func emit(_ v:[String:Any]){let d=try! JSONSerialization.data(withJSONObject:v,options:[.sortedKeys]);let h=FileHandle(forWritingAtPath:CommandLine.arguments.last!)!;h.seekToEndOfFile();h.write(d);h.write(Data([10]));try! h.close()}
@MainActor func viewGraph(_ root:NSView)->[[String:Any]]{
 var out=[[String:Any]]()
 func visit(_ v:NSView,_ path:String){
  out.append(["path":path,"class":NSStringFromClass(type(of:v)),"frame":rect(v.frame),"bounds":rect(v.bounds),"flipped":v.isFlipped,"hidden":v.isHidden,"layerID":v.layer.map(layerID) as Any? ?? NSNull()])
  for (i,c) in v.subviews.enumerated(){visit(c,path+"/"+String(i))}
 }
 visit(root,"0");return out
}
final class ProbeWindow:NSWindow {override var canBecomeKey:Bool{true};override var canBecomeMain:Bool{true}}
@MainActor func run(){
 let a=CommandLine.arguments,dark=a[1]=="dark",rtl=a[2]=="rtl"
 let app=NSApplication.shared,previous=NSWorkspace.shared.frontmostApplication
 app.setActivationPolicy(.regular);app.finishLaunching()
 let screen=NSScreen.main!,sf=screen.frame,vf=screen.visibleFrame
 precondition(screen.backingScaleFactor==2 && MTLCreateSystemDefaultDevice()?.name=="Apple M2")
 let w=ProbeWindow(contentRect:NSRect(x:vf.midX-120,y:vf.midY-80,width:240,height:160),styleMask:[.borderless],backing:.buffered,defer:false)
 w.isReleasedWhenClosed=false;w.appearance=NSAppearance(named:dark ? .darkAqua:.aqua)
 defer{w.orderOut(nil);w.close();if let previous,previous.processIdentifier != ProcessInfo.processInfo.processIdentifier{_=previous.activate(options:[])}}
 let root=NSView(frame:NSRect(x:0,y:0,width:240,height:160));root.wantsLayer=true;w.contentView=root
 let b=NSPopUpButton(frame:NSRect(x:0,y:0,width:180,height:24),pullsDown:false)
 b.controlSize = .regular;b.userInterfaceLayoutDirection=rtl ? .rightToLeft:.leftToRight;root.addSubview(b);b.wantsLayer=true
 w.makeKeyAndOrderFront(nil);app.activate();w.makeKeyAndOrderFront(nil)
 func settle(_ t:Double){CATransaction.flush();RunLoop.current.run(until:Date().addingTimeInterval(t))}
 settle(0.6);w.makeKeyAndOrderFront(nil);settle(0.2);precondition(app.isActive && w.isKeyWindow)
 emit(["kind":"header","dark":dark,"rtl":rtl,"screen":rect(sf),"visible":rect(vf),"scale":w.backingScaleFactor,"os":ProcessInfo.processInfo.operatingSystemVersionString])
 struct Case{let n:Int;let sel:Int;let x:Double;let y:Double;let command:Bool;let wide:Bool}
 var cases=[Case]()
 let mode=a[3]
 if mode=="threshold" {
  for n in [3,12,60] {
   for j in [0,n/2,n-1] {
    for y in [vf.minY+1,vf.minY+10,vf.minY+29,vf.minY+52,vf.minY+53,vf.minY+54,vf.minY+70,vf.maxY-1,vf.maxY-10,vf.maxY-24,vf.maxY-29,vf.maxY-48,vf.maxY-53,vf.maxY-70] {
     cases.append(Case(n:n,sel:j,x:vf.midX,y:y,command:false,wide:false))
    }
   }
  }
 }else{
  for n in [2,7,20,45] {for j in [0,1,n-1]{for y in [vf.minY+32,vf.minY+57,vf.minY+90,vf.midY,vf.maxY-32,vf.maxY-57,vf.maxY-90] {
   cases.append(Case(n:n,sel:j,x:vf.midX,y:y,command:false,wide:false))
  }}}
  for n in [3,20,60] {for y in [vf.minY+1,vf.minY+30,vf.minY+60,vf.midY,vf.maxY-1,vf.maxY-30] {
   cases.append(Case(n:n,sel:0,x:vf.midX,y:y,command:true,wide:false))
  }}
 }
 for (i,c) in cases.enumerated(){
  b.pullsDown=c.command;b.removeAllItems();let menu=b.menu!;menu.autoenablesItems=false
  if c.command{b.addItem(withTitle:"Actions")}
  for j in 0..<c.n {let title=c.wide && j==1 ? "Longer menu option for edge placement":"Item "+String(j+1);let item=NSMenuItem(title:title,action:nil,keyEquivalent:"");item.isEnabled=true;menu.addItem(item)}
  if !c.command{b.selectItem(at:c.sel)}
  b.sizeToFit();b.frame.origin=NSPoint(x:0,y:c.y>vf.midY ? root.bounds.height-b.bounds.height:0);settle(0.02)
  let current=w.convertPoint(toScreen:b.convert(NSPoint(x:0,y:b.bounds.height/2),to:nil))
  w.setFrameOrigin(NSPoint(x:w.frame.origin.x+c.x-current.x,y:w.frame.origin.y+c.y-current.y));settle(0.02)
  let anchor=w.convertPoint(toScreen:b.convert(NSPoint(x:0,y:b.bounds.height/2),to:nil))
  let target=c.command ? nil:menu.item(at:c.sel)
  emit(["kind":"case","case":i,"n":c.n,"sel":c.sel,"command":c.command,"requested":[c.x,c.y],"anchor":[anchor.x,anchor.y],"trigger":rect(w.convertToScreen(b.convert(b.bounds,to:nil))),"menuSize":[menu.size.width,menu.size.height],"window":rect(w.frame)])
  var captured=0
  func capture(_ k:Int){
   guard let mw=app.windows.first(where:{NSStringFromClass(type(of:$0))=="NSPopupMenuWindow" && $0.isVisible}),let cv=mw.contentView else{emit(["kind":"missing","case":i,"checkpoint":k]);return}
   var rv=cv;while let parent=rv.superview{rv=parent}
   guard let layer=rv.layer else{emit(["kind":"missing-layer","case":i,"checkpoint":k]);return}
   captured+=1
   emit(["kind":"sample","case":i,"checkpoint":k,"key":w.isKeyWindow,"active":app.isActive,"menuVisible":mw.isVisible,"windowFrame":rect(mw.frame),"windowAlpha":mw.alphaValue,"root":rect(rv.bounds),"highlight":menu.highlightedItem.map{menu.index(of:$0)} ?? -1,"viewGraph":viewGraph(rv).filter{$0["path"] as! String == "0/1/0/0/0" || ($0["path"] as! String).split(separator:"/").count<=5},"graph":graph(layer).filter{($0["path"] as! String).split(separator:"/").count<=7}])
  }
  var timers=[Timer]()
  for (k,t) in [0.12,0.24].enumerated(){
   let tm=Timer(timeInterval:t,repeats:false){_ in MainActor.assumeIsolated{capture(k);if k==1{menu.cancelTracking()}}}
   timers.append(tm);RunLoop.current.add(tm,forMode:.eventTracking);RunLoop.current.add(tm,forMode:.default)
  }
  menu.popUp(positioning:target,at:NSPoint(x:0,y:b.bounds.height/2),in:b)
  timers.forEach{$0.invalidate()};settle(0.08);emit(["kind":"caseDone","case":i,"captured":captured])
 }
 emit(["kind":"done"])
}
MainActor.assumeIsolated{run()}

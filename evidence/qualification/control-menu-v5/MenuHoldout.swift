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
  var row:[String:Any]=["path":path,"class":NSStringFromClass(type(of:v)),"frame":rect(v.frame),"bounds":rect(v.bounds),"flipped":v.isFlipped,"hidden":v.isHidden,"layerID":v.layer.map(layerID) as Any? ?? NSNull()]
  if let tf=v as? NSTextField {
   row["text"]=tf.stringValue;row["font"]=tf.font.map{["name":$0.fontName,"size":$0.pointSize]} as Any? ?? NSNull()
   if let c=tf.textColor?.usingColorSpace(.extendedSRGB){row["color"]=encode(c.cgColor)}
   row["enabled"]=tf.isEnabled
  }
  if let im=v as? NSImageView {
   row["imageSize"]=im.image.map{[$0.size.width,$0.size.height]} as Any? ?? NSNull()
   if let c=im.contentTintColor?.usingColorSpace(.extendedSRGB){row["tint"]=encode(c.cgColor)}
  }
  out.append(row)
  for (i,c) in v.subviews.enumerated(){visit(c,path+"/"+String(i))}
 }
 visit(root,"0");return out
}
@MainActor func run(){
 let a=CommandLine.arguments,mode=a[1],dark=a[2]=="dark",sizeIndex=Int(a[3])!,rtl=a[4]=="rtl"
 let sizes:[NSControl.ControlSize]=[.mini,.small,.regular,.large]
 let app=NSApplication.shared,previous=NSWorkspace.shared.frontmostApplication
 app.setActivationPolicy(.regular);app.finishLaunching()
 let screen=NSScreen.main!,f=screen.visibleFrame
 precondition(screen.backingScaleFactor==2 && MTLCreateSystemDefaultDevice()?.name=="Apple M2")
 let w=NSWindow(contentRect:NSRect(x:f.midX-210,y:f.midY-160,width:420,height:320),styleMask:[.titled,.closable],backing:.buffered,defer:false)
 w.isReleasedWhenClosed=false;w.appearance=NSAppearance(named:dark ? .darkAqua:.aqua)
 defer{w.orderOut(nil);w.close();if let previous,previous.processIdentifier != ProcessInfo.processInfo.processIdentifier{_=previous.activate(options:[])}}
 let root=NSView(frame:NSRect(x:0,y:0,width:420,height:320));root.wantsLayer=true;w.contentView=root
 let b=NSPopUpButton(frame:NSRect(x:90,y:180,width:180,height:32),pullsDown:mode=="command")
 b.controlSize=sizes[sizeIndex];b.userInterfaceLayoutDirection=rtl ? .rightToLeft:.leftToRight
 root.addSubview(b);b.wantsLayer=true
 w.makeKeyAndOrderFront(nil);app.activate();w.makeKeyAndOrderFront(nil)
 func settle(_ t:Double){CATransaction.flush();RunLoop.current.run(until:Date().addingTimeInterval(t))}
 settle(0.6);w.makeKeyAndOrderFront(nil);settle(0.2);precondition(app.isActive && w.isKeyWindow)
 emit(["kind":"header","mode":mode,"dark":dark,"sizeIndex":sizeIndex,"rtl":rtl,"os":ProcessInfo.processInfo.operatingSystemVersionString,"device":MTLCreateSystemDefaultDevice()!.name,"scale":w.backingScaleFactor,"screen":rect(screen.visibleFrame)])
 for c in 0..<4 {
  b.removeAllItems()
  let menu=b.menu!;menu.autoenablesItems=false
  let titles=c==0 ? ["Confirm","Dismiss"] : c==1 ? ["Alpha","B","Really long alternate name","Delta"] : c==2 ? ["Choice A","Choice B","Choice C","Choice D","Choice E"] : ["One","Two","Three","Four","Five","Six","Seven","Eight"]
  if mode=="command"{b.addItem(withTitle:"Actions")}
  for (i,t) in titles.enumerated(){
   if c>=2 && i==1 || c==3 && i==5{menu.addItem(.separator())}
   let item=NSMenuItem(title:t,action:nil,keyEquivalent:c>=2 && i==1 ? "e":"")
   item.isEnabled = !(c>=2 && i==2);item.state=c>=2 && i==0 ? .on:.off
   if c==3 && i==3{item.image=NSImage(systemSymbolName:"star",accessibilityDescription:nil)}
   menu.addItem(item)
  }
  let ix=mode=="command" ? 1 : min(c==3 ? 7:c,menu.items.count-1)
  if mode=="picker"{b.selectItem(at:ix)}
  b.sizeToFit();b.frame.origin=NSPoint(x:90,y:180);settle(0.15)
  let target=mode=="picker" ? menu.item(at:ix):nil
  emit(["kind":"case","case":c,"trigger":rect(b.frame),"screenTrigger":rect(w.convertToScreen(b.convert(b.bounds,to:nil))),"graph":graph(b.layer!),"items":menu.items.enumerated().map{(i,m) in ["index":i,"title":m.title,"enabled":m.isEnabled,"separator":m.isSeparatorItem,"state":m.state.rawValue,"image":m.image != nil,"key":m.keyEquivalent,"hidden":m.isHidden] as [String:Any]},"target":target == nil ? -1:ix,"menuSize":[menu.size.width,menu.size.height]])
  var captured=0
  func capture(_ k:Int){
   guard let mw=app.windows.first(where:{NSStringFromClass(type(of:$0))=="NSPopupMenuWindow" && $0.isVisible}),let cv=mw.contentView else {emit(["kind":"missing","case":c,"checkpoint":k,"active":app.isActive]);return}
   var rv=cv;while let superview=rv.superview{rv=superview}
   guard let layer=rv.layer else {emit(["kind":"missing-layer","case":c,"checkpoint":k]);return}
   captured+=1
   emit(["kind":"sample","case":c,"checkpoint":k,"active":app.isActive,"key":w.isKeyWindow,"menuVisible":mw.isVisible,"windowFrame":rect(mw.frame),"windowAlpha":mw.alphaValue,"root":rect(rv.bounds),"highlight":menu.highlightedItem.map{menu.index(of:$0)} ?? -1,"viewGraph":viewGraph(rv),"graph":graph(layer)])
  }
  var timers=[Timer]()
  for (k,t) in [0.15,0.27,0.4].enumerated(){
   let tm=Timer(timeInterval:t,repeats:false){_ in MainActor.assumeIsolated{capture(k);if k==2{menu.cancelTracking()}}}
   timers.append(tm);RunLoop.current.add(tm,forMode:.eventTracking);RunLoop.current.add(tm,forMode:.default)
  }
  // Public positioning API opens only this app's menu. No global mouse events.
  menu.popUp(positioning:target,at:NSPoint(x:0,y:b.bounds.height/2),in:b)
  timers.forEach{$0.invalidate()};settle(0.35)
  emit(["kind":"caseDone","case":c,"captured":captured,"active":app.isActive])
 }
 emit(["kind":"done"])
}
MainActor.assumeIsolated{run()}

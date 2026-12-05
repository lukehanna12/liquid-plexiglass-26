import AppKit
import QuartzCore
func word(_ x:Double)->String{String(format:"%016llx",x.bitPattern)}
func color(_ c:NSColor?)->Any{
 guard let c=c?.usingColorSpace(.extendedSRGB) else{return NSNull()}
 return [c.redComponent,c.greenComponent,c.blueComponent,c.alphaComponent].map{word(Double($0))}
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
  var extra:[String:Any]=[:]
  for k in ["smoothness","gaussianRadius","effectOffset","mergeElements","operation","mode","contentsOneValueDistance","contentsZeroValueDistance","gradientOvalization","hitTestsAsFill","effect","name","anchorPoint"] {
   if l.responds(to:NSSelectorFromString(k)){extra[k]=encode(l.value(forKey:k))}
  }
  out.append(["path":path,"class":NSStringFromClass(type(of:l)),"model":state(l),"extra":extra,"filters":filters])
  for (i,c) in (l.sublayers ?? []).enumerated(){visit(c,path+"/"+String(i))}
 }
 visit(root,"0");return out
}



@MainActor func run(){
 let app=NSApplication.shared;app.setActivationPolicy(.accessory)
 let w=NSWindow(contentRect:NSRect(x:0,y:0,width:280,height:160),styleMask:[.titled],backing:.buffered,defer:false)
 w.isReleasedWhenClosed=false
 defer{w.orderOut(nil);w.close()}
 let appearances:[NSAppearance.Name]=[.aqua,.darkAqua,.accessibilityHighContrastAqua,.accessibilityHighContrastDarkAqua]
 let availability=appearances.map{NSAppearance(named:$0)?.name.rawValue ?? "nil"}
 var id=0
 for scheme in 0..<2 {
  let requested=NSAppearance(named:appearances[scheme])!
  w.appearance=requested
  for style in 0..<2 {
   for i in 0..<16{
    let rtl=i&1 != 0,enabled=i&2==0,radius=i&4==0 ? 8.0:21.0
    let tint:Int=i&8==0 ? 0:1
    let root=NSView(frame:NSRect(x:0,y:0,width:280,height:160));root.wantsLayer=true
    let glass=NSGlassEffectView(frame:NSRect(x:80,y:56,width:120,height:48));glass.wantsLayer=true
    glass.style=style==0 ? .regular:.clear;glass.cornerRadius=radius
    let button=NSButton(title:"",target:nil,action:nil)
    button.isEnabled=enabled;button.frame=NSRect(x:0,y:0,width:120,height:48)
    glass.contentView=button
    glass.userInterfaceLayoutDirection=rtl ? .rightToLeft:.leftToRight
    glass.tintColor=tint==0 ? nil:NSColor.systemRed.withAlphaComponent(0.5)
    root.addSubview(glass);w.contentView=root;w.orderBack(nil)
    root.layoutSubtreeIfNeeded();CATransaction.flush()
    RunLoop.current.run(until:Date().addingTimeInterval(0.16))
    if app.isActive || w.isKeyWindow || w.isMainWindow{fatalError("inactive-only scope violated")}
    let a=glass.effectiveAppearance
    var palette:[String:Any]=[:]
    a.performAsCurrentDrawingAppearance{
     palette=["drawingAppearance":NSAppearance.currentDrawing().name.rawValue,"label":color(.labelColor),"secondaryLabel":color(.secondaryLabelColor),"accent":color(.controlAccentColor),"systemRed":color(.systemRed),"systemBlue":color(.systemBlue),"tint":color(glass.tintColor)]
    }
    let out:[String:Any]=["id":id,"scheme":scheme,"style":style,"i":i,"availability":availability,"actual":["appActive":app.isActive,"key":w.isKeyWindow,"main":w.isMainWindow,"visible":w.isVisible,"backingScale":w.backingScaleFactor,"windowAppearance":w.effectiveAppearance.name.rawValue,"viewAppearance":a.name.rawValue,"contrastMatch":a.bestMatch(from:appearances)?.rawValue ?? "nil"],"descriptor":["style":glass.style.rawValue,"radius":glass.cornerRadius,"rtl":glass.userInterfaceLayoutDirection == .rightToLeft,"enabled":button.isEnabled,"contentIdentity":glass.contentView === button,"tintPresent":glass.tintColor != nil],"palette":palette,"graph":graph(root.layer!)]
    print(String(decoding:try! JSONSerialization.data(withJSONObject:out,options:[.sortedKeys]),as:UTF8.self));fflush(stdout);id+=1
   }
  }
 }
}
MainActor.assumeIsolated{run()}

import AppKit
import SwiftUI
import QuartzCore
import Metal
struct Config:Codable {
 let id:String; let style:String; let dark:Bool; let rtl:Bool; let enabled:Bool; let scale:Double; let bold:Bool; let interactive:Bool; let size:Double; let cx:Double; let cy:Double; let width:Double; let pair:Bool; let other:Double; let tint:Bool
}
struct Probe: View {
 let c:Config
 var body:some View {
  let g:Glass = c.style=="clear" ? .clear : .regular
  let material=c.tint ? g.tint(.red.opacity(0.4)).interactive(c.interactive) : g.interactive(c.interactive)
  ZStack {
   Color(.sRGB,white:0.625,opacity:1)
   GlassEffectContainer(spacing:16) {
    ZStack(alignment:.topLeading) {
     Color.clear.frame(width:c.width,height:c.size).glassEffect(material,in:.rect(cornerRadius:5)).position(x:c.cx,y:c.cy)
     if c.pair {
      Color.clear.frame(width:c.other*1.5,height:c.other).glassEffect(g.interactive(c.interactive),in:.rect(cornerRadius:7)).position(x:190.375,y:80.125)
     }
    }.frame(width:280,height:160)
   }
  }.frame(width:280,height:160)
   .environment(\.colorScheme,c.dark ? .dark:.light)
   .environment(\.layoutDirection,c.rtl ? .rightToLeft:.leftToRight)
   .environment(\.isEnabled,c.enabled)
   .environment(\.displayScale,c.scale)
   .environment(\.legibilityWeight,c.bold ? .bold:.regular)
 }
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

@MainActor func run() throws {
 let cases=try JSONDecoder().decode([Config].self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1])))
 let app=NSApplication.shared;app.setActivationPolicy(.prohibited)
 let w=NSWindow(contentRect:NSRect(x:0,y:0,width:280,height:160),styleMask:[.borderless],backing:.buffered,defer:false)
 w.isReleasedWhenClosed=false;w.center()
 defer {w.orderOut(nil)}
 for c in cases {
  w.appearance=NSAppearance(named:c.dark ? .darkAqua:.aqua)
  let host=NSHostingView(rootView:Probe(c:c));host.wantsLayer=true;w.contentView=host
  w.orderFront(nil);host.layoutSubtreeIfNeeded();CATransaction.flush()
  RunLoop.current.run(until:Date().addingTimeInterval(0.25))
  let out:[String:Any]=["id":c.id,"active":app.isActive,"key":w.isKeyWindow,"visible":w.isVisible,"graph":graph(host.layer!)]
  print(String(decoding:try JSONSerialization.data(withJSONObject:out,options:[.sortedKeys]),as:UTF8.self));fflush(stdout)
 }
}
try MainActor.assumeIsolated{try run()}

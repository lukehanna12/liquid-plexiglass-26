import AppKit
import SwiftUI
import QuartzCore
struct Config {
 let id:Int; let phase:String; let appearance:String; let style:String
 let scheme:Int; let rtl:Bool; let enabled:Bool; let scale:Double
 let bold:Bool; let interactive:Bool; let sceneInactive:Bool; let accessibility:Bool
}
@MainActor final class Recorder {
 var row:[String:Any]?
}
func word(_ x:Float)->String{String(format:"%08x",x.bitPattern)}
func colorWords(_ c:Color,_ e:EnvironmentValues)->[String]{
 let r=c.resolveHDR(in:e)
 return [r.linearRed,r.linearGreen,r.linearBlue,r.opacity].map(word)+[r.headroom.map(word) ?? "nil"]
}
struct ReadEnvironment:NSViewRepresentable{
 let recorder:Recorder
 func makeNSView(context:Context)->NSView{NSView()}
 func updateNSView(_ view:NSView,context:Context){
  let e=context.environment
  let palette:[(String,Color)]=[("primary",.primary),("secondary",.secondary),("accent",.accentColor),("red",.red),("blue",.blue),("explicit",Color(.sRGBLinear,red:0.25,green:0.5,blue:0.75,opacity:0.5))]
  recorder.row=["scheme":e.colorScheme == .dark ? 1:0,"contrast":String(describing:e.colorSchemeContrast),"rtl":e.layoutDirection == .rightToLeft,"enabled":e.isEnabled,"scale":Double(e.displayScale),"pixelLength":Double(e.pixelLength),"legibility":String(describing:e.legibilityWeight),"accessibility":e.accessibilityEnabled,"appearsActive":e.appearsActive,"focused":e.isFocused,"reduceMotion":e.accessibilityReduceMotion,"reduceTransparency":e.accessibilityReduceTransparency,"differentiate":e.accessibilityDifferentiateWithoutColor,"invert":e.accessibilityInvertColors,"showBorders":e.accessibilityShowBorders,"scene":String(describing:e.scenePhase),"colors":Dictionary(uniqueKeysWithValues:palette.map{($0.0,colorWords($0.1,e))})]
 }
}
struct Probe:View {
 let c:Config;let recorder:Recorder
 var body:some View {
  let g:Glass=c.style=="clear" ? .clear:.regular
  let glass=c.interactive ? g.interactive():g
  ZStack{
   Color(.sRGB,white:0.625,opacity:1)
   Color.clear.frame(width:120,height:48).glassEffect(glass,in:UnevenRoundedRectangle(topLeadingRadius:3,bottomLeadingRadius:7,bottomTrailingRadius:15,topTrailingRadius:21))
   ReadEnvironment(recorder:recorder).frame(width:1,height:1)
  }.frame(width:280,height:160)
   .environment(\.colorScheme,c.scheme==1 ? .dark:.light)
   .environment(\.layoutDirection,c.rtl ? .rightToLeft:.leftToRight)
   .environment(\.isEnabled,c.enabled)
   .environment(\.displayScale,c.scale)
   .environment(\.legibilityWeight,c.bold ? .bold:.regular)
   .environment(\.scenePhase,c.sceneInactive ? .inactive:.background)
   .environment(\.accessibilityEnabled,c.accessibility)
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


@MainActor func run(){
 let app=NSApplication.shared;app.setActivationPolicy(.accessory)
 let w=NSWindow(contentRect:NSRect(x:0,y:0,width:280,height:160),styleMask:[.titled],backing:.buffered,defer:false)
 w.isReleasedWhenClosed=false
 defer{w.orderOut(nil);w.close()}
 let names:[String:NSAppearance.Name]=["aqua":.aqua,"dark":.darkAqua,"highAqua":.accessibilityHighContrastAqua,"highDark":.accessibilityHighContrastDarkAqua]
 while let line=readLine(){
  let t=line.split(separator:" ").map(String.init)
  let c=Config(id:Int(t[0])!,phase:t[1],appearance:t[2],style:t[3],scheme:Int(t[4])!,rtl:t[5]=="1",enabled:t[6]=="1",scale:Double(t[7])!,bold:t[8]=="1",interactive:t[9]=="1",sceneInactive:t[10]=="1",accessibility:t[11]=="1")
  w.appearance=NSAppearance(named:names[c.appearance]!)
  let recorder=Recorder()
  let host=NSHostingView(rootView:Probe(c:c,recorder:recorder));host.wantsLayer=true
  w.contentView=host
  // No makeKey, activate or foreground attempt. Capture only confirmed inactive state.
  w.orderBack(nil)
  host.layoutSubtreeIfNeeded();CATransaction.flush()
  RunLoop.current.run(until:Date().addingTimeInterval(0.18))
  guard let state=recorder.row,let layer=host.layer else{fatalError("missing mounted state")}
  let actual=["appActive":app.isActive,"key":w.isKeyWindow,"main":w.isMainWindow,"visible":w.isVisible,"backingScale":w.backingScaleFactor,"appearance":w.effectiveAppearance.name.rawValue] as [String:Any]
  if app.isActive || w.isKeyWindow || w.isMainWindow{fatalError("inactive-only scope violated")}
  let layers=graph(layer)
  let out:[String:Any]=["id":c.id,"phase":c.phase,"actual":actual,"environment":state,"graph":layers]
  print(String(decoding:try! JSONSerialization.data(withJSONObject:out,options:[.sortedKeys]),as:UTF8.self));fflush(stdout)
 }
}
MainActor.assumeIsolated{run()}

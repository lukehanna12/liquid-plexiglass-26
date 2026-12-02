import AppKit
import SwiftUI
import QuartzCore
import Metal

@MainActor final class Model: ObservableObject {
 @Published var gap=0.0
 @Published var spacing=0.0
 @Published var dy=0.0
 @Published var mode=0
}
struct Probe: View {
 @ObservedObject var m:Model
 let kind:String
 let dark:Bool
 @Namespace var ns
 @ViewBuilder func item(_ i:Int)->some View {
  let g:Glass = {
   switch m.mode {
   case 0: return i==1 ? .clear : .regular
   case 1: return i==1 ? .regular.tint(.red) : .regular
   case 2: return i==1 ? .regular.tint(.red) : .regular.tint(.blue)
   case 3: return .regular.tint(.red)
   case 4: return i==1 ? .regular.interactive() : .regular
   case 5: return .regular.interactive()
   case 6: return i==1 ? .clear.tint(.red) : .clear
   case 7: return i==1 ? .identity : .regular
   case 8: return i==1 ? .regular.tint(.red.opacity(0)) : .regular
   case 9: return i==0 ? .clear : i==1 ? .regular : .clear
   default: return .regular
   }
  }()
  let v=Color.clear.frame(width:40+Double(i)*10,height:40-Double(i)*8).glassEffect(g,in:.capsule)
  if m.dy==0 {v}
  else if m.dy==1 {v.glassEffectUnion(id:"u",namespace:ns)}
  else {v.glassEffectUnion(id:i%2,namespace:ns)}
 }
 var body:some View {
  ZStack {Color.gray
   GlassEffectContainer(spacing:m.spacing){
    ZStack(alignment:.topLeading){
     item(0).offset(x:70,y:70)
     item(1).offset(x:110+m.gap,y:70)
     item(2).offset(x:160+2*m.gap,y:70)
    }.frame(width:340,height:180,alignment:.topLeading)
   }
  }.frame(width:340,height:180).environment(\.colorScheme,dark ? .dark:.light)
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
 if let v=o as? CAMediaTimingFunction {var pts=[[Float]]();for i in 0..<4{var p=[Float](repeating:0,count:2);v.getControlPoint(at:i,values:&p);pts.append(p)};return pts}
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
  if let e=(l.responds(to:NSSelectorFromString("effect")) ? l.value(forKey:"effect") as? NSObject : nil) {
   var info:[String:Any]=[:]
   for k in ["minimum","maximum","colors","distances","interpolations","premultiplied","color","keyColor","fillColor","keyHeightScale","keyHeightOffset","keySpreadScale","keySpreadOffset","fillHeightScale","fillHeightOffset","fillSpreadScale","fillSpreadOffset","keyHeight","keyAngle","keySpread","keyAmount","fillHeight","fillAngle","fillSpread","fillAmount","curvature","global","radius","offset","punchout","invert"] {
    if e.responds(to:NSSelectorFromString(k)){info[k]=encode(e.value(forKey:k))}
   }
   extra["operands"]=info
  }
  extra["compositingFilter"]=encode(l.compositingFilter)
  extra["backgroundFilters"]=encode(l.backgroundFilters)
  extra["contents"]=encode(l.contents)
  extra["mask"]=encode(l.mask)
  out.append(["path":path,"class":NSStringFromClass(type(of:l)),"model":state(l),"extra":extra,"filters":filters])
  if let m=l.mask{visit(m,path+"/mask")}
  for (i,c) in (l.sublayers ?? []).enumerated(){visit(c,path+"/"+String(i))}
 }
 visit(root,"0");return out
}
func emit(_ v:[String:Any]){let d=try! JSONSerialization.data(withJSONObject:v,options:[.sortedKeys]);let h=FileHandle(forWritingAtPath:CommandLine.arguments.last!)!;h.seekToEndOfFile();h.write(d);h.write(Data([10]));try! h.close()}
@MainActor func run(){
 let args=CommandLine.arguments,kind=args[1],dark=args.contains("dark"),disabled=false
 precondition(MTLCreateSystemDefaultDevice()?.name=="Apple M2")
 let app=NSApplication.shared;app.setActivationPolicy(.regular)
 let w=NSWindow(contentRect:NSRect(x:100,y:100,width:340,height:180),styleMask:[.titled],backing:.buffered,defer:false)
 w.isReleasedWhenClosed=false;w.appearance=NSAppearance(named:dark ? .darkAqua:.aqua)
 let m=Model(),host=NSHostingView(rootView:Probe(m:m,kind:kind,dark:dark));w.contentView=host;host.wantsLayer=true
 w.makeKeyAndOrderFront(nil);app.activate(ignoringOtherApps:true);NSRunningApplication.current.activate(options:[.activateAllWindows,.activateIgnoringOtherApps]);w.makeKeyAndOrderFront(nil)
 func settle(_ t:Double){CATransaction.flush();RunLoop.current.run(until:Date().addingTimeInterval(t))}
 settle(2);w.makeKeyAndOrderFront(nil);settle(0.25);precondition(w.isKeyWindow && app.isActive)
 for mode in [0,1,2,3,6,8] {
  for spacing in [0.0,16] {
   for dy in [0.0,1,2] {
    for gap in [-8.0,24] {
     m.mode=mode;m.spacing=spacing;m.dy=dy;m.gap=gap;settle(0.07)
     emit(["mode":mode,"spacing":spacing,"dy":dy,"gap":gap,"scheme":dark ? "dark":"light","active":app.isActive,"key":w.isKeyWindow,"graph":graph(host.layer!)])
    }
   }
  }
 }
 w.orderOut(nil)
}
MainActor.assumeIsolated{run()}

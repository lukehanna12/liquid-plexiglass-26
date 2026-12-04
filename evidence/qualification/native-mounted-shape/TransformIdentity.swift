import AppKit
import SwiftUI
import QuartzCore
import Metal
struct Config {
 let style:String; let dark:Bool; let rtl:Bool; let enabled:Bool; let scale:Double; let bold:Bool; let interactive:Bool; let size:Double; let cx:Double; let cy:Double; let width:Double; let shape:Int; let radius:Double; let affine:[Double]
}
struct Triangle: Shape {
 func path(in r:CGRect)->Path { Path { p in p.move(to:CGPoint(x:r.midX,y:r.minY));p.addLine(to:CGPoint(x:r.maxX,y:r.maxY));p.addLine(to:CGPoint(x:r.minX,y:r.maxY));p.closeSubpath() } }
}
struct Probe: View {
 func shape()->AnyShape {
  switch c.shape {
  case 0:return AnyShape(Rectangle())
  case 1:return AnyShape(Capsule())
  case 2:return AnyShape(Circle())
  case 3:return AnyShape(RoundedRectangle(cornerRadius:c.radius,style:.continuous))
  case 4:return AnyShape(RoundedRectangle(cornerRadius:c.radius,style:.circular))
  case 5:return AnyShape(UnevenRoundedRectangle(topLeadingRadius:c.radius,bottomLeadingRadius:c.radius*0.5,bottomTrailingRadius:c.radius*1.5,topTrailingRadius:c.radius*2))
  default:return AnyShape(Triangle())
  }
 }
 let c:Config
 var body:some View {
  let g:Glass = c.style=="clear" ? .clear : .regular
  ZStack {
   Color(.sRGB,white:0.625,opacity:1)
   Color.clear.frame(width:c.width,height:c.size).glassEffect(g.interactive(c.interactive),in:shape()).transformEffect(CGAffineTransform(a:c.affine[0],b:c.affine[1],c:c.affine[2],d:c.affine[3],tx:c.affine[4],ty:c.affine[5])).position(x:c.cx,y:c.cy)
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
  out.append(["path":path,"class":NSStringFromClass(type(of:l)),"model":state(l),"curve":l.cornerCurve.rawValue,"contentsScale":l.contentsScale,"extra":extra,"filters":filters])
  for (i,c) in (l.sublayers ?? []).enumerated(){visit(c,path+"/"+String(i))}
 }
 visit(root,"0");return out
}

@MainActor func run(){
 let app=NSApplication.shared;app.setActivationPolicy(.accessory)
 let w=NSWindow(contentRect:NSRect(x:0,y:0,width:280,height:160),styleMask:[.titled],backing:.buffered,defer:false)
 w.isReleasedWhenClosed=false
 defer {w.orderOut(nil)}
 func settle(_ t:Double){CATransaction.flush();RunLoop.current.run(until:Date().addingTimeInterval(t))}
 var seed:UInt64=0x5fa23b18
 func rand()->Double{seed=seed &* 6364136223846793005 &+ 1442695040888963407;return Double(seed>>11)/9007199254740992}
 for shape in [0,1,2,3,4,5,6] {
  for i in 0..<16 {
    let scale:[Double]=[0.75,1.2,1.6,2.125]
    let a=0.25+rand()*1.5,d=0.25+rand()*1.5,b=(rand()-0.5)*0.4,k=(rand()-0.5)*0.4
    let affine:[Double]=[i%5==0 ? -a:a,b,k,i%7==0 ? -d:d,(rand()-0.5)*8,(rand()-0.5)*8]
    let c=Config(style:i%2==0 ? "regular":"clear",dark:i%2==1,rtl:i%2==0,enabled:true,scale:scale[i%4],bold:false,interactive:i%2==0,size:20+rand()*60,cx:95+rand()*90,cy:50+rand()*50,width:25+rand()*80,shape:shape,radius:12.625,affine:[1,0,0,1,0,0])
    w.appearance=NSAppearance(named:c.dark ? .darkAqua:.aqua)
    let host=NSHostingView(rootView:Probe(c:c));host.wantsLayer=true;w.contentView=host;w.makeKeyAndOrderFront(nil)
    host.layoutSubtreeIfNeeded();settle(0.14)
    let g=graph(host.layer!)
    let out:[String:Any]=["shape":shape,"radius":c.radius,"style":c.style,"dark":c.dark,"rtl":c.rtl,"scale":c.scale,"size":c.size,"width":c.width,"cx":c.cx,"cy":c.cy,"affine":c.affine,"active":app.isActive,"key":w.isKeyWindow,"graph":g]
    print(String(decoding:try! JSONSerialization.data(withJSONObject:out,options:[.sortedKeys]),as:UTF8.self));fflush(stdout)
   }
 }
}
MainActor.assumeIsolated{run()}


// Owned public mounted model-layer probe. Non-key window, no external capture.
import AppKit
import SwiftUI
import QuartzCore
import Metal
import Foundation
import CryptoKit
struct Item:Codable,Identifiable {
 var id:Int; var x:Double; var y:Double; var w:Double; var h:Double
 var style:Int=0; var tint:Int=0; var union:Int = -1
 var shape:Int=0; var angle:Double=0; var scale:Double=1
 var parent:Int?; var transition:Int?; var ns:Int?; var unionNS:Int?; var effectID:Int?; var interactive:Bool?
}
struct Stage:Codable { var name:String; var items:[Item]; var spacing:Double; var animated:Bool; var duration:Double?; var delay:Double?; var mode:Int?; var plateau:Double? }
enum Marker:TransactionKey{static let defaultValue=0}
extension Transaction {var marker:Int{get{self[Marker.self]}set{self[Marker.self]=newValue}}}
enum Counter:AnimationStateKey{static let defaultValue=0}
nonisolated(unsafe) var callbacks=[[String:Any]]()
nonisolated(unsafe) var seen=Set<String>()
struct Witness:CustomAnimation {
 let event:Int;let duration:Double;let plateau:Double?
 func animate<V:VectorArithmetic>(value:V,time:TimeInterval,context:inout AnimationContext<V>)->V? {
  let before=context.isLogicallyComplete
  context.state[Counter.self]+=1
  let p=time>=duration ? 1 : plateau ?? max(0,min(1,time/duration))
  var v=value;v.scale(by:p)
  if time>=duration{context.isLogicallyComplete=true}
  typealias Pair=AnimatablePair<CGFloat,CGFloat>
  typealias Quad=AnimatablePair<Pair,Pair>
  let q=value as? Quad
  let lanes=q.map{[Double($0.first.first),Double($0.first.second),Double($0.second.first),Double($0.second.second)]} ?? []
  let k="\(event) \(time) \(String(reflecting:V.self)) \(value.magnitudeSquared) \(lanes) \(before)"
  if seen.insert(k).inserted{
   callbacks.append(["kind":"animate","event":event,"time":time,"phase":p,"norm":value.magnitudeSquared,"outNorm":v.magnitudeSquared,"type":String(reflecting:V.self),"lanes":lanes,"logicalIn":before,"logicalOut":context.isLogicallyComplete,"count":context.state[Counter.self],"nil":time>duration])
  }
  return time>duration ? nil:v
 }
}
@MainActor final class Model:ObservableObject {
 @Published var stage:Stage
 init(_ s:Stage){stage=s}
}
struct Probe:View {
 @ObservedObject var m:Model
 let dark:Bool
 @Namespace var ns
 @Namespace var ns2
 func material(_ i:Item)->Glass {
  let base:Glass = i.style==2 ? .identity : i.style==1 ? .clear : .regular
  let glass = i.interactive == true ? base.interactive() : base
  if i.tint==1{return glass.tint(Color(.sRGB,red:1,green:0,blue:0,opacity:1))}
  if i.tint==2{return glass.tint(Color(.sRGB,red:0,green:0,blue:1,opacity:1))}
  if i.tint==3{return glass.tint(Color(.sRGB,red:1,green:0,blue:0,opacity:0))}
  return glass
 }
 @ViewBuilder func element(_ i:Item)->some View {
  let shape=AnyShape(i.shape==0 ? AnyShape(Capsule()) : i.shape==1 ? AnyShape(RoundedRectangle(cornerRadius:7)) : AnyShape(Circle()))
  let v=Color.clear.frame(width:i.w,height:i.h).glassEffect(material(i),in:shape)
   .glassEffectID(i.effectID ?? i.id,in:i.ns==1 ? ns2:ns)
  let t:GlassEffectTransition = i.transition==1 ? .materialize : i.transition==2 ? .identity : .matchedGeometry
  let q=v.glassEffectTransition(t)
  if i.union>=0 {q.glassEffectUnion(id:i.union,namespace:i.unionNS==1 ? ns2:ns)}
  else {q}
 }
 @ViewBuilder func container(_ parent:Int)->some View {
  GlassEffectContainer(spacing:m.stage.spacing) {
   ZStack(alignment:.topLeading) {
    ForEach(m.stage.items.filter{($0.parent ?? 0)==parent}) {i in
     element(i).rotationEffect(.degrees(i.angle)).scaleEffect(i.scale).offset(x:i.x,y:i.y)
    }
   }.frame(width:480,height:320,alignment:.topLeading)
  }
 }
 var body:some View {
  ZStack {
   Color(.sRGB,white:0.35,opacity:1)
   container(0)
   container(1)
  }.frame(width:480,height:320).environment(\.colorScheme,dark ? .dark:.light)
   .transaction {t in callbacks.append(["kind":"transaction","event":t.marker,"animation":t.animation != nil,"disabled":t.disablesAnimations,"stage":m.stage.name])}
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
final class WeakLayer { weak var value:CALayer?; let token:Int; init(_ value:CALayer,_ token:Int){self.value=value;self.token=token} }
var identities=[ObjectIdentifier:WeakLayer]()
var nextToken=0
func token(_ l:CALayer)->Int {
 let key=ObjectIdentifier(l)
 if let old=identities[key],old.value === l{return old.token}
 nextToken += 1;identities[key]=WeakLayer(l,nextToken);return nextToken
}
func graph(_ root:CALayer)->[[String:Any]]{
 var out=[[String:Any]]()
 func visit(_ l:CALayer,_ path:String){
  let filters=(l.filters ?? []).compactMap{f -> [String:Any]? in guard let o=f as? NSObject else{return nil};var inputs:[String:Any]=[:];for k in (o.value(forKey:"inputKeys") as? [String] ?? []).sorted(){inputs[k]=encode(o.value(forKey:k))};return ["type":encode(o.value(forKey:"type")),"inputs":inputs]}
  var extra:[String:Any]=[:]
  for k in ["smoothness","gaussianRadius","effectOffset","mergeElements","operation","mode","contentsOneValueDistance","contentsZeroValueDistance","gradientOvalization","hitTestsAsFill","effect","name","anchorPoint"] {
   if l.responds(to:NSSelectorFromString(k)){extra[k]=encode(l.value(forKey:k))}
  }
  out.append(["path":path,"token":token(l),"presentation":l.presentation().map(state) as Any? ?? NSNull(),"class":NSStringFromClass(type(of:l)),"model":state(l),"extra":extra,"filters":filters,"animations":(l.animationKeys() ?? []).compactMap{key -> [String:Any]? in guard let a=l.animation(forKey:key) else{return nil};return ["key":key,"animation":animation(a)]}])
  for (i,c) in (l.sublayers ?? []).enumerated(){visit(c,path+"/"+String(i))}
 }
 visit(root,"0");return out
}

func emit(_ v:[String:Any]){print(String(data:try! JSONSerialization.data(withJSONObject:v,options:[.sortedKeys]),encoding:.utf8)!);fflush(stdout)}
@MainActor func run() throws {
 let args=CommandLine.arguments,dark=args[1]=="dark"
 let stages=try JSONDecoder().decode([Stage].self,from:Data(contentsOf:URL(fileURLWithPath:args[2])))
 precondition(MTLCreateSystemDefaultDevice()?.name=="Apple M2")
 let app=NSApplication.shared;app.setActivationPolicy(.prohibited)
 let w=NSWindow(contentRect:NSRect(x:0,y:0,width:480,height:320),styleMask:[.borderless],backing:.buffered,defer:false)
 w.isReleasedWhenClosed=false;w.hasShadow=false;w.colorSpace = .sRGB
 w.appearance=NSAppearance(named:dark ? .darkAqua:.aqua)
 let m=Model(stages[0]),host=NSHostingView(rootView:Probe(m:m,dark:dark))
 host.wantsLayer=true;w.contentView=host;if let r=NSScreen.main?.visibleFrame{w.setFrameOrigin(NSPoint(x:r.minX+8,y:r.minY+8))}
 // Do not activate, raise above other applications, or infer unobstructed pixels.
 w.orderFront(nil)
 defer{w.orderOut(nil)}
 func settle(_ t:Double){CATransaction.flush();RunLoop.current.run(until:Date().addingTimeInterval(t))}
 settle(0.8)
 for (index,s) in stages.enumerated() {
  let start=CACurrentMediaTime()
  if index>0 {
   let d=s.duration ?? 0.48
   var tx=Transaction(animation:s.animated ? (s.mode==1 ? Animation(Witness(event:index,duration:d,plateau:s.plateau)) : s.mode==2 ? .spring(response:d,dampingFraction:0.75) : .linear(duration:d)) : nil)
   tx.marker=index;tx.disablesAnimations = !s.animated
   tx.addAnimationCompletion(criteria:.logicallyComplete){callbacks.append(["kind":"completion","event":index,"criteria":"logical"])}
   tx.addAnimationCompletion(criteria:.removed){callbacks.append(["kind":"completion","event":index,"criteria":"removed"])}
   withTransaction(tx){m.stage=s}
  }
  let times:[Double] = s.animated ? [0.04,0.09,0.15,0.23,0.32,0.42,0.55,0.8,1.0].filter{$0 <= (s.delay ?? 1.2)} : [0.12,0.24]
  for j in times.indices {
   let t=times[j]
   let delay=t-(CACurrentMediaTime()-start);if delay>0{settle(delay)}
   let g=graph(host.layer!);let cb=callbacks;callbacks=[];seen=[]
   emit(["callbacks":cb,"active":app.isActive,"visible":w.isVisible,"stage":index,"name":s.name,"frame":j,"elapsed":CACurrentMediaTime()-start,"scheme":dark ? "dark":"light","nonKey": !w.isKeyWindow,"withinVisibleFrame":w.screen?.visibleFrame.contains(w.frame) ?? false,"graph":g])
  }
 }
}
try MainActor.assumeIsolated{try run()}

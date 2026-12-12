import AppKit
import SwiftUI
import QuartzCore
import Metal

@MainActor final class Model: ObservableObject {
 @Published var selection=0
 @Published var value=0.25
 @Published var clicks=0
}
struct Probe: View {
 @ObservedObject var m:Model
 let kind:String
 let dark:Bool
 let disabled:Bool
 let width:CGFloat
 let size:ControlSize
 let rtl:Bool
 @ViewBuilder var control:some View {
  if kind=="segment" {
   Picker("",selection:$m.selection){Text("One").tag(0);Text("Two").tag(1);Text("Three").tag(2)}.pickerStyle(.segmented).labelsHidden().frame(width:240)
  } else if kind=="slider" {
   Slider(value:$m.value,in:0...1).labelsHidden().frame(width:width).controlSize(size)
  } else if kind=="menu" {
   Menu("Choose"){Button("One"){m.selection=0;m.clicks+=1};Button("Two"){m.selection=1;m.clicks+=1};Button("Three"){m.selection=2;m.clicks+=1}}.menuStyle(.button).frame(width:120)
  } else if kind=="clear" {
   Button("Control"){m.clicks+=1}.buttonStyle(.glass(.clear)).frame(width:240)
  } else if kind=="prominent" {
   Button("Control"){m.clicks+=1}.buttonStyle(.glassProminent).frame(width:240)
  } else {
   Button("Control"){m.clicks+=1}.buttonStyle(.glass).frame(width:240)
  }
 }
 var body:some View {ZStack{Color.gray;control.disabled(disabled)}.frame(width:340,height:180).environment(\.colorScheme,dark ? .dark:.light).environment(\.layoutDirection,rtl ? .rightToLeft:.leftToRight)}
}
func encode(_ o:Any?)->Any {
 if let v=o as? NSNumber{return v.doubleValue.isFinite ? v : String(describing:v)}
 if let v=o,CFGetTypeID(v as CFTypeRef)==CGColor.typeID {let c=v as! CGColor;return ["components":c.components ?? [],"space":c.colorSpace?.name.map{String($0)} ?? "unknown"] as [String:Any]}
 if let v=o as? NSValue {
  let t=String(cString:v.objCType)
  if t=="{CAColorMatrix=ffffffffffffffffffff}"{var a=[UInt8](repeating:0,count:80);a.withUnsafeMutableBytes{v.getValue($0.baseAddress!,size:80)};return a.map{String(format:"%02x",$0)}.joined()}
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
@MainActor func run(){
 let args=CommandLine.arguments,dark=args[1]=="dark",sizeIndex=Int(args[2])!,width=CGFloat(Double(args[3])!),rtl=args[4]=="rtl"
 let sizes:[ControlSize]=[.mini,.small,.regular,.large]
 let app=NSApplication.shared,previous=NSWorkspace.shared.frontmostApplication
 app.setActivationPolicy(.regular)
 let screen=NSScreen.main!,f=screen.visibleFrame
 precondition(screen.backingScaleFactor==2 && MTLCreateSystemDefaultDevice()?.name=="Apple M2")
 let w=NSWindow(contentRect:NSRect(x:f.midX-170,y:f.midY-90,width:340,height:180),styleMask:[.titled,.closable],backing:.buffered,defer:false)
 w.isReleasedWhenClosed=false;w.appearance=NSAppearance(named:dark ? .darkAqua:.aqua)
 defer{w.orderOut(nil);w.close();if let previous,previous.processIdentifier != ProcessInfo.processInfo.processIdentifier{_=previous.activate(options:[])}}
 let m=Model(),host=NSHostingView(rootView:Probe(m:m,kind:"slider",dark:dark,disabled:false,width:width,size:sizes[sizeIndex],rtl:rtl));w.contentView=host;host.wantsLayer=true
 w.makeKeyAndOrderFront(nil);app.activate();w.makeKeyAndOrderFront(nil)
 func settle(_ t:Double){CATransaction.flush();RunLoop.current.run(until:Date().addingTimeInterval(t))}
 settle(0.8);w.makeKeyAndOrderFront(nil);settle(0.3)
 precondition(w.isKeyWindow && app.isActive)
 func find(_ v:NSView)->NSSlider?{if let s=v as? NSSlider{return s};for sub in v.subviews{if let s=find(sub){return s}};return nil}
 let slider=find(host)!,cell=slider.cell as! NSSliderCell
 emit(["kind":"header","os":ProcessInfo.processInfo.operatingSystemVersionString,"device":MTLCreateSystemDefaultDevice()!.name,"width":width,"sizeIndex":sizeIndex,"rtl":rtl,"dark":dark,"scale":w.backingScaleFactor,"frame":rect(slider.bounds)])
 var seq=0
 func cap(_ label:String,_ start:Double,_ point:CGPoint,_ accepted:Bool){
  seq+=1
  let g=graph(slider.layer!)
  emit(["kind":"sample","sequence":seq,"stage":label,"elapsed":ProcessInfo.processInfo.systemUptime-start,"now":CACurrentMediaTime(),"value":m.value,"native":slider.doubleValue,"point":[point.x,point.y],"accepted":accepted,"key":w.isKeyWindow,"active":app.isActive,"knob":rect(cell.knobRect(flipped:slider.isFlipped)),"bar":rect(cell.barRect(flipped:slider.isFlipped)),"graph":g])
 }
 func sample(_ label:String,_ point:CGPoint,_ count:Int,_ action:()->Bool){
  let t=ProcessInfo.processInfo.systemUptime;let ok=action();cap(label,t,point,ok)
  for i in 0..<count{let left=Double(i+1)/60-(ProcessInfo.processInfo.systemUptime-t);if left>0{settle(left)};cap(label,t,point,ok)}
 }
 let initial=0.5
 m.value=initial;settle(0.65)
 let b=cell.knobRect(flipped:slider.isFlipped),grab=CGPoint(x:b.midX,y:b.midY)
 sample("baseline-0.5",grab,0){true}
 sample("press-0.5",grab,30){cell.startTracking(at:grab,in:slider)}
 let R:[CGFloat]=[16,18,20,24],rest=R[sizeIndex],offset=grab.x-width/2
 var prev=grab
 let values:[Double]=[0,0.0001,0.001,0.002,0.005,0.006,0.011,0.019,0.02,0.0201,0.025,0.05,0.5,0.95,0.975,0.9799,0.98,0.981,0.989,0.994,0.995,0.998,0.999,0.9999,1]
 for v in values {
  let physical=rtl ? 1-v:v
  let point=CGPoint(x:offset+0.625*rest+(width-1.25*rest)*physical,y:grab.y)
  let t=ProcessInfo.processInfo.systemUptime,ok=cell.continueTracking(last:prev,current:point,in:slider)
  cap("move-\(v)",t,point,ok);settle(0.08);cap("move-\(v)",t,point,ok);settle(0.08);cap("move-\(v)",t,point,ok)
  prev=point
 }
 sample("release-0.5",prev,27){cell.stopTracking(last:prev,current:prev,in:slider,mouseIsUp:true);return true}
 emit(["kind":"done","samples":seq])
}
MainActor.assumeIsolated{run()}

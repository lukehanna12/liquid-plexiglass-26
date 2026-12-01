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
 @ViewBuilder var control:some View {
  if kind=="segment" {
   Picker("",selection:$m.selection){Text("One").tag(0);Text("Two").tag(1);Text("Three").tag(2)}.pickerStyle(.segmented).labelsHidden().frame(width:240)
  } else if kind=="slider" {
   Slider(value:$m.value,in:0...1).labelsHidden().frame(width:240)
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
 var body:some View {ZStack{Color.gray;control.disabled(disabled)}.frame(width:340,height:180).environment(\.colorScheme,dark ? .dark:.light)}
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
func state(_ l:CALayer)->[String:Any]{["bounds":rect(l.bounds),"position":[l.position.x,l.position.y],"opacity":l.opacity,"radius":l.cornerRadius,"transform":transform(l.transform),"hidden":l.isHidden,"background":encode(l.backgroundColor),"shadowColor":encode(l.shadowColor),"shadowRadius":l.shadowRadius,"shadowOpacity":l.shadowOpacity,"shadowOffset":[l.shadowOffset.width,l.shadowOffset.height],"borderWidth":l.borderWidth,"borderColor":encode(l.borderColor),"contents":encode(l.contents)]}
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
 let args=CommandLine.arguments,kind=args[1],dark=args.contains("dark"),disabled=args.contains("disabled")
 precondition(MTLCreateSystemDefaultDevice()?.name=="Apple M2")
 let app=NSApplication.shared;app.setActivationPolicy(.regular)
 let w=NSWindow(contentRect:NSRect(x:100,y:100,width:340,height:180),styleMask:[.titled],backing:.buffered,defer:false)
 w.isReleasedWhenClosed=false;w.appearance=NSAppearance(named:dark ? .darkAqua:.aqua)
 let m=Model(),host=NSHostingView(rootView:Probe(m:m,kind:kind,dark:dark,disabled:disabled));w.contentView=host;host.wantsLayer=true
 w.makeKeyAndOrderFront(nil);app.activate(ignoringOtherApps:true);NSRunningApplication.current.activate(options:[.activateAllWindows,.activateIgnoringOtherApps]);w.makeKeyAndOrderFront(nil)
 func settle(_ t:Double){CATransaction.flush();RunLoop.current.run(until:Date().addingTimeInterval(t))}
 func cap(_ stage:String,_ start:Double){emit(["stage":stage,"elapsed":ProcessInfo.processInfo.systemUptime-start,"kind":kind,"scheme":dark ? "dark":"light","disabled":disabled,"key":w.isKeyWindow,"appActive":app.isActive,"selection":m.selection,"value":m.value,"clicks":m.clicks,"graph":graph(host.layer!),"windows":app.windows.map{["class":NSStringFromClass(type(of:$0)),"frame":rect($0.frame),"visible":$0.isVisible,"alpha":$0.alphaValue,"graph":$0 === w ? [] : ($0.contentView?.superview?.layer.map(graph) ?? $0.contentView?.layer.map(graph) ?? [])] as [String:Any]}])}
 func event(_ type:NSEvent.EventType,_ x:Double,_ y:Double){
  let e=NSEvent.mouseEvent(with:type,location:NSPoint(x:x,y:y),modifierFlags:[],timestamp:ProcessInfo.processInfo.systemUptime,windowNumber:w.windowNumber,context:nil,eventNumber:1,clickCount:1,pressure:type == .leftMouseUp ? 0:1)!
  w.sendEvent(e)
 }
 func series(_ label:String,_ f:()->Void){
  let start=ProcessInfo.processInfo.systemUptime;f();cap(label,start)
  for t in [0.004,0.008,0.016,0.016,0.032,0.064,0.128,0.256]{settle(t);cap(label,start)}
 }
 settle(3);w.makeKeyAndOrderFront(nil);settle(0.25);precondition(w.isKeyWindow && app.isActive)
 cap("baseline",ProcessInfo.processInfo.systemUptime)
 // Render only the owned control, never capture another window or the screen.
 guard let layer=host.layer,let device=MTLCreateSystemDefaultDevice(),let queue=device.makeCommandQueue() else {fatalError("renderer")}
 func save(_ name:String,_ root:CALayer) {
  let bounds=root.bounds,scale=2
  let width=Int(bounds.width)*scale,height=Int(bounds.height)*scale
  let desc=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.bgra8Unorm,width:width,height:height,mipmapped:false)
  desc.storageMode = .shared;desc.usage=[.renderTarget,.shaderRead]
  let texture=device.makeTexture(descriptor:desc)!
  let renderer=CARenderer(mtlTexture:texture,options:[kCARendererColorSpace:CGColorSpace(name:CGColorSpace.sRGB)!,kCARendererMetalCommandQueue:queue])
  renderer.layer=root;renderer.bounds=bounds;renderer.beginFrame(atTime:CACurrentMediaTime(),timeStamp:nil);renderer.addUpdate(bounds);renderer.render();renderer.endFrame()
  let sync=queue.makeCommandBuffer()!;sync.commit();sync.waitUntilCompleted()
  var bytes=[UInt8](repeating:0,count:width*height*4)
  bytes.withUnsafeMutableBytes{texture.getBytes($0.baseAddress!,bytesPerRow:width*4,from:MTLRegionMake2D(0,0,width,height),mipmapLevel:0)}
  try! Data(bytes).write(to:URL(fileURLWithPath:CommandLine.arguments.last!+"."+name+".bgra"))
  emit(["capture":name,"size":[width,height],"bounds":rect(bounds)])
 }
 save("full",layer)
 if let rep=host.bitmapImageRepForCachingDisplay(in:host.bounds){
  host.cacheDisplay(in:host.bounds,to:rep)
  if let data=rep.representation(using:.png,properties:[:]){try! data.write(to:URL(fileURLWithPath:CommandLine.arguments.last!+".png"))}
 }
 w.orderOut(nil)
}
MainActor.assumeIsolated{run()}

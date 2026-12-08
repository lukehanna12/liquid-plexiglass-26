import AppKit
import SwiftUI
import QuartzCore
import Metal

struct Probe: View {
 let clear: Bool
 let dark: Bool
 let size: CGSize
 let tint: Bool
 let interactive: Bool
 let gray: Double
 var body: some View {
  ZStack {
   Color(white:gray)
   Text("Control").frame(width:size.width,height:size.height).glassEffect((tint ? (clear ? Glass.clear : Glass.regular).tint(.red.opacity(0.4)) : (clear ? Glass.clear : Glass.regular)).interactive(interactive), in: .capsule)
  }.frame(width:340,height:160).environment(\.colorScheme,dark ? .dark:.light)
 }
}
func layers(_ l:CALayer)->[CALayer]{[l]+(l.sublayers ?? []).flatMap(layers)}
func encode(_ o:Any?)->Any {
 if let v=o as? NSNumber {return v}
 if let v=o, CFGetTypeID(v as CFTypeRef)==CGColor.typeID {
  let c=v as! CGColor
  return ["components":c.components ?? [],"space":c.colorSpace?.name.map {String($0)} ?? "unknown"] as [String:Any]
 }
 if let v=o as? NSValue {
  let t=String(cString:v.objCType)
  if t=="{CAColorMatrix=ffffffffffffffffffff}" {
   var a=[UInt8](repeating:0,count:80);a.withUnsafeMutableBytes{v.getValue($0.baseAddress!,size:80)}
   return a.map{String(format:"%02x",$0)}.joined()
  }
  return t
 }
 if let v=o as? String{return v}
 return o == nil ? NSNull() : String(describing:type(of:o!)) as Any
}
func snapshot(_ layer:CALayer)->[[String:Any]] {
 layers(layer).filter{l in !(l.filters ?? []).isEmpty || NSStringFromClass(type(of:l)).contains("SDF") || NSStringFromClass(type(of:l)).contains("Backdrop")}.map{l in
  let filters=(l.filters ?? []).compactMap{f -> [String:Any]? in
   guard let o=f as? NSObject else{return nil}
   var v:[String:Any]=[:]
   for k in (o.value(forKey:"inputKeys") as? [String] ?? []).sorted(){v[k]=encode(o.value(forKey:k))}
   return ["type":encode(o.value(forKey:"type")),"inputs":v]
  }
  return ["class":NSStringFromClass(type(of:l)),"opacity":l.opacity,"presentationOpacity":l.presentation()?.opacity ?? l.opacity,"hidden":l.isHidden,"filters":filters,"animations":l.animationKeys() ?? []]
 }
}
func emit(_ v:[String:Any]){let d=try! JSONSerialization.data(withJSONObject:v,options:[.sortedKeys]);let h=FileHandle(forWritingAtPath:CommandLine.arguments.last!)!;h.seekToEndOfFile();h.write(d);h.write(Data([10]));try! h.close()}


@MainActor final class Model:ObservableObject {
 @Published var rgb:[Double]=[0.5,0.5,0.5]
 @Published var width:Double=240
 @Published var height:Double=48
 @Published var clear=false
 @Published var tint=false
 @Published var interactive=false
}
struct MaterialView:View {
 @ObservedObject var model:Model
 var body:some View {
  ZStack {
   Color(red:model.rgb[0],green:model.rgb[1],blue:model.rgb[2])
   Text("Owned material").frame(width:model.width,height:model.height)
    .glassEffect((model.tint ? (model.clear ? Glass.clear : Glass.regular).tint(.red.opacity(0.4)) : (model.clear ? Glass.clear : Glass.regular)).interactive(model.interactive),in:.capsule)
  }.frame(width:340,height:180)
 }
}
@MainActor func run() async {
 let app=NSApplication.shared, previous=NSWorkspace.shared.frontmostApplication
 let args=CommandLine.arguments, held=args.contains("held"), dark = !args.contains("light")
 let screen=NSScreen.main!
 guard screen.backingScaleFactor==2 else {emit(["kind":"rejected","reason":"not 2x"]);return}
 let f=screen.visibleFrame
 let w=NSWindow(contentRect:NSRect(x:f.midX-170,y:f.midY-90,width:340,height:180),styleMask:[.titled,.closable],backing:.buffered,defer:false)
 w.isReleasedWhenClosed=false;w.title="LP26 | Owned appearance probe"
 w.appearance=NSAppearance(named:dark ? .darkAqua:.aqua)
 let model=Model(),host=NSHostingView(rootView:MaterialView(model:model))
 w.contentView=host;host.wantsLayer=true
 let other=NSWindow(contentRect:NSRect(x:f.minX+15,y:f.minY+40,width:120,height:90),styleMask:[.titled,.closable],backing:.buffered,defer:false)
 other.isReleasedWhenClosed=false;other.title="LP26 | Owned main-window control"
 defer {other.orderOut(nil);other.close();w.orderOut(nil);w.close();if let p=previous,p.processIdentifier != ProcessInfo.processInfo.processIdentifier {_=p.activate(options:[])}}
 func state()->[String:Any]{
  ["active":app.isActive,"frontmost":NSWorkspace.shared.frontmostApplication?.processIdentifier==ProcessInfo.processInfo.processIdentifier,"key":w.isKeyWindow,"main":w.isMainWindow,"visible":w.isVisible,"occlusionVisible":w.occlusionState.contains(.visible),"scale":w.backingScaleFactor,"scheme":host.effectiveAppearance.bestMatch(from:[.darkAqua,.aqua]) == .darkAqua ? "dark":"light"]
 }
 func settle(_ t:Double) async {CATransaction.flush();try? await Task.sleep(nanoseconds:UInt64(t*1e9))}
 func cap(_ id:String,_ phase:String,_ t:Double){
  emit(["kind":"sample","id":id,"phase":phase,"time":ProcessInfo.processInfo.systemUptime,"elapsed":ProcessInfo.processInfo.systemUptime-t,"state":state(),"rgb":model.rgb,"size":[model.width,model.height],"clear":model.clear,"tint":model.tint,"interactive":model.interactive,"graph":snapshot(host.layer!)])
 }
 w.makeKeyAndOrderFront(nil);app.activate();await settle(0.7);w.makeKeyAndOrderFront(nil);await settle(0.4)
 emit(["kind":"setup","state":state(),"build":ProcessInfo.processInfo.operatingSystemVersionString,"device":MTLCreateSystemDefaultDevice()?.name ?? "none","held":held])
 guard app.isActive,w.isKeyWindow,w.isMainWindow,w.isVisible,w.occlusionState.contains(.visible) else {emit(["kind":"rejected","reason":"initial state"]);return}
 let samples:[(String,[Double],Double,Bool,Bool,Bool)] = held ? [
  ("h-gray-0625",[0.0625,0.0625,0.0625],31,false,false,false),
  ("h-gray-28125",[0.28125,0.28125,0.28125],52,false,false,false),
  ("h-gray-5625",[0.5625,0.5625,0.5625],63,false,false,false),
  ("h-gray-84375",[0.84375,0.84375,0.84375],48,false,false,false),
  ("h-large-red",[1,0,0],65,false,false,false),
  ("h-large-white",[1,1,1],92,false,true,true),
  ("h-large-blue",[0,0,1],80,false,false,false),
  ("h-mixed-a",[0.125,0.375,0.875],52,false,false,false),
  ("h-mixed-b",[0.875,0.375,0.125],52,false,false,false),
  ("h-clear-color",[0.5,0.75,0.25],52,true,false,false),
  ("h-clear-large",[1,0,1],112,true,true,true),
  ("h-clear-dark",[0,0,0],25,true,false,false),
 ] : [
  ("d-gray-0",[0,0,0],48,false,false,false),
  ("d-gray-125",[0.125,0.125,0.125],48,false,false,false),
  ("d-gray-25",[0.25,0.25,0.25],48,false,false,false),
  ("d-gray-50",[0.5,0.5,0.5],48,false,false,false),
  ("d-gray-75",[0.75,0.75,0.75],48,false,false,false),
  ("d-gray-100",[1,1,1],48,false,false,false),
  ("d-large-black",[0,0,0],64.5,false,false,false),
  ("d-large-yellow",[1,1,0],80,false,false,false),
  ("d-large-white",[1,1,1],112,false,false,false),
  ("d-red",[1,0,0],48,false,false,false),
  ("d-green",[0,1,0],48,false,false,false),
  ("d-blue",[0,0,1],48,false,false,false),
  ("d-clear-black",[0,0,0],48,true,false,false),
  ("d-clear-white",[1,1,1],48,true,true,true),
  ("d-clear-green",[0,1,0],64.5,true,false,false),
 ]
 // Remount each original source and independent effect. No inferred solver time.
 for (id,rgb,d,clear,tint,interactive) in (args.contains("reverse") ? Array(samples.reversed()):samples) {
  let m=Model();m.rgb=rgb;m.width=held ? 160:240;m.height=d;m.clear=clear;m.tint=tint;m.interactive=interactive
  let h=NSHostingView(rootView:MaterialView(model:m));h.wantsLayer=true;w.contentView=h
  let t=ProcessInfo.processInfo.systemUptime
  func read(_ phase:String){
   var s=state();s["scheme"]=h.effectiveAppearance.bestMatch(from:[.darkAqua,.aqua]) == .darkAqua ? "dark":"light"
   emit(["kind":"sample","id":id,"phase":phase,"time":ProcessInfo.processInfo.systemUptime,"elapsed":ProcessInfo.processInfo.systemUptime-t,"state":s,"rgb":m.rgb,"size":[m.width,m.height],"clear":m.clear,"tint":m.tint,"interactive":m.interactive,"graph":snapshot(h.layer!)])
  }
  await settle(0.2);read("early");await settle(1.1);read("late");await settle(1.0);read("repeat")
 }
 emit(["kind":"done","state":state()])
}
MainActor.assumeIsolated {
 let app=NSApplication.shared;app.setActivationPolicy(.regular)
 Task { @MainActor in await run();app.terminate(nil) }
 app.run()
}


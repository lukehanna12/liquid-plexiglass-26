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
 let levels=held ? [0.0625,0.28125,0.5625,0.84375] : [0.0,0.125,0.25,0.5,0.75,1.0]
 let colors=held ? [[0.125,0.375,0.875],[0.875,0.375,0.125],[0.5,0.75,0.25]] : [[1.0,0,0],[0,1,0],[0,0,1],[1,1,0]]
 for clear in [false,true] {
  model.clear=clear;model.tint=false;model.interactive=false
  model.width=held ? 160:240;model.height=held ? 52:48
  for (i,rgb) in (levels.map{[$0,$0,$0]}+colors).enumerated() {
   let id="source-\(clear)-\(i)",t=ProcessInfo.processInfo.systemUptime
   model.rgb=rgb;cap(id,"immediate",t);await settle(0.04);cap(id,"early",t);await settle(0.9);cap(id,"settled",t)
  }
  model.rgb=[0.5,0.5,0.5]
  for d in (held ? [32.0,63,65,92] : [24.0,48,64,64.5,80,112]) {
   let id="size-\(clear)-\(d)",t=ProcessInfo.processInfo.systemUptime
   model.height=d;cap(id,"immediate",t);await settle(0.9);cap(id,"settled",t)
  }
  model.height=held ? 52:48
  for tint in [false,true] {for interactive in [false,true]{
   let id="style-\(clear)-\(tint)-\(interactive)",t=ProcessInfo.processInfo.systemUptime
   model.tint=tint;model.interactive=interactive;await settle(0.9);cap(id,"settled",t)
  }}
  model.tint=false;model.interactive=false;await settle(0.9)
  let t=ProcessInfo.processInfo.systemUptime
  other.makeKeyAndOrderFront(nil);cap("inactive-\(clear)","immediate",t);await settle(0.03);cap("inactive-\(clear)","early",t);await settle(0.3);cap("inactive-\(clear)","settled",t)
  let u=ProcessInfo.processInfo.systemUptime
  other.orderOut(nil);w.makeKeyAndOrderFront(nil);cap("return-\(clear)","immediate",u);await settle(0.03);cap("return-\(clear)","early",u);await settle(0.9);cap("return-\(clear)","settled",u)
 }
 emit(["kind":"done","state":state()])
}
MainActor.assumeIsolated {
 let app=NSApplication.shared;app.setActivationPolicy(.regular)
 Task { @MainActor in await run();app.terminate(nil) }
 app.run()
}


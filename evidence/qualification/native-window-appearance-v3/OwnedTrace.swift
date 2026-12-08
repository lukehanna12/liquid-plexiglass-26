import AppKit
import SwiftUI
import QuartzCore
import Metal
@inline(never) @_cdecl("lp26_owned_activation_marker")
public func lp26_owned_activation_marker(_ index:Int32) { print("LP26_MARKER",index);fflush(stdout) }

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
   Color(.sRGB,red:model.rgb[0],green:model.rgb[1],blue:model.rgb[2],opacity:1)
   Text("Owned material").frame(width:model.width,height:model.height)
    .glassEffect((model.tint ? (model.clear ? Glass.clear : Glass.regular).tint(.red.opacity(0.4)) : (model.clear ? Glass.clear : Glass.regular)).interactive(model.interactive),in:.capsule)
  }.frame(width:340,height:180)
 }
}
@MainActor func run() async {
 let gate=CommandLine.arguments.last!+".ready"
 for _ in 0..<200 {if FileManager.default.fileExists(atPath:gate){break};try? await Task.sleep(nanoseconds:100_000_000)}
 guard FileManager.default.fileExists(atPath:gate) else {emit(["kind":"rejected","reason":"observer gate timeout"]);return}
 lp26_owned_activation_marker(0)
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
  ["active":app.isActive,"frontmost":NSWorkspace.shared.frontmostApplication?.processIdentifier==ProcessInfo.processInfo.processIdentifier,"key":w.isKeyWindow,"main":w.isMainWindow,"visible":w.isVisible,"occlusionVisible":w.occlusionState.contains(.visible),"scale":w.backingScaleFactor,"firstResponderClass":w.firstResponder.map{String(describing:type(of:$0))} ?? "none","scheme":host.effectiveAppearance.bestMatch(from:[.darkAqua,.aqua]) == .darkAqua ? "dark":"light"]
 }
 func settle(_ t:Double) async {CATransaction.flush();try? await Task.sleep(nanoseconds:UInt64(t*1e9))}
 func cap(_ id:String,_ phase:String,_ t:Double){
  emit(["kind":"sample","id":id,"phase":phase,"time":ProcessInfo.processInfo.systemUptime,"elapsed":ProcessInfo.processInfo.systemUptime-t,"state":state(),"rgb":model.rgb,"size":[model.width,model.height],"clear":model.clear,"tint":model.tint,"interactive":model.interactive,"graph":snapshot(host.layer!)])
 }
 w.makeKeyAndOrderFront(nil);app.activate();await settle(0.7);w.makeKeyAndOrderFront(nil);await settle(0.4)
 emit(["kind":"setup","state":state(),"build":ProcessInfo.processInfo.operatingSystemVersionString,"device":MTLCreateSystemDefaultDevice()?.name ?? "none","held":held])
 guard app.isActive,w.isKeyWindow,w.isMainWindow,w.isVisible,w.occlusionState.contains(.visible) else {emit(["kind":"rejected","reason":"initial state"]);return}
 let samples = [[0.5,0.5,0.5], [0.125,0.375,0.875], [0.875,0.375,0.125], [0,0,1]]
 for (index,rgb) in samples.enumerated() {
  lp26_owned_activation_marker(Int32(index*10+1))
  let id="case-\(index)"
  let m=Model();m.rgb=rgb;m.width=held ? 160:240;m.height=held ? 52:48
  let h=NSHostingView(rootView:MaterialView(model:m));h.wantsLayer=true;w.contentView=h
  var t=ProcessInfo.processInfo.systemUptime
  func read(_ phase:String){
   var s=state();s["scheme"]=h.effectiveAppearance.bestMatch(from:[.darkAqua,.aqua]) == .darkAqua ? "dark":"light"
   emit(["kind":"sample","index":index,"id":id,"phase":phase,"time":ProcessInfo.processInfo.systemUptime,"elapsed":ProcessInfo.processInfo.systemUptime-t,"state":s,"rgb":m.rgb,"size":[m.width,m.height],"clear":m.clear,"tint":m.tint,"interactive":m.interactive,"graph":snapshot(h.layer!)])
  }
  await settle(0.15);read("mount-early");await settle(1.5);read("mount-late")
  await settle(0.65);read("mount-repeat")
  t=ProcessInfo.processInfo.systemUptime
  lp26_owned_activation_marker(Int32(index*10+2));other.makeKeyAndOrderFront(nil);read("inactive-immediate");await settle(0.04);read("inactive-early");await settle(0.5);read("inactive-late")
  t=ProcessInfo.processInfo.systemUptime
  lp26_owned_activation_marker(Int32(index*10+3));other.orderOut(nil);w.makeKeyAndOrderFront(nil);read("return-immediate");await settle(0.04);read("return-early");await settle(0.55);read("return-late")
 }
 emit(["kind":"done","state":state()]);lp26_owned_activation_marker(99)
}
MainActor.assumeIsolated {
 let app=NSApplication.shared;app.setActivationPolicy(.regular)
 Task { @MainActor in await run();app.terminate(nil) }
 app.run()
}


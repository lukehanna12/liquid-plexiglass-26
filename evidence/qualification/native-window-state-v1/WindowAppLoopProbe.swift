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

@MainActor final class KeyPanel:NSPanel {
 override var canBecomeKey:Bool {true}
 override var canBecomeMain:Bool {false}
}
@MainActor func run() async {
 let app=NSApplication.shared
 let previous=NSWorkspace.shared.frontmostApplication
 let args=CommandLine.arguments
 let held=args.contains("held"), appkit=args.contains("appkit"), clear=args.contains("clear"),dark = !args.contains("light")
 let size=CGSize(width:held ? 160:240,height:held ? 72:48)
 let gray=held ? 0.625:0.5
 let screen=NSScreen.main!
 let f=screen.visibleFrame
 guard screen.backingScaleFactor==2 else {emit(["kind":"rejected","reason":"not 2x"]);app.terminate(nil);return}
 let pos=CGPoint(x:f.minX+20,y:f.minY+40)
 let w=NSWindow(contentRect:NSRect(origin:pos,size:CGSize(width:340,height:180)),styleMask:[.titled,.closable],backing:.buffered,defer:false)
 let other=NSWindow(contentRect:NSRect(x:pos.x+365,y:pos.y,width:130,height:100),styleMask:[.titled,.closable],backing:.buffered,defer:false)
 let panel=KeyPanel(contentRect:NSRect(x:pos.x+365,y:pos.y+140,width:130,height:80),styleMask:[.titled,.utilityWindow],backing:.buffered,defer:false)
 for a in [w,other,panel]{a.isReleasedWhenClosed=false;a.title="LP26 | Owned state probe"}
 w.appearance=NSAppearance(named:dark ? .darkAqua:.aqua)
 let host:NSView
 if appkit {
  let outer=NSView(frame:NSRect(x:0,y:0,width:340,height:180));outer.wantsLayer=true;outer.layer?.backgroundColor=NSColor(white:gray,alpha:1).cgColor
  let g=NSGlassEffectView(frame:NSRect(x:(340-size.width)/2,y:(180-size.height)/2,width:size.width,height:size.height));g.style=clear ? .clear:.regular;g.cornerRadius=size.height/2;outer.addSubview(g);host=outer
 } else {
  // Scheme is set by the actual owned window, not an independent requested override.
  struct Content:View {
   let size:CGSize;let gray:Double;let clear:Bool
   var body:some View {ZStack{Color(white:gray);Text("Owned state").frame(width:size.width,height:size.height).glassEffect(clear ? .clear:.regular,in:.capsule)}.frame(width:340,height:180)}
  }
  host=NSHostingView(rootView:Content(size:size,gray:gray,clear:clear))
 }
 w.contentView=host;host.wantsLayer=true
 let field=NSTextField(string:"Owned focus");field.frame=NSRect(x:10,y:5,width:100,height:22);host.addSubview(field)
 var stage="setup",seq=0
 func state()->[String:Any]{
  ["active":app.isActive,"frontmost":NSWorkspace.shared.frontmostApplication?.processIdentifier==ProcessInfo.processInfo.processIdentifier,"key":w.isKeyWindow,"main":w.isMainWindow,"panelKey":panel.isKeyWindow,"otherKey":other.isKeyWindow,"visible":w.isVisible,"occlusionVisible":w.occlusionState.contains(.visible),"scale":w.backingScaleFactor,"scheme":host.effectiveAppearance.bestMatch(from:[.darkAqua,.aqua]) == .darkAqua ? "dark":"light","focus":w.firstResponder===host ? "host":(w.firstResponder===field || field.currentEditor() === w.firstResponder ? "field":"other")]
 }
 let names:[Notification.Name]=[NSWindow.didBecomeKeyNotification,NSWindow.didResignKeyNotification,NSWindow.didBecomeMainNotification,NSWindow.didResignMainNotification,NSApplication.didBecomeActiveNotification,NSApplication.didResignActiveNotification,NSApplication.didHideNotification,NSApplication.didUnhideNotification]
 var tokens:[NSObjectProtocol]=[]
 for n in names{
  tokens.append(NotificationCenter.default.addObserver(forName:n,object:nil,queue:nil){ note in
   MainActor.assumeIsolated{
    let label=note.object as AnyObject? === w ? "target":note.object as AnyObject? === panel ? "panel":note.object as AnyObject? === other ? "other":note.object as AnyObject? === app ? "app":"unknown"
    if label=="unknown"{return}
    seq+=1;emit(["kind":"notification","stage":stage,"seq":seq,"name":n.rawValue,"owner":label,"time":ProcessInfo.processInfo.systemUptime,"state":state()])
   }
  })
 }
 func settle(_ t:Double) async {CATransaction.flush();try? await Task.sleep(nanoseconds:UInt64(t*1_000_000_000))}
 func cap(_ phase:String,_ start:Double){
  // Model-layer scalars, no capture of window content, no private binding/scale analysis.
  let graph=snapshot(host.layer!)
  emit(["kind":"sample","stage":stage,"phase":phase,"time":ProcessInfo.processInfo.systemUptime,"elapsed":ProcessInfo.processInfo.systemUptime-start,"state":state(),"graph":graph])
 }
 func change(_ name:String,_ action:()->Void) async {
  stage=name
  let t=ProcessInfo.processInfo.systemUptime
  emit(["kind":"request","stage":stage,"time":t,"state":state()])
  action();cap("immediate",t);await settle(0.002);cap("turn",t);await settle(0.025);cap("early",t);await settle(0.22);cap("settled",t)
 }
 defer {
  for t in tokens{NotificationCenter.default.removeObserver(t)}
  for a in [panel,other,w]{a.orderOut(nil);a.close()}
  if let p=previous,p.processIdentifier != ProcessInfo.processInfo.processIdentifier {_=p.activate(options:[])}
 }
 w.makeKeyAndOrderFront(nil);app.activate()
 await settle(0.7);w.makeKeyAndOrderFront(nil);_=w.makeFirstResponder(host);await settle(0.35)
 emit(["kind":"setup","state":state(),"host":appkit ? "appkit":"swiftui","style":clear ? "clear":"regular","size":[size.width,size.height],"gray":gray,"device":MTLCreateSystemDefaultDevice()?.name ?? "none","build":ProcessInfo.processInfo.operatingSystemVersionString])
 guard app.isActive,w.isKeyWindow,w.isMainWindow,w.backingScaleFactor==2 else {emit(["kind":"rejected","reason":"initial state"]);return}
 cap("baseline",ProcessInfo.processInfo.systemUptime)
 await change("hide"){app.hide(nil)}
 await change("unhide"){app.unhide(nil);app.activate();w.makeKeyAndOrderFront(nil)}
 await change("otherApp"){
  let url=Bundle.main.bundleURL.deletingLastPathComponent().appendingPathComponent("WindowAuxProbe.app")
  let config=NSWorkspace.OpenConfiguration();config.activates=true;config.createsNewApplicationInstance=true
  NSWorkspace.shared.openApplication(at:url,configuration:config){_,error in
   if let error=error {print(error.localizedDescription)}
  }
 }
 stage="otherAppLate";let t=ProcessInfo.processInfo.systemUptime;await settle(0.5);cap("settled",t)
 await change("returnApp"){app.activate();w.makeKeyAndOrderFront(nil)}
 stage="returnLate";let u=ProcessInfo.processInfo.systemUptime;await settle(0.3);cap("settled",u)
 emit(["kind":"done","state":state()])
}
MainActor.assumeIsolated {
 let app=NSApplication.shared;app.setActivationPolicy(.regular)
 Task { @MainActor in await run();app.terminate(nil) }
 app.run()
}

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
   Text("Control").frame(width:size.width,height:size.height).glassEffect((tint ? (clear ? Glass.clear : Glass.regular).tint(.red.opacity(0.4)) : (clear ? Glass.clear : Glass.regular)).interactive(interactive), in: .rect(cornerRadius:12))
  }.frame(width:340,height:260).environment(\.colorScheme,dark ? .dark:.light)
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
  if t=="{CGSize=dd}" {return [v.sizeValue.width,v.sizeValue.height]}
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
@inline(never) @_cdecl("window_capture_marker") public func marker(){print("CAPTURE");fflush(stdout)}
func emit(_ v:[String:Any]){let d=try! JSONSerialization.data(withJSONObject:v,options:[.sortedKeys]);let h=FileHandle(forWritingAtPath:CommandLine.arguments.last!)!;h.seekToEndOfFile();h.write(d);h.write(Data([10]));try! h.close()}
@MainActor func run(){
 let app=NSApplication.shared;app.setActivationPolicy(.regular)
 let dark=CommandLine.arguments.contains("dark"), clear=CommandLine.arguments.contains("clear"), appkit=CommandLine.arguments.contains("appkit")
 let w=NSWindow(contentRect:NSRect(x:100,y:100,width:340,height:260),styleMask:[.titled],backing:.buffered,defer:false)
 let other=NSWindow(contentRect:NSRect(x:500,y:100,width:200,height:120),styleMask:[.titled],backing:.buffered,defer:false)
 w.isReleasedWhenClosed=false;other.isReleasedWhenClosed=false
 w.appearance=NSAppearance(named:dark ? .darkAqua:.aqua)
 let args=CommandLine.arguments
 func arg(_ key:String,_ fallback:Double)->Double {if let i=args.firstIndex(of:key),i+1<args.count,let n=Double(args[i+1]){return n};return fallback}
 let size=CGSize(width:arg("width",240),height:arg("height",48)),gray=arg("gray",0.5),tint=args.contains("tint"),interactive=args.contains("interactive")
 let host:NSView
 if appkit {
  let outer=NSView(frame:NSRect(x:0,y:0,width:340,height:260));outer.wantsLayer=true;outer.layer?.backgroundColor=NSColor(white:gray,alpha:1).cgColor
  let g=NSGlassEffectView(frame:NSRect(x:(340-size.width)/2,y:(160-size.height)/2,width:size.width,height:size.height));g.style=clear ? .clear:.regular;g.cornerRadius=12;if tint{g.tintColor=NSColor.red.withAlphaComponent(0.4)};outer.addSubview(g);host=outer
 } else {host=NSHostingView(rootView:Probe(clear:clear,dark:dark,size:size,tint:tint,interactive:interactive,gray:gray))}
 w.contentView=host;host.wantsLayer=true
 w.makeKeyAndOrderFront(nil);app.activate(ignoringOtherApps:true);NSRunningApplication.current.activate(options:[.activateAllWindows,.activateIgnoringOtherApps]);w.makeKeyAndOrderFront(nil)
 func settle(_ t:Double){CATransaction.flush();RunLoop.current.run(until:Date().addingTimeInterval(t))}
 func cap(_ stage:String,_ t:Double,_ start:Double){emit(["stage":stage,"t":t,"elapsed":ProcessInfo.processInfo.systemUptime-start,"key":w.isKeyWindow,"main":w.isMainWindow,"appActive":app.isActive,"graph":snapshot(host.layer!),"size":[size.width,size.height],"tint":tint,"interactive":interactive,"gray":gray,"style":clear ? "clear":"regular","scheme":dark ? "dark":"light","host":appkit ? "appkit":"swiftui"])}
 settle(3.5);w.makeKeyAndOrderFront(nil);settle(0.3)
 if CommandLine.arguments.contains("capture-inactive"){other.makeKeyAndOrderFront(nil);settle(0.25)}
 guard let l=host.layer,let device=MTLCreateSystemDefaultDevice(),let queue=device.makeCommandQueue() else{fatalError("no renderer")}
 // Replay the Oracle's observed active menu CAFilter inputs in a separate owned
 // regular glass host. The source and offscreen producer are not the actual menu.
 let paramsURL=URL(fileURLWithPath:args[args.firstIndex(of:"params")!+1])
 let params=try! JSONSerialization.jsonObject(with:Data(contentsOf:paramsURL)) as! [String:Any]
 let target=layers(l).flatMap{$0.filters ?? []}.compactMap{$0 as? NSObject}.first{($0.value(forKey:"type") as? String)=="glassBackground"}!
 let keys=Set(target.value(forKey:"inputKeys") as! [String])
 CATransaction.begin();CATransaction.setDisableActions(true)
 for (key,value) in params where keys.contains(key){
  if value is NSNull{target.setValue(nil,forKey:key)}
  else if let a=value as? [Double],a.count==4{target.setValue(CGColor(colorSpace:CGColorSpace(name:CGColorSpace.extendedSRGB)!,components:a.map{CGFloat($0)})!,forKey:key)}
  else {target.setValue(value,forKey:key)}
 }
 CATransaction.commit();CATransaction.flush();settle(0.1)
 let bounds=host.bounds
 let desc=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.bgra8Unorm,width:Int(bounds.width),height:Int(bounds.height),mipmapped:false)
 desc.storageMode = .shared;desc.usage=[.renderTarget,.shaderRead]
 let texture=device.makeTexture(descriptor:desc)!
 let renderer=CARenderer(mtlTexture:texture,options:[kCARendererColorSpace:CGColorSpace(name:CGColorSpace.sRGB)!,kCARendererMetalCommandQueue:queue])
 renderer.layer=l;renderer.bounds=bounds
 let gate=CommandLine.arguments.last!+".go"
 while !FileManager.default.fileExists(atPath:gate){settle(0.05)}
 precondition(app.isActive && w.isKeyWindow != CommandLine.arguments.contains("capture-inactive"));cap("capture",0,ProcessInfo.processInfo.systemUptime);marker()
 for _ in 0..<3{renderer.beginFrame(atTime:CACurrentMediaTime(),timeStamp:nil);renderer.addUpdate(bounds);renderer.render();renderer.endFrame();let sync=queue.makeCommandBuffer()!;sync.commit();sync.waitUntilCompleted();settle(0.02)}
 w.orderOut(nil);other.orderOut(nil)
}
MainActor.assumeIsolated{run()}

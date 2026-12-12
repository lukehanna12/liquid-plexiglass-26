import AppKit
import SwiftUI
import QuartzCore
import Metal
import CryptoKit
@inline(never) @_cdecl("lp26_wrapper_marker")
public func lp26_wrapper_marker(_ i:Int32){print("MARKER",i);fflush(stdout)}
@inline(never) @_cdecl("lp26_checkpoint_marker")
public func lp26_checkpoint_marker(_ i:Int32){print("CHECKPOINT",i);fflush(stdout)}
let W=320,H=112
struct Scene:View {
 let width:CGFloat
 let level:Double
 let rgb:[Double]
 let value:Double
 let enabled:Bool
 let size:ControlSize
 let dark:Bool
 let rtl:Bool
 let tint:String
 let kind:String
 let wrapped:Bool
 var body:some View {
  ZStack {
   Color(.sRGB,red:rgb[0],green:rgb[1],blue:rgb[2],opacity:1)
   Group {
    if kind == "regular" { Button("Probe"){}.buttonStyle(.glass) } else if kind == "prominent" { Button("Probe"){}.buttonStyle(.glassProminent) } else if kind == "clear" { Button("Probe"){}.buttonStyle(.glass(.clear)) } else if kind == "toggle" {
     if wrapped { Toggle("Toggle",isOn:.constant(value>0)).labelsHidden().toggleStyle(.switch).glassEffect(.regular) }
     else { Toggle("Toggle",isOn:.constant(value>0)).labelsHidden().toggleStyle(.switch) }
    } else if kind == "capsule" {
     Color.clear.frame(width:54,height:24).glassEffect(.regular,in:Capsule())
    } else if kind == "segmented" {
     if wrapped { Picker("Segment",selection:.constant(Int(value))) { Text("A").tag(0);Text("B").tag(1);Text("C").tag(2) }.pickerStyle(.segmented).labelsHidden().glassEffect(.regular) }
     else { Picker("Segment",selection:.constant(Int(value))) { Text("A").tag(0);Text("B").tag(1);Text("C").tag(2) }.pickerStyle(.segmented).labelsHidden() }
    } else {
     Picker("Menu",selection:.constant(Int(value))) { Text("A").tag(0);Text("B").tag(1);Text("C").tag(2) }.pickerStyle(.menu).labelsHidden()
    }
   }.disabled(!enabled).controlSize(size).tint(.red)
    .environment(\.layoutDirection,rtl ? .rightToLeft : .leftToRight)
  }.frame(width:CGFloat(W),height:CGFloat(H)).environment(\.colorScheme,dark ? .dark : .light)
 }
}
func graph(_ root:CALayer)->[[String:Any]]{
 var rows=[[String:Any]]()
 func visit(_ l:CALayer,_ p:String){
  let fs=(l.filters ?? []).compactMap{f -> [String:Any]? in
   guard let o=f as? NSObject else{return nil}
   var inputs=[String:Any](); var matrices=[String:[UInt32]]();var colors=[String:Any]()
   for k in o.value(forKey:"inputKeys") as? [String] ?? [] {
    if let n=o.value(forKey:k) as? NSNumber,n.doubleValue.isFinite { inputs[k]=n.doubleValue }
    else if let v=o.value(forKey:k),CFGetTypeID(v as CFTypeRef)==CGColor.typeID {let c=v as! CGColor;colors[k]=["components":c.components ?? [],"space":c.colorSpace?.name.map{String($0)} ?? ""]}
    else if let v=o.value(forKey:k) as? NSValue, String(cString:v.objCType).contains("CAColorMatrix") {
     var size=0;NSGetSizeAndAlignment(v.objCType,&size,nil)
     if size==80 {var words=[UInt32](repeating:0,count:20); words.withUnsafeMutableBytes{v.getValue($0.baseAddress!,size:80)};matrices[k]=words}
    }
   }
   return ["type":String(describing:o.value(forKey:"type") ?? ""),"scalars":inputs,"matrixWords":matrices,"colors":colors]
  }
  func color(_ c:CGColor?) -> [String:Any] {
   guard let c else {return [:]}
   return ["space":c.colorSpace?.name.map{String($0)} ?? "", "components":c.components ?? []]
  }
  rows.append(["path":p,"class":NSStringFromClass(type(of:l)),"bounds":[l.bounds.width,l.bounds.height],"position":[l.position.x,l.position.y],"anchor":[l.anchorPoint.x,l.anchorPoint.y],"opacity":l.opacity,"cornerRadius":l.cornerRadius,"background":color(l.backgroundColor),"borderColor":color(l.borderColor),"borderWidth":l.borderWidth,"shadowColor":color(l.shadowColor),"shadowOpacity":l.shadowOpacity,"shadowRadius":l.shadowRadius,"shadowOffset":[l.shadowOffset.width,l.shadowOffset.height],"hasContents":l.contents != nil,"filters":fs,"compositing":String(describing:l.compositingFilter ?? "")])

  for (i,x) in (l.sublayers ?? []).enumerated(){visit(x,p+"/"+String(i))}
 }
 visit(root,"0");return rows
}

@MainActor func run() async throws {
 let args=CommandLine.arguments,mode=args[2],dark=args[3]=="dark",sizeIndex=Int(args[4])!
 let kind=args[5],rtl=args[6]=="rtl"
 let width:CGFloat=180
 let sizes:[ControlSize]=[.mini,.small,.regular,.large]
 let names=["mini","small","regular","large"]
 let app=NSApplication.shared,previous=NSWorkspace.shared.frontmostApplication
 let active=mode=="active",inactive=mode=="inactive",shown=active||inactive
 let screen=NSScreen.main!,frame=screen.visibleFrame
 let bounds=CGRect(x:frame.midX-160,y:frame.midY-56,width:320,height:112)
 let win=NSWindow(contentRect:bounds,styleMask:shown ? [.titled,.closable] : [.borderless],backing:.buffered,defer:false)
 win.isReleasedWhenClosed=false;win.hasShadow=false;win.appearance=NSAppearance(named:dark ? .darkAqua:.aqua)
 win.title="LP26 | Owned slider geometry"
 let other=NSWindow(contentRect:CGRect(x:frame.minX+12,y:frame.minY+40,width:120,height:90),styleMask:[.titled,.closable],backing:.buffered,defer:false)
 other.isReleasedWhenClosed=false
 defer {other.orderOut(nil);other.close();win.orderOut(nil);win.close();if shown,let previous,previous.processIdentifier != ProcessInfo.processInfo.processIdentifier{_=previous.activate(options:[])}}
 func settle(_ t:Double)async{CATransaction.flush();try? await Task.sleep(nanoseconds:UInt64(t*1e9))}
 if shown{win.makeKeyAndOrderFront(nil);app.activate();await settle(0.35);win.makeKeyAndOrderFront(nil);await settle(0.15)}
 if inactive{other.makeKeyAndOrderFront(nil);await settle(0.25)}
 func status()->[String:Bool]{["visible":win.isVisible,"key":win.isKeyWindow,"main":win.isMainWindow,"active":app.isActive]}
 let out=URL(fileURLWithPath:args[1])
 let handle=try FileHandle(forWritingTo:out)
 defer{try? handle.close()}
 func emit(_ row:[String:Any])throws{try handle.write(contentsOf:JSONSerialization.data(withJSONObject:row,options:[.sortedKeys]));try handle.write(contentsOf:Data([10]))}
 try emit(["kind":"header","mode":mode,"status":status(),"scale":win.backingScaleFactor,"os":ProcessInfo.processInfo.operatingSystemVersionString,"device":MTLCreateSystemDefaultDevice()?.name ?? "none"])
 guard (!shown && !win.isVisible && !win.isKeyWindow && !app.isActive) || (active && win.isVisible && win.isKeyWindow && app.isActive) || (inactive && win.isVisible && !win.isKeyWindow && app.isActive) else {throw NSError(domain:"WindowState",code:1)}
 let gate=URL(fileURLWithPath:args[1]+".go")
 let pidFile=URL(fileURLWithPath:args[1]+".pid")
 try String(ProcessInfo.processInfo.processIdentifier).write(to:pidFile,atomically:true,encoding:.utf8)
 for _ in 0..<400 {if FileManager.default.fileExists(atPath:gate.path){break};await settle(0.05)}
 guard FileManager.default.fileExists(atPath:gate.path) else {throw NSError(domain:"Gate",code:1)}
 let values:[Double]=kind=="toggle" ? [0,1] : [0,1,2]
 let rows=try JSONSerialization.jsonObject(with:Data(contentsOf:URL(fileURLWithPath:args[7]))) as! [String:Any]
 let colors=rows["colors"] as! [[String:Any]]
 let start=Int(args[8])!,count=Int(args[9])!
 let rgbs=colors[start..<start+count].map{$0["rgb"] as! [Double]}
 let sourceSpace=CGColorSpace(name:CGColorSpace.sRGB)!,displaySpace=CGColorSpace(name:CGColorSpace.displayP3)!
 var existingHost:NSHostingView<Scene>?=nil
 for (index,rgb) in rgbs.enumerated() {
 let level=rgb[0]
 lp26_wrapper_marker(Int32(index))
 for value in [1.0] {
  for enabled in [true] {
   let wrapped=true
   let scene=Scene(width:width,level:level,rgb:rgb,value:value,enabled:enabled,size:sizes[sizeIndex],dark:dark,rtl:rtl,tint:"red",kind:kind,wrapped:wrapped)
   let host:NSHostingView<Scene>
   if let h=existingHost {host=h;host.rootView=scene}
   else {host=NSHostingView(rootView:scene);host.frame=CGRect(x:0,y:0,width:320,height:112);host.wantsLayer=true;win.contentView=host;existingHost=host}
   host.needsLayout=true;host.layoutSubtreeIfNeeded();host.displayIfNeeded()
   await settle(1.4)
   guard let root=host.layer else {throw NSError(domain:"Layer",code:1)}
   for checkpoint in 0..<2 {
    lp26_checkpoint_marker(Int32(index*2+checkpoint))
    if checkpoint>0 {await settle(0.15)}
    let color=CGColor(colorSpace:sourceSpace,components:(rgb+[1]).map{CGFloat($0)})!;let converted=color.converted(to:displaySpace,intent:.defaultIntent,options:nil)!
    try emit(["p3":converted.components!,"kind":"sample","checkpoint":checkpoint,"stage":index,"rgb":rgb,"level":level,"control":kind,"wrapped":wrapped,"size":names[sizeIndex],"mode":mode,"width":width,"value":value,"enabled":enabled,"rtl":rtl,"dark":dark,"status":status(),"graph":graph(root)])
   }
  }
 }
 }
 try emit(["kind":"done","status":status()])
}
MainActor.assumeIsolated {
 let app=NSApplication.shared
 let mode=CommandLine.arguments[2]
 app.setActivationPolicy(mode=="hidden" ? .prohibited:.regular)
 Task{@MainActor in
  do {try await run()} catch {fputs("ERROR \(error)\n",stderr);exit(1)}
  app.terminate(nil)
 }
 app.run()
}

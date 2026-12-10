import AppKit
import SwiftUI
import QuartzCore
import Metal
import CryptoKit
let W=320,H=112
struct Scene:View {
 let width:CGFloat
 let level:Double
 let value:Double
 let enabled:Bool
 let size:ControlSize
 let dark:Bool
 let rtl:Bool
 let tint:String
 var body:some View {
  ZStack {
   Color(.sRGB,red:level,green:level,blue:level,opacity:1)
   Slider(value:.constant(value),in:0...1).labelsHidden().frame(width:width)
    .disabled(!enabled).controlSize(size)
    .tint(tint == "red" ? .red : tint == "green" ? .green : .blue)
    .environment(\.layoutDirection,rtl ? .rightToLeft : .leftToRight)
  }.frame(width:CGFloat(W),height:CGFloat(H)).environment(\.colorScheme,dark ? .dark : .light)
 }
}
func graph(_ root:CALayer)->[[String:Any]]{
 var rows=[[String:Any]]()
 func visit(_ l:CALayer,_ p:String){
  let fs=(l.filters ?? []).compactMap{f -> [String:Any]? in
   guard let o=f as? NSObject else{return nil}
   var inputs=[String:Any]()
   for k in o.value(forKey:"inputKeys") as? [String] ?? [] {
    if let n=o.value(forKey:k) as? NSNumber,n.doubleValue.isFinite { inputs[k]=n.doubleValue }
   }
   return ["type":String(describing:o.value(forKey:"type") ?? ""),"scalars":inputs]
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
 let widthIndex=Int(args[5])!,rtl=args[6]=="rtl"
 let width:CGFloat=[127.5,180,199.5,263.5,281][widthIndex]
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
 if shown{win.makeKeyAndOrderFront(nil);app.activate();await settle(0.35);win.makeKeyAndOrderFront(nil);await settle(0.3)}
 if inactive{other.makeKeyAndOrderFront(nil);await settle(0.25)}
 func status()->[String:Bool]{["visible":win.isVisible,"key":win.isKeyWindow,"main":win.isMainWindow,"active":app.isActive]}
 let out=URL(fileURLWithPath:args[1])
 let handle=try FileHandle(forWritingTo:out)
 defer{try? handle.close()}
 func emit(_ row:[String:Any])throws{try handle.write(contentsOf:JSONSerialization.data(withJSONObject:row,options:[.sortedKeys]));try handle.write(contentsOf:Data([10]))}
 try emit(["kind":"header","mode":mode,"status":status(),"scale":win.backingScaleFactor,"os":ProcessInfo.processInfo.operatingSystemVersionString,"device":MTLCreateSystemDefaultDevice()?.name ?? "none"])
 guard (!shown && !win.isVisible && !win.isKeyWindow && !app.isActive) || (active && win.isVisible && win.isKeyWindow && app.isActive) || (inactive && win.isVisible && !win.isKeyWindow && app.isActive) else {throw NSError(domain:"WindowState",code:1)}
 let values:[Double]=[0,0.0001,0.001,0.002,0.005,0.01,0.015625,0.02,0.025,0.03,0.04,0.05,0.0625,0.1,0.13,0.25,0.37,0.5,0.625,0.83,0.9,0.9375,0.95,0.96,0.97,0.975,0.98,0.984375,0.99,0.995,0.998,0.999,0.9999,1]
 for value in values {
  for enabled in [true,false] {
   let host=NSHostingView(rootView:Scene(width:width,level:0.125,value:value,enabled:enabled,size:sizes[sizeIndex],dark:dark,rtl:rtl,tint:"red"))
   host.frame=CGRect(x:0,y:0,width:320,height:112);host.wantsLayer=true;win.contentView=host
   host.needsLayout=true;host.layoutSubtreeIfNeeded();host.displayIfNeeded()
   await settle(0.025)
   guard let root=host.layer else {throw NSError(domain:"Layer",code:1)}
   try emit(["kind":"sample","size":names[sizeIndex],"mode":mode,"width":width,"value":value,"enabled":enabled,"rtl":rtl,"dark":dark,"status":status(),"graph":graph(root)])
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

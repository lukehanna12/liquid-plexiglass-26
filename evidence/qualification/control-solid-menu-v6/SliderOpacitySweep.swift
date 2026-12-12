import AppKit
import SwiftUI
import QuartzCore
import Metal
import CryptoKit
let W=240,H=112
struct Scene:View {
 let kind:String
 let scheme:ColorScheme
 let width:CGFloat
 let level:Double
 let value:Double
 let tint:Color
 let enabled:Bool
 let size:ControlSize
 let rtl:Bool
 @State var on=true
 @State var selection=1
 @ViewBuilder var control:some View {
  switch kind {
  case "regular": Button("Provider"){}.buttonStyle(.glass)
  case "clear": Button("Provider"){}.buttonStyle(.glass(.clear))
  case "prominent": Button("Provider"){}.buttonStyle(.glassProminent)
  case "slider": Slider(value:.constant(value),in:0...1).labelsHidden().frame(width:width)
  case "toggle": Toggle("",isOn:$on).toggleStyle(.switch).labelsHidden()
  case "glass-toggle": Toggle("",isOn:$on).toggleStyle(.switch).labelsHidden().glassEffect(.regular.interactive())
  case "segment": Picker("",selection:$selection){Text("One").tag(0);Text("Two").tag(1);Text("Three").tag(2)}.pickerStyle(.segmented).labelsHidden()
  case "glass-segment": Picker("",selection:$selection){Text("One").tag(0);Text("Two").tag(1);Text("Three").tag(2)}.pickerStyle(.segmented).labelsHidden().glassEffect(.regular.interactive())
  case "dropdown": Picker("",selection:$selection){Text("One").tag(0);Text("Two").tag(1);Text("Three").tag(2)}.pickerStyle(.menu).labelsHidden()
  default: Color.clear.frame(width:1,height:1)
  }
 }
 var body:some View { ZStack{Color(.sRGB,red:level,green:level,blue:level,opacity:1);control.disabled(!enabled).controlSize(size).tint(tint).environment(\.layoutDirection,rtl ? .rightToLeft:.leftToRight)}.frame(width:CGFloat(W),height:CGFloat(H)).environment(\.colorScheme,scheme) }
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

func save(_ obj:Any,_ url:URL)throws{try JSONSerialization.data(withJSONObject:obj,options:[.sortedKeys]).write(to:url)}
@MainActor func run() async throws {
 let args=CommandLine.arguments,root=URL(fileURLWithPath:args[1]),trace=args[2]=="trace",delay=Double(args[3])!,wait=Double(args[4])!,step=Double(args[5])!,strategy=args[6],kindArg=args[7],schemeArg=args[8],count=Int(args[9])!
 let app=NSApplication.shared,previous=NSWorkspace.shared.frontmostApplication; let shown=args[14]=="active";app.setActivationPolicy(shown ? .regular:.prohibited)
 let device=MTLCreateSystemDefaultDevice()!;precondition(device.name=="Apple M2")
 let queue=device.makeCommandQueue()!;if trace{LPTraceInstall(device,queue)}
 let bounds=CGRect(x:0,y:0,width:W,height:H)
 let sizeIndex=Int(args[15])!,width=CGFloat(Double(args[16])!),value=Double(args[17])!,enabled=args[18]=="enabled",rtl=args[19]=="rtl",tint=args[20],intervention=Int(args[21])!
 let size:[ControlSize]=[.mini,.small,.regular,.large]
 let alpha=Double(args[22])!,layerOpacity=Float(args[23])!
 let tc:Color=tint=="default" ? .accentColor:tint=="red" ? .red:tint=="green" ? .green:Color(.sRGB,red:0.25,green:0.67,blue:0.42,opacity:1)
 for kind in [kindArg] {
  for level in [Double(args[10])!] {
   let dir=root.appendingPathComponent(kind+"-"+String(level));try FileManager.default.createDirectory(at:dir,withIntermediateDirectories:true)
   let host=NSHostingView(rootView:Scene(kind:kind,scheme:schemeArg == "dark" ? .dark : .light,width:width,level:level,value:value,tint:tc,enabled:enabled,size:size[sizeIndex],rtl:rtl));host.frame=bounds;host.wantsLayer=true
   let screen=NSScreen.main!,f=screen.visibleFrame;let win=NSWindow(contentRect:CGRect(x:f.midX-120,y:f.midY-56,width:CGFloat(W),height:CGFloat(H)),styleMask:[.titled,.closable],backing:.buffered,defer:false)
   win.isReleasedWhenClosed=false;win.hasShadow=false;win.appearance=NSAppearance(named:schemeArg == "dark" ? .darkAqua : .aqua);win.contentView=host
   if shown{win.makeKeyAndOrderFront(nil);app.activate();win.makeKeyAndOrderFront(nil)}
   defer{win.orderOut(nil);win.close();if let previous,previous.processIdentifier != ProcessInfo.processInfo.processIdentifier{_=previous.activate(options:[])}}
   host.needsLayout=true;host.layoutSubtreeIfNeeded();host.displayIfNeeded();CATransaction.flush()
   try await Task.sleep(nanoseconds:UInt64(wait*1e9))
   if shown{win.makeKeyAndOrderFront(nil)};try await Task.sleep(nanoseconds:300_000_000);precondition(win.isVisible==shown && win.isKeyWindow==shown && app.isActive==shown)
   let l=host.layer!
   let track=l.sublayers![1].sublayers![0].sublayers![0]
   let parts=(track.sublayers ?? []).filter{$0.backgroundColor != nil}
   try save(graph(l),dir.appendingPathComponent("original.json"))
   precondition(parts.count >= 2)
   CATransaction.begin();CATransaction.setDisableActions(true)
   parts[0].backgroundColor=CGColor(colorSpace:CGColorSpace(name:CGColorSpace.extendedSRGB)!,components:[0.25,0.67,0.42,alpha])!
   parts[0].opacity=layerOpacity
   CATransaction.commit();CATransaction.flush()
   let td=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba16Float,width:W,height:H,mipmapped:false)
   td.storageMode = .shared;td.usage=[.renderTarget,.shaderRead]
   let target=device.makeTexture(descriptor:td)!;target.label="owned-active-offscreen-control"
   let sentinel=[UInt16](repeating:0x3555,count:W*H*4)
   sentinel.withUnsafeBytes{target.replace(region:MTLRegionMake2D(0,0,W,H),mipmapLevel:0,withBytes:$0.baseAddress!,bytesPerRow:W*8)}
   try save(graph(l),dir.appendingPathComponent("before.json"))
   if trace{LPTraceStart(target,args.contains("snapshots"))}
   print("renderer-init",kind,level);fflush(stdout)
   let renderer=CARenderer(mtlTexture:target,options:[kCARendererColorSpace:CGColorSpace(name:CGColorSpace.extendedLinearSRGB)!,kCARendererMetalCommandQueue:queue])
   renderer.layer=l;renderer.bounds=bounds
   var checkpoints=[[String:Any]]();var states=[[Bool]]();var hashes=[String](),elapsed=[Double](),requested=[Double](),actual=[Double](),next=[String](),updates=[[Double]]();let force=args[13].map{$0 == "1"};precondition(force.count == count)
   let wallOrigin=CACurrentMediaTime();let shift=Double(args[12])!;let t0=wallOrigin+shift
   for i in 0..<count{
    let offset = strategy == "explicit" ? args[11].split(separator:",").map{Double($0)!}[i] : strategy=="jump" ? (i<12 ? 0.0:step) : strategy=="plateau" ? min(Double(i)*step,0.6):Double(i)*step
    states.append([win.isVisible,win.isKeyWindow,app.isActive]);requested.append(offset)
    elapsed.append(CACurrentMediaTime()-wallOrigin)
    checkpoints.append(["frame":i,"beforeTime":CACurrentMediaTime(),"model":graph(l),"presentation":l.presentation().map(graph) as Any? ?? NSNull()]);if trace{LPTraceFrame(i)}
    print("render-start",i);fflush(stdout)
    let supplied=t0+offset;actual.append(supplied);renderer.beginFrame(atTime:supplied,timeStamp:nil);let u=renderer.updateBounds();updates.append([u.minX,u.minY,u.width,u.height].map{$0.isFinite ? Double($0) : -99999});if force[i]{renderer.addUpdate(bounds)};renderer.render();let n=renderer.nextFrameTime();next.append(String(n));renderer.endFrame()
    print("render-end",i);fflush(stdout)
    let sync=queue.makeCommandBuffer()!;sync.commit();sync.waitUntilCompleted();precondition(sync.status == .completed)
    var raw=Data(count:W*H*8);raw.withUnsafeMutableBytes{target.getBytes($0.baseAddress!,bytesPerRow:W*8,from:MTLRegionMake2D(0,0,W,H),mipmapLevel:0)}
    if raw == sentinel.withUnsafeBytes({Data($0)}) { print("SENTINEL_UNCHANGED",kind,level,i);fflush(stdout) }
    hashes.append(SHA256.hash(data:raw).map{String(format:"%02x",$0)}.joined());checkpoints[i]["afterTime"]=CACurrentMediaTime();checkpoints[i]["afterModel"]=graph(l)
    try await Task.sleep(nanoseconds:UInt64(delay*1e9))
   }
   if trace{LPTraceFinish(dir.path)}
   try save(graph(l),dir.appendingPathComponent("after.json"));try save(checkpoints,dir.appendingPathComponent("checkpoints.json"))
   try save(["kind":kind,"level":level,"sizeIndex":sizeIndex,"width":width,"value":value,"enabled":enabled,"rtl":rtl,"tint":tint,"intervention":intervention,"alpha":alpha,"layerOpacity":Double(layerOpacity),"hashes":hashes,"elapsed":elapsed,"delay":delay,"wait":wait,"step":step,"strategy":strategy,"scheme":schemeArg,"requested":requested,"actual":actual,"force":force,"wallOrigin":wallOrigin,"originShift":shift,"next":next,"updateBounds":updates,"states":states,"visible":win.isVisible,"key":win.isKeyWindow,"active":app.isActive],dir.appendingPathComponent("result.json"))
   print(kind,level,hashes.last!);fflush(stdout)
   renderer.layer=nil;win.contentView=nil
  }
 }
}
MainActor.assumeIsolated{
 let app=NSApplication.shared;app.setActivationPolicy(CommandLine.arguments[14]=="active" ? .regular:.prohibited)
 Task{@MainActor in
  do {try await run()} catch {fputs("ERROR \(error)\n",stderr);exit(1)}
  app.terminate(nil)
 }
 app.run()
}

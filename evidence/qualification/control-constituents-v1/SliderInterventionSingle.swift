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
func save(_ obj:Any,_ url:URL)throws{try JSONSerialization.data(withJSONObject:obj,options:[.sortedKeys]).write(to:url)}
@MainActor func run() throws {
 let args=CommandLine.arguments,root=URL(fileURLWithPath:args[1]),trace=args[2] != "baseline",snapshot=args[2]=="snapshot"
 let app=NSApplication.shared; app.setActivationPolicy(.prohibited)
 let device=MTLCreateSystemDefaultDevice()!;precondition(device.name=="Apple M2")
 let queue=device.makeCommandQueue()!;if trace{LPTraceInstall(device,queue)}
 let bounds=CGRect(x:0,y:0,width:W,height:H)
 let dark=Int(args[3])! != 0
 let level=0.125,width:CGFloat=180,value=0.37,enabled=true,rtl=false,tint="blue"
 for intervention in [-1,0,1,2,3,4] {
   if CommandLine.arguments.count>4 && intervention != Int(CommandLine.arguments[4])! {continue}
   let kind="intervention-\(intervention)"
   let dir=root.appendingPathComponent(kind);try FileManager.default.createDirectory(at:dir,withIntermediateDirectories:true)
   let host=NSHostingView(rootView:Scene(width:width,level:level,value:value,enabled:enabled,size:.regular,dark:dark,rtl:rtl,tint:tint));host.frame=bounds;host.wantsLayer=true
   let win=NSWindow(contentRect:bounds,styleMask:[.borderless],backing:.buffered,defer:false)
   win.isReleasedWhenClosed=false;win.hasShadow=false;win.appearance=NSAppearance(named:dark ? .darkAqua : .aqua);win.contentView=host
   // Never order the window front, never activate, never acquire a display surface.
   host.needsLayout=true;host.layoutSubtreeIfNeeded();host.displayIfNeeded();CATransaction.flush()
   RunLoop.current.run(until:Date().addingTimeInterval(0.10))
   precondition(!win.isVisible && !win.isKeyWindow && !app.isActive)
   let l=host.layer!
   let track=l.sublayers![1].sublayers![0].sublayers![0]
   precondition(track.sublayers!.count==4)
   let parts=Array(track.sublayers!.prefix(3))
   precondition(parts.map{$0.bounds.width} == [180,69,69])
   let original=graph(l)
   CATransaction.begin();CATransaction.setDisableActions(true)
   if intervention>=0 && intervention<=2 {
    let c=parts[intervention]
    c.backgroundColor=CGColor(colorSpace:CGColorSpace(name:CGColorSpace.extendedSRGB)!,components:[dark ? 1:0,dark ? 1:0,dark ? 1:0,0.25])!
   } else if intervention==3 { parts[1].opacity=0 }
   else if intervention==4 { parts[2].opacity=0 }
   CATransaction.commit();CATransaction.flush()
   try save(original,dir.appendingPathComponent("original.json"))

   let td=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba16Float,width:W,height:H,mipmapped:false)
   td.storageMode = .shared;td.usage=[.renderTarget,.shaderRead]
   let target=device.makeTexture(descriptor:td)!;target.label="owned-hidden-control"
   let sentinel=[UInt16](repeating:0x3555,count:W*H*4)
   sentinel.withUnsafeBytes{target.replace(region:MTLRegionMake2D(0,0,W,H),mipmapLevel:0,withBytes:$0.baseAddress!,bytesPerRow:W*8)}
   try save(graph(l),dir.appendingPathComponent("before.json"))
   if trace{LPTraceStart(target,snapshot)}
   print("renderer-init",kind,level);fflush(stdout)
   let renderer=CARenderer(mtlTexture:target,options:[kCARendererColorSpace:CGColorSpace(name:CGColorSpace.extendedLinearSRGB)!,kCARendererMetalCommandQueue:queue])
   renderer.layer=l;renderer.bounds=bounds
   var hashes=[String]()
   for i in 0..<3{
    if trace{LPTraceFrame(i)}
    print("render-start",i);fflush(stdout)
    renderer.beginFrame(atTime:CACurrentMediaTime(),timeStamp:nil);renderer.addUpdate(bounds);renderer.render();renderer.endFrame()
    print("render-end",i);fflush(stdout)
    let sync=queue.makeCommandBuffer()!;sync.commit();sync.waitUntilCompleted();precondition(sync.status == .completed)
    var raw=Data(count:W*H*8);raw.withUnsafeMutableBytes{target.getBytes($0.baseAddress!,bytesPerRow:W*8,from:MTLRegionMake2D(0,0,W,H),mipmapLevel:0)}
    if raw == sentinel.withUnsafeBytes({Data($0)}) { print("SENTINEL_UNCHANGED",kind,level,i);fflush(stdout) }
    if snapshot && i == 2 {try raw.write(to:dir.appendingPathComponent("target.bin"))}
    hashes.append(SHA256.hash(data:raw).map{String(format:"%02x",$0)}.joined())
    RunLoop.current.run(until:Date().addingTimeInterval(0.02))
   }
   if trace{LPTraceFinish(dir.path)}
   try save(graph(l),dir.appendingPathComponent("after.json"))
   try save(["kind":kind,"level":level,"value":value,"width":width,"enabled":enabled,"size":"regular","intervention":intervention,"dark":dark,"rtl":rtl,"tint":tint,"hashes":hashes,"visible":win.isVisible,"key":win.isKeyWindow,"active":app.isActive],dir.appendingPathComponent("result.json"))
   print(kind,level,hashes.last!);fflush(stdout)
   renderer.layer=nil;win.contentView=nil
 }
}
try MainActor.assumeIsolated{try run()}

import AppKit
import SwiftUI
import QuartzCore
import Metal
import CryptoKit
let W=240,H=112
@MainActor final class Model:ObservableObject {
 @Published var width:CGFloat=68
 @Published var shift:CGFloat=0
 @Published var level:Double
 @Published var label="Provider"
 @Published var value=0.37
 @Published var on=true
 @Published var selection=1
 init(level:Double){self.level=level}
}
struct Scene:View {
 let kind:String
 let scheme:ColorScheme
 @ObservedObject var model:Model
 @ViewBuilder var control:some View {
  switch kind {
  case "regular": Button{} label:{Text(model.label).frame(width:model.width)}.buttonStyle(.glass)
  case "clear": Button{} label:{Text(model.label).frame(width:model.width)}.buttonStyle(.glass(.clear))
  case "prominent": Button{} label:{Text(model.label).frame(width:model.width)}.buttonStyle(.glassProminent)
  case "glass-toggle": Toggle("",isOn:$model.on).toggleStyle(.switch).labelsHidden().frame(width:model.width).glassEffect(.regular.interactive())
  case "glass-segment": Picker("",selection:$model.selection){Text("One").tag(0);Text("Two").tag(1);Text("Three").tag(2)}.pickerStyle(.segmented).labelsHidden().frame(width:model.width+55).glassEffect(.regular.interactive())
  default: Color.clear.frame(width:1,height:1)
  }
 }
 var body:some View {ZStack{Color(.sRGB,red:model.level,green:model.level,blue:model.level,opacity:1);control.offset(x:model.shift)}.frame(width:CGFloat(W),height:CGFloat(H)).environment(\.colorScheme,scheme)}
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
  rows.append(["path":p,"class":NSStringFromClass(type(of:l)),"bounds":[l.bounds.width,l.bounds.height],"position":[l.position.x,l.position.y],"filters":fs])
  for (i,x) in (l.sublayers ?? []).enumerated(){visit(x,p+"/"+String(i))}
 }
 visit(root,"0");return rows
}
func save(_ obj:Any,_ url:URL)throws{try JSONSerialization.data(withJSONObject:obj,options:[.sortedKeys]).write(to:url)}
@MainActor func run() throws {
 let args=CommandLine.arguments,root=URL(fileURLWithPath:args[1]),trace=args[2]=="trace",delay=Double(args[3])!,wait=Double(args[4])!,step=Double(args[5])!,strategy=args[6],kindArg=args[7],schemeArg=args[8],count=Int(args[9])!
 let app=NSApplication.shared; app.setActivationPolicy(.prohibited)
 let device=MTLCreateSystemDefaultDevice()!;precondition(device.name=="Apple M2")
 let queue=device.makeCommandQueue()!;if trace{LPTraceInstall(device,queue)}
 let bounds=CGRect(x:0,y:0,width:W,height:H)
 for kind in [kindArg] {
  for level in [Double(args[10])!] {
   let dir=root.appendingPathComponent(kind+"-"+String(level));try FileManager.default.createDirectory(at:dir,withIntermediateDirectories:true)
   let model=Model(level:level);let host=NSHostingView(rootView:Scene(kind:kind,scheme:schemeArg == "dark" ? .dark : .light,model:model));host.frame=bounds;host.wantsLayer=true
   let win=NSWindow(contentRect:bounds,styleMask:[.borderless],backing:.buffered,defer:false)
   win.isReleasedWhenClosed=false;win.hasShadow=false;win.appearance=NSAppearance(named:schemeArg == "dark" ? .darkAqua : .aqua);win.contentView=host
   // Never order the window front, never activate, never acquire a display surface.
   host.needsLayout=true;host.layoutSubtreeIfNeeded();host.displayIfNeeded();CATransaction.flush()
   RunLoop.current.run(until:Date().addingTimeInterval(wait))
   precondition(!win.isVisible && !win.isKeyWindow && !app.isActive)
   let l=host.layer!
   let td=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba16Float,width:W,height:H,mipmapped:false)
   td.storageMode = .shared;td.usage=[.renderTarget,.shaderRead]
   let target=device.makeTexture(descriptor:td)!;target.label="owned-hidden-control"
   let sentinel=[UInt16](repeating:0x3555,count:W*H*4)
   sentinel.withUnsafeBytes{target.replace(region:MTLRegionMake2D(0,0,W,H),mipmapLevel:0,withBytes:$0.baseAddress!,bytesPerRow:W*8)}
   try save(graph(l),dir.appendingPathComponent("before.json"))
   if trace{LPTraceStart(target,false)}
   print("renderer-init",kind,level);fflush(stdout)
   let renderer=CARenderer(mtlTexture:target,options:[kCARendererColorSpace:CGColorSpace(name:CGColorSpace.extendedLinearSRGB)!,kCARendererMetalCommandQueue:queue])
   renderer.layer=l;renderer.bounds=bounds
   var hashes=[String](),elapsed=[Double](),requested=[Double](),actual=[Double](),next=[String](),updates=[[Double]]();let force=args[13].map{$0 == "1"};precondition(force.count == count)
   let arm=args[14],mutateAt=Int(args[15])!;var graphs=[[[String:Any]]]();let wallOrigin=CACurrentMediaTime();let shift=Double(args[12])!;let t0=wallOrigin+shift
   for i in 0..<count{
    if i==mutateAt || i==mutateAt+8 {
     let restore=i==mutateAt+8
     if arm=="source" {model.level=restore ? level : 1-level}
     if arm=="size" {model.width=restore ? 68 : 103}
     if arm=="translation" {model.shift=restore ? 0 : 12.5}
     if arm=="label" {model.label=restore ? "Provider" : "Provider 2"}
     if arm=="selection" {model.on=restore;model.selection=restore ? 1:2}
     if arm != "none" {
      host.needsLayout=true;host.layoutSubtreeIfNeeded();host.displayIfNeeded();CATransaction.flush()
      RunLoop.current.run(until:Date().addingTimeInterval(0.06))
      host.layoutSubtreeIfNeeded();CATransaction.flush()
     }
    }
    graphs.append(graph(l))
    let offset = strategy == "explicit" ? args[11].split(separator:",").map{Double($0)!}[i] : strategy=="jump" ? (i<12 ? 0.0:step) : strategy=="plateau" ? min(Double(i)*step,0.6):Double(i)*step
    requested.append(offset)
    elapsed.append(CACurrentMediaTime()-wallOrigin)
    if trace{LPTraceFrame(i)}
    print("render-start",i);fflush(stdout)
    let supplied=t0+offset;actual.append(supplied);renderer.beginFrame(atTime:supplied,timeStamp:nil);let u=renderer.updateBounds();updates.append([u.minX,u.minY,u.width,u.height].map{$0.isFinite ? Double($0) : -99999});if force[i]{renderer.addUpdate(bounds)};renderer.render();let n=renderer.nextFrameTime();next.append(String(n));renderer.endFrame()
    print("render-end",i);fflush(stdout)
    let sync=queue.makeCommandBuffer()!;sync.commit();sync.waitUntilCompleted();precondition(sync.status == .completed)
    var raw=Data(count:W*H*8);raw.withUnsafeMutableBytes{target.getBytes($0.baseAddress!,bytesPerRow:W*8,from:MTLRegionMake2D(0,0,W,H),mipmapLevel:0)}
    if raw == sentinel.withUnsafeBytes({Data($0)}) { print("SENTINEL_UNCHANGED",kind,level,i);fflush(stdout) }
    hashes.append(SHA256.hash(data:raw).map{String(format:"%02x",$0)}.joined())
    RunLoop.current.run(until:Date().addingTimeInterval(delay))
   }
   if trace{LPTraceFinish(dir.path)}
   try save(graph(l),dir.appendingPathComponent("after.json"));try save(graphs,dir.appendingPathComponent("graphs.json"))
   try save(["kind":kind,"level":level,"arm":arm,"mutateAt":mutateAt,"hashes":hashes,"elapsed":elapsed,"delay":delay,"wait":wait,"step":step,"strategy":strategy,"scheme":schemeArg,"requested":requested,"actual":actual,"force":force,"wallOrigin":wallOrigin,"originShift":shift,"next":next,"updateBounds":updates,"visible":win.isVisible,"key":win.isKeyWindow,"active":app.isActive],dir.appendingPathComponent("result.json"))
   print(kind,level,hashes.last!);fflush(stdout)
   renderer.layer=nil;win.contentView=nil
  }
 }
}
try MainActor.assumeIsolated{try run()}

import AppKit
import SwiftUI
import QuartzCore
import Metal
import CryptoKit
let W=240,H=112
@MainActor final class Model:ObservableObject {
 @Published var level=0.125
 @Published var value=0.37
 @Published var on=true
 @Published var selection=1
 @Published var enabled=true
 @Published var large=false
}
struct Scene:View {
 let kind:String
 let width:CGFloat
 @ObservedObject var model:Model
 @ViewBuilder var control:some View {
  switch kind {
  case "regular": Button("Provider"){}.buttonStyle(.glass)
  case "clear": Button("Provider"){}.buttonStyle(.glass(.clear))
  case "prominent": Button("Provider"){}.buttonStyle(.glassProminent)
  case "slider": Slider(value:$model.value,in:0...1).labelsHidden().frame(width:width)
  case "toggle": Toggle("",isOn:$model.on).toggleStyle(.switch).labelsHidden()
  case "glass-toggle": Toggle("",isOn:$model.on).toggleStyle(.switch).labelsHidden().glassEffect(.regular.interactive())
  case "segment": Picker("",selection:$model.selection){Text("One").tag(0);Text("Two").tag(1);Text("Three").tag(2)}.pickerStyle(.segmented).labelsHidden()
  case "glass-segment": Picker("",selection:$model.selection){Text("One").tag(0);Text("Two").tag(1);Text("Three").tag(2)}.pickerStyle(.segmented).labelsHidden().glassEffect(.regular.interactive())
  case "dropdown": Picker("",selection:$model.selection){Text("One").tag(0);Text("Two").tag(1);Text("Three").tag(2)}.pickerStyle(.menu).labelsHidden()
  default: Color.clear.frame(width:1,height:1)
  }
 }
 var body:some View { ZStack{Color(.sRGB,red:model.level,green:model.level,blue:model.level,opacity:1);control.disabled(!model.enabled).controlSize(model.large ? .large : .regular)}.frame(width:CGFloat(W),height:CGFloat(H)).environment(\.colorScheme,.light) }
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
 let args=CommandLine.arguments,root=URL(fileURLWithPath:args[1]),trace=args[2]=="snapshot"
 let app=NSApplication.shared;app.setActivationPolicy(.prohibited)
 let device=MTLCreateSystemDefaultDevice()!;precondition(device.name=="Apple M2")
 let queue=device.makeCommandQueue()!;if trace{LPTraceInstall(device,queue)}
 let bounds=CGRect(x:0,y:0,width:W,height:H)
 for arm in ["render-only","layout-only","unrelated","repeat-backdrop"] {
  for repetition in 0..<2 {
  let kind="regular"
  let dir=root.appendingPathComponent(arm+"-"+String(repetition));try FileManager.default.createDirectory(at:dir,withIntermediateDirectories:true)
  let model=Model()
  let host=NSHostingView(rootView:Scene(kind:kind,width:180,model:model));host.frame=bounds;host.wantsLayer=true
  let win=NSWindow(contentRect:bounds,styleMask:[.borderless],backing:.buffered,defer:false)
  win.isReleasedWhenClosed=false;win.hasShadow=false;win.appearance=NSAppearance(named:.aqua);win.contentView=host
  host.needsLayout=true;host.layoutSubtreeIfNeeded();host.displayIfNeeded();CATransaction.flush()
  RunLoop.current.run(until:Date().addingTimeInterval(0.10))
  precondition(!win.isVisible && !win.isKeyWindow && !app.isActive)
  let l=host.layer!
  let td=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba16Float,width:W,height:H,mipmapped:false)
  td.storageMode = .shared;td.usage=[.renderTarget,.shaderRead]
  let target=device.makeTexture(descriptor:td)!;target.label="owned-hidden-control"
  let sentinel=[UInt16](repeating:0x3555,count:W*H*4)
  sentinel.withUnsafeBytes{target.replace(region:MTLRegionMake2D(0,0,W,H),mipmapLevel:0,withBytes:$0.baseAddress!,bytesPerRow:W*8)}
  if trace{LPTraceStart(target,true)}
  let renderer=CARenderer(mtlTexture:target,options:[kCARendererColorSpace:CGColorSpace(name:CGColorSpace.extendedLinearSRGB)!,kCARendererMetalCommandQueue:queue])
  renderer.layer=l;renderer.bounds=bounds
  var rows=[[String:Any]]()
  for (i,phase) in ["initial","background","intervention","hold","restore"].enumerated(){
   var tx=Transaction(animation:nil);tx.disablesAnimations=true
   withTransaction(tx){
    switch phase {
    case "background":model.level=0.875
    case "intervention":
     if arm=="unrelated"{model.value=0.83;model.on=false;model.selection=2}
     if arm=="repeat-backdrop"{model.level=0.5}
    case "disabled":model.enabled=false
    case "large":model.large=true
    case "restore":model.level=0.125;model.value=0.37;model.on=true;model.selection=1;model.enabled=true;model.large=false
    default:break
    }
   }
   if i<2 || phase=="restore" || arm != "render-only" {host.needsLayout=true;host.layoutSubtreeIfNeeded();host.displayIfNeeded();CATransaction.flush()}
   RunLoop.current.run(until:Date().addingTimeInterval(0.20))
   var hashes=[String]()
   for j in 0..<3 {
    precondition(!win.isVisible && !win.isKeyWindow && !app.isActive)
    if trace{LPTraceFrame(i*3+j)}
    renderer.beginFrame(atTime:CACurrentMediaTime(),timeStamp:nil);renderer.addUpdate(bounds);renderer.render();renderer.endFrame()
    let sync=queue.makeCommandBuffer()!;sync.commit();sync.waitUntilCompleted();precondition(sync.status == .completed)
    var raw=Data(count:W*H*8);raw.withUnsafeMutableBytes{target.getBytes($0.baseAddress!,bytesPerRow:W*8,from:MTLRegionMake2D(0,0,W,H),mipmapLevel:0)}
    hashes.append(SHA256.hash(data:raw).map{String(format:"%02x",$0)}.joined())
    RunLoop.current.run(until:Date().addingTimeInterval(0.035))
   }
   rows.append(["phase":phase,"level":model.level,"value":model.value,"on":model.on,"selection":model.selection,"enabled":model.enabled,"large":model.large,"hashes":hashes,"graph":graph(l),"visible":win.isVisible,"key":win.isKeyWindow,"active":app.isActive])
  }
  if trace{LPTraceFinish(dir.path)}
  try save(rows,dir.appendingPathComponent("phases.json"))
  print(arm,repetition,rows.map{($0["hashes"] as! [String]).last!});fflush(stdout)
  renderer.layer=nil;win.contentView=nil
  }
 }
}
try MainActor.assumeIsolated{try run()}

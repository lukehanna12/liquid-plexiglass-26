import AppKit
import SwiftUI
import QuartzCore
import Metal
import Foundation
import CryptoKit

@MainActor final class Model: ObservableObject {
 @Published var selection=0
 @Published var on=false
 @Published var value=0.25
 @Published var clicks=0
}
struct Probe: View {
 @ObservedObject var m:Model
 let kind:String
 let dark:Bool
 let disabled:Bool
 @ViewBuilder var control:some View {
  if kind=="glass-segment" {
   Picker("",selection:$m.selection){Text(CommandLine.arguments.contains("--held") ? "Wider label":"One").tag(0);Text("Two").tag(1);Text(CommandLine.arguments.contains("--held") ? "Another":"Three").tag(2)}.pickerStyle(.segmented).labelsHidden().glassEffect(.regular.interactive())
  } else if kind=="toggle" {
   Toggle("",isOn:$m.on).toggleStyle(.switch).labelsHidden()
  } else if kind=="glass-toggle" {
   Toggle("",isOn:$m.on).toggleStyle(.switch).labelsHidden().glassEffect(.regular.interactive())
  } else if kind=="tabs" {
   Picker("",selection:$m.selection){Text(CommandLine.arguments.contains("--held") ? "Wider label":"One").tag(0);Text("Two").tag(1);Text(CommandLine.arguments.contains("--held") ? "Another":"Three").tag(2)}.pickerStyle(.segmented).labelsHidden()
  } else if kind=="segment" {
   Picker("",selection:$m.selection){Text(CommandLine.arguments.contains("--held") ? "Wider label":"One").tag(0);Text("Two").tag(1);Text(CommandLine.arguments.contains("--held") ? "Another":"Three").tag(2)}.pickerStyle(.segmented).labelsHidden().frame(width:240)
  } else if kind=="slider" {
   Slider(value:$m.value,in:0...1).labelsHidden().frame(width:240)
  } else if kind=="menu" {
   Menu("Choose"){Button("One"){m.selection=0;m.clicks+=1};Button("Two"){m.selection=1;m.clicks+=1};Button("Three"){m.selection=2;m.clicks+=1}}.menuStyle(.button).frame(width:120)
  } else if kind=="clear" {
   Button("Control"){m.clicks+=1}.buttonStyle(.glass(.clear)).frame(width:240)
  } else if kind=="prominent" {
   Button("Control"){m.clicks+=1}.buttonStyle(.glassProminent).frame(width:240)
  } else {
   Button("Control"){m.clicks+=1}.buttonStyle(.glass).frame(width:240)
  }
 }
 var body:some View {ZStack{Color.gray;control.disabled(disabled)}.frame(width:340,height:180).environment(\.colorScheme,dark ? .dark:.light)}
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

@MainActor final class ToolbarModel: ObservableObject {
 @Published var selection=0
 var started=false
 static let shared=ToolbarModel()
}
struct ToolbarContent: View {
 @ObservedObject var m:ToolbarModel
 var body:some View {
  Color.gray.frame(width:360,height:200)
   .toolbar {
    ToolbarItem(placement:.principal) {
     Picker("Mode",selection:$m.selection){Text(CommandLine.arguments.contains("--held") ? "Wider label":"One").tag(0);Text("Two").tag(1);Text(CommandLine.arguments.contains("--held") ? "Another":"Three").tag(2)}
      .pickerStyle(.segmented).labelsHidden()
    }
   }
   .onAppear{emit(["stage":"appeared"])}
 }
}
@MainActor final class ToolbarDelegate:NSObject,NSApplicationDelegate {
 func applicationDidFinishLaunching(_ notification:Notification){
  emit(["stage":"launch","windows":NSApplication.shared.windows.count])
  DispatchQueue.main.asyncAfter(deadline:.now()+3){
   let m=ToolbarModel.shared
   if !m.started{m.started=true;runToolbar(m)}
  }
 }
}
@main struct ToolbarProbe: App {
 @NSApplicationDelegateAdaptor(ToolbarDelegate.self) var delegate
 @StateObject var m=ToolbarModel.shared
 var body:some Scene{WindowGroup("Glass Segment Probe",id:"main"){ToolbarContent(m:m).environment(\.colorScheme,CommandLine.arguments.contains("--dark") ? .dark:.light).environment(\.layoutDirection,CommandLine.arguments.contains("--held") ? .rightToLeft:.leftToRight)}.defaultSize(width:360,height:200).windowToolbarStyle(.unified).defaultLaunchBehavior(.presented)}
}
func emit(_ row:[String:Any]){let p=URL(fileURLWithPath:CommandLine.arguments.last!);let d=try! JSONSerialization.data(withJSONObject:row,options:[.sortedKeys]);if !FileManager.default.fileExists(atPath:p.path){FileManager.default.createFile(atPath:p.path,contents:nil)};let h=try! FileHandle(forWritingTo:p);h.seekToEndOfFile();h.write(d);h.write(Data([10]));try! h.close()}
@MainActor func runToolbar(_ m:ToolbarModel){
 let app=NSApplication.shared,previous=NSWorkspace.shared.frontmostApplication
 Task{@MainActor in
  defer{if let p=previous,p.processIdentifier != ProcessInfo.processInfo.processIdentifier{_=p.activate(options:[])};app.terminate(nil)}
  app.activate(ignoringOtherApps:true)
  guard let w=app.windows.first(where:{$0.isVisible && $0.contentView != nil}) else {emit(["stage":"no-window"]);return}
  w.makeKeyAndOrderFront(nil);CATransaction.flush();try? await Task.sleep(nanoseconds:300_000_000)
  guard w.isVisible,w.isKeyWindow,app.isActive,w.backingScaleFactor==2 else{emit(["stage":"rejected"]);return}
  let root=w.contentView!.superview!
  guard let l=root.layer else{emit(["stage":"no-layer"]);return}
  let d=MTLCreateSystemDefaultDevice()!,q=d.makeCommandQueue()!
  let trace=CommandLine.arguments.contains("--trace")
  if trace{LPTraceInstall(d,q)}
  let bounds=l.bounds
  let width=Int(ceil(bounds.width)),height=Int(ceil(bounds.height))
  guard width>0,height>0,width<=512,height<=512 else{emit(["stage":"bad-bounds","bounds":[width,height]]);return}
  let td=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba16Float,width:width,height:height,mipmapped:false);td.storageMode = .shared;td.usage=[.renderTarget,.shaderRead]
  let target=d.makeTexture(descriptor:td)!;target.label="owned-toolbar-target"
  let sentinel=[UInt16](repeating:0x3555,count:width*height*4)
  sentinel.withUnsafeBytes{target.replace(region:MTLRegionMake2D(0,0,width,height),mipmapLevel:0,withBytes:$0.baseAddress!,bytesPerRow:width*8)}
  if trace{LPTraceStart(target,false)}
  let renderer=CARenderer(mtlTexture:target,options:[kCARendererColorSpace:CGColorSpace(name:CGColorSpace.extendedLinearSRGB)!,kCARendererMetalCommandQueue:q]);renderer.layer=l;renderer.bounds=bounds
  let t0=CACurrentMediaTime()
  for i in 0..<24 {
   if i==12 {m.selection=1;CATransaction.flush();try? await Task.sleep(nanoseconds:200_000_000)}
   let before=graph(l),present=l.presentation().map(graph) ?? []
   if trace{LPTraceFrame(i)}
   renderer.beginFrame(atTime:t0+Double(i)*0.05,timeStamp:nil);renderer.addUpdate(bounds);renderer.render();renderer.endFrame()
   let cb=q.makeCommandBuffer()!;cb.commit();cb.waitUntilCompleted();precondition(cb.status == .completed)
   var raw=Data(count:width*height*8);raw.withUnsafeMutableBytes{target.getBytes($0.baseAddress!,bytesPerRow:width*8,from:MTLRegionMake2D(0,0,width,height),mipmapLevel:0)}
   emit(["stage":"frame","index":i,"selection":m.selection,"bounds":[width,height],"hash":SHA256.hash(data:raw).map{String(format:"%02x",$0)}.joined(),"unchanged":raw==sentinel.withUnsafeBytes{Data($0)},"state":[w.isVisible,w.isKeyWindow,app.isActive],"model":before,"presentation":present,"after":graph(l)])
   try? await Task.sleep(nanoseconds:35_000_000)
  }
  if trace{LPTraceFinish(URL(fileURLWithPath:CommandLine.arguments.last!).deletingLastPathComponent().path)}
  renderer.layer=nil;emit(["stage":"done"]);w.orderOut(nil)
 }
}

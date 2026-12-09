import AppKit
import SwiftUI
import QuartzCore
import Metal
import CryptoKit
let W=320,H=192
struct Scene:View {
 let kind:String
 let width:CGFloat
 let height:CGFloat
 let radius:CGFloat
 let level:Double
 let dx:CGFloat
 let dy:CGFloat
 let scheme:ColorScheme
 @State var value=0.37
 @State var on=true
 @State var selection=1
 @ViewBuilder var control:some View {
  switch kind {
  case "button": Button("Provider"){}.buttonStyle(.glass).controlSize(height==28 ? .large : .regular)
  case "button-short": Button("X"){}.buttonStyle(.glass)
  case "button-long": Button("Provider lineage"){}.buttonStyle(.glass)
  case "toggle": Toggle("",isOn:$on).toggleStyle(.switch).labelsHidden().glassEffect(.regular.interactive())
  case "capsule": Color.clear.frame(width:width,height:height).glassEffect(.regular,in:.capsule)
  case "rect": Color.clear.frame(width:width,height:height).glassEffect(.regular,in:.rect(cornerRadius:radius))
  default: Color.clear.frame(width:width,height:height)
  }
 }
 var body:some View { ZStack{Color(.sRGB,red:level,green:level,blue:level,opacity:1);control.offset(x:dx,y:dy)}.frame(width:CGFloat(W),height:CGFloat(H)).environment(\.colorScheme,scheme) }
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
  rows.append(["path":p,"class":NSStringFromClass(type(of:l)),"bounds":[l.bounds.width,l.bounds.height],"position":[l.position.x,l.position.y],"cornerRadius":l.cornerRadius,"cornerCurve":l.cornerCurve.rawValue,"contentsScale":l.contentsScale,"filters":fs])
  for (i,x) in (l.sublayers ?? []).enumerated(){visit(x,p+"/"+String(i))}
 }
 visit(root,"0");return rows
}
func save(_ obj:Any,_ url:URL)throws{try JSONSerialization.data(withJSONObject:obj,options:[.sortedKeys]).write(to:url)}
@MainActor func run() throws {
 let args=CommandLine.arguments,root=URL(fileURLWithPath:args[1]),trace=args[2]=="trace",delay=Double(args[3])!,wait=Double(args[4])!,step=Double(args[5])!,strategy=args[6]
 let app=NSApplication.shared; app.setActivationPolicy(.prohibited)
 let device=MTLCreateSystemDefaultDevice()!;precondition(device.name=="Apple M2")
 let queue=device.makeCommandQueue()!;if trace{LPTraceInstall(device,queue)}
 let bounds=CGRect(x:0,y:0,width:W,height:H)
 let cases:[(String,CGFloat,CGFloat,CGFloat,CGFloat,CGFloat,Bool)]=[
("rect",24,24,7,0,0,false),
("rect",24,24,7.75,0,0,false),
("rect",24,24,7.84,0,0,false),
("rect",24,24,7.85,0,0,false),
("rect",24,24,7.86,0,0,false),
("rect",24,24,7.9,0,0,false),
("rect",24,24,8,0,0,false),
("rect",32,32,10.375,0,0,false),
("rect",32,32,10.5,0,0,false),
("rect",32,32,10.625,0,0,false),
("rect",40,40,13,0,0,false),
("rect",40,40,13.125,0,0,false),
("rect",40,40,13.25,0,0,false),
("rect",30,24,9.75,0,0,false),
("rect",30,24,9.875,0,0,false),
("rect",36,24,11.75,0,0,false),
("rect",36,24,12,0,0,false),
("rect",36.5,24,12,0,0,false),
("rect",37,24,12,0,0,false),
("rect",48,24,12,0,0,false),
("rect",48,24,0,0,0,false),
("rect",48,24,6,0,0,false),
("rect",44.5,24,0,0,0,false),
("rect",44.5,24,6,0,0,false),
("rect",44.5,24,12,0,0,false),
("rect",44,24,0,0,0,false),
("rect",44,24,6,0,0,false),
("rect",44,24,12,0,0,false),
("rect",108.5,24,12,0,0,false),
("rect",109,24,12,0,0,false),
("rect",172,24,12,0,0,false),
("rect",173,24,12,0,0,false),
("rect",24,30,12,0,0,false),
("rect",24,31,12,0,0,false),
("rect",24,32,12,0,0,false),
("rect",24,33,12,0,0,false),
("rect",24,34,12,0,0,false),
("rect",24,35,12,0,0,false),
("rect",24,36,12,0,0,false),
("rect",24,37,12,0,0,false),
("rect",24,38,12,0,0,false),
("rect",24,39,12,0,0,false),
("rect",44,13,4,0,0,false),
("rect",48,13,4,0,0,false),
("rect",44,20,5,0,0,false),
("rect",48,20,5,0,0,false),
("rect",44,28,14,0,0,false),
("rect",48,28,14,0,0,false),
("rect",44,36,18,0,0,false),
("rect",48,36,18,0,0,false),
("rect",44,24,12,0.25,0.25,false),
("rect",44,24,12,8,8,false),
("rect",44.5,24,12,0.25,0.25,false),
("rect",44.5,24,12,8,8,false),
("rect",45,24,12,0.25,0.25,false),
("rect",45,24,12,8,8,false),
("rect",108,24,12,0.25,0.25,false),
("rect",108,24,12,8,8,false),
("rect",108.5,24,12,0.25,0.25,false),
("rect",108.5,24,12,8,8,false),
("rect",109,24,12,0.25,0.25,false),
("rect",109,24,12,8,8,false)]
 for (i,c) in cases.enumerated(){
   let (kind,w,h,r,dx,dy,dark)=c,level=0.125
   let dir=root.appendingPathComponent(String(format:"%02d",i)+"-"+kind);try FileManager.default.createDirectory(at:dir,withIntermediateDirectories:true)
   let host=NSHostingView(rootView:Scene(kind:kind,width:w,height:h,radius:r,level:level,dx:dx,dy:dy,scheme:dark ? .dark : .light));host.frame=bounds;host.wantsLayer=true
   let win=NSWindow(contentRect:bounds,styleMask:[.borderless],backing:.buffered,defer:false)
   win.isReleasedWhenClosed=false;win.hasShadow=false;win.appearance=NSAppearance(named:dark ? .darkAqua : .aqua);win.contentView=host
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
   if trace{LPTraceStart(target,true)}
   print("renderer-init",kind,level);fflush(stdout)
   let renderer=CARenderer(mtlTexture:target,options:[kCARendererColorSpace:CGColorSpace(name:CGColorSpace.extendedLinearSRGB)!,kCARendererMetalCommandQueue:queue])
   renderer.layer=l;renderer.bounds=bounds
   var hashes=[String](),elapsed=[Double](),requested=[Double]()
   let t0=CACurrentMediaTime()
   for i in 0..<7{
    let offset=strategy=="jump" ? (i<12 ? 0.0:step) : strategy=="plateau" ? min(Double(i)*step,0.6):Double(i)*step
    requested.append(offset)
    elapsed.append(CACurrentMediaTime()-t0)
    if trace{LPTraceFrame(i)}
    print("render-start",i);fflush(stdout)
    renderer.beginFrame(atTime:t0+offset,timeStamp:nil);renderer.addUpdate(bounds);renderer.render();renderer.endFrame()
    print("render-end",i);fflush(stdout)
    let sync=queue.makeCommandBuffer()!;sync.commit();sync.waitUntilCompleted();precondition(sync.status == .completed)
    var raw=Data(count:W*H*8);raw.withUnsafeMutableBytes{target.getBytes($0.baseAddress!,bytesPerRow:W*8,from:MTLRegionMake2D(0,0,W,H),mipmapLevel:0)}
    if raw == sentinel.withUnsafeBytes({Data($0)}) { print("SENTINEL_UNCHANGED",kind,level,i);fflush(stdout) }
    hashes.append(SHA256.hash(data:raw).map{String(format:"%02x",$0)}.joined())
    RunLoop.current.run(until:Date().addingTimeInterval(delay))
   }
   if trace{LPTraceFinish(dir.path)}
   try save(graph(l),dir.appendingPathComponent("after.json"))
   try save(["kind":kind,"requestedSize":[w,h],"radius":r,"offset":[dx,dy],"dark":dark,"level":level,"hashes":hashes,"elapsed":elapsed,"delay":delay,"wait":wait,"step":step,"strategy":strategy,"requested":requested,"visible":win.isVisible,"key":win.isKeyWindow,"active":app.isActive],dir.appendingPathComponent("result.json"))
   print(kind,level,hashes.last!);fflush(stdout)
   renderer.layer=nil;win.contentView=nil
 }
}
try MainActor.assumeIsolated{try run()}

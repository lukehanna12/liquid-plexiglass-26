import AppKit
import SwiftUI
import QuartzCore
import Metal
import CryptoKit
let W=384,H=288
struct Scene:View {
 let kind:String
 let width:CGFloat
 let height:CGFloat
 let radius:CGFloat
 let level:Double
 let dx:CGFloat
 let dy:CGFloat
 let scheme:ColorScheme
 let levelIndex:Int
 let styleIndex:Int
 let label:String
 let displayScale:CGFloat
 let ax:CGFloat
 let ay:CGFloat
 @State var value=0.37
 @State var on=true
 @State var selection=1
 @ViewBuilder var control:some View {
  switch kind {
  case "button": Button(label){}.buttonStyle(.glass).controlSize([ControlSize.mini,.small,.regular,.large,.extraLarge][levelIndex])
  case "clear": Button(label){}.buttonStyle(.glass(.clear)).controlSize([ControlSize.mini,.small,.regular,.large,.extraLarge][levelIndex])
  case "prominent": Button(label){}.buttonStyle(.glassProminent).controlSize([ControlSize.mini,.small,.regular,.large,.extraLarge][levelIndex])
  case "clear-rect": Color.clear.frame(width:width,height:height).glassEffect(.clear,in:.rect(cornerRadius:radius))
  case "button-short": Button("X"){}.buttonStyle(.glass)
  case "button-long": Button("Provider lineage"){}.buttonStyle(.glass)
  case "toggle": Toggle("",isOn:$on).toggleStyle(.switch).labelsHidden().glassEffect(.regular.interactive())
  case "capsule": Color.clear.frame(width:width,height:height).glassEffect(.regular,in:.capsule)
  case "rect": Color.clear.frame(width:width,height:height).glassEffect(.regular,in:.rect(cornerRadius:radius))
  default: Color.clear.frame(width:width,height:height)
  }
 }
 var body:some View { ZStack{Color(.sRGB,red:level,green:level,blue:level,opacity:1);control.scaleEffect(x:ax,y:ay).offset(x:dx,y:dy)}.frame(width:CGFloat(W),height:CGFloat(H)).environment(\.colorScheme,scheme).environment(\.displayScale,displayScale) }
}
func graph(_ root:CALayer)->[[String:Any]]{
 var rows=[[String:Any]]()
 func visit(_ l:CALayer,_ p:String){
  let fs=(l.filters ?? []).compactMap{f -> [String:Any]? in
   guard let o=f as? NSObject else{return nil}
   var inputs=[String:Any]()
   var extra=[String:Any]()
   for k in o.value(forKey:"inputKeys") as? [String] ?? [] {
    guard let value=o.value(forKey:k) else{continue}
    if let n=value as? NSNumber,n.doubleValue.isFinite { inputs[k]=n.doubleValue }
    else if k.hasSuffix("FillColor") {
     let c=value as! CGColor
     extra[k]=["components":c.components ?? [],"space":c.colorSpace?.name as String? ?? "unknown"]
    }else if let v=value as? NSValue {
     let t=String(cString:v.objCType)
     if t.hasPrefix("{CGPoint"){let q=v.pointValue;extra[k]=[q.x,q.y]}
     else if t.hasPrefix("{CGSize"){let q=v.sizeValue;extra[k]=[q.width,q.height]}
    }
   }
   return ["type":String(describing:o.value(forKey:"type") ?? ""),"scalars":inputs,"extra":extra]
  }
  let rr=l.convert(l.bounds,to:root),af=l.affineTransform()
  rows.append(["rootRect":[rr.origin.x,rr.origin.y,rr.width,rr.height],"affine":[af.a,af.b,af.c,af.d,af.tx,af.ty],"path":p,"class":NSStringFromClass(type(of:l)),"bounds":[l.bounds.width,l.bounds.height],"position":[l.position.x,l.position.y],"cornerRadius":l.cornerRadius,"cornerCurve":l.cornerCurve.rawValue,"contentsScale":l.contentsScale,"filters":fs])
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
 let cases:[(String,CGFloat,CGFloat,CGFloat,CGFloat,CGFloat,Bool,Int,Int,String,Double,CGFloat,CGFloat,CGFloat)]=[
("rect",44,24,6,0.25,0.25,false,0,0,"X",0.5,2,2,2),
("rect",44.5,24,6,0.25,0.25,false,0,0,"X",0.5,2,2,2),
("rect",24,36,6,0.25,0.25,false,0,0,"X",0.5,2,2,2),
("rect",24,36.5,6,0.25,0.25,false,0,0,"X",0.5,2,2,2),
("rect",40,40,6,0.25,0.25,false,0,0,"X",0.5,2,2,2),
("rect",60,36,6,0.25,0.25,false,0,0,"X",0.5,2,2,2),
("rect",24,44,6,0.25,0.25,false,0,0,"X",0.5,2,2,2),
("rect",24,44.5,6,0.25,0.25,false,0,0,"X",0.5,2,2,2),
("rect",44,24,6,0.25,0.25,false,0,0,"X",0.5,2,2,0.5),
("rect",44.5,24,6,0.25,0.25,false,0,0,"X",0.5,2,2,0.5),
("rect",24,36,6,0.25,0.25,false,0,0,"X",0.5,2,2,0.5),
("rect",24,36.5,6,0.25,0.25,false,0,0,"X",0.5,2,2,0.5),
("rect",40,40,6,0.25,0.25,false,0,0,"X",0.5,2,2,0.5),
("rect",60,36,6,0.25,0.25,false,0,0,"X",0.5,2,2,0.5),
("rect",24,44,6,0.25,0.25,false,0,0,"X",0.5,2,2,0.5),
("rect",24,44.5,6,0.25,0.25,false,0,0,"X",0.5,2,2,0.5),
("rect",44,24,6,0.25,0.25,false,0,0,"X",0.5,2,0.5,2),
("rect",44.5,24,6,0.25,0.25,false,0,0,"X",0.5,2,0.5,2),
("rect",24,36,6,0.25,0.25,false,0,0,"X",0.5,2,0.5,2),
("rect",24,36.5,6,0.25,0.25,false,0,0,"X",0.5,2,0.5,2),
("rect",40,40,6,0.25,0.25,false,0,0,"X",0.5,2,0.5,2),
("rect",60,36,6,0.25,0.25,false,0,0,"X",0.5,2,0.5,2),
("rect",24,44,6,0.25,0.25,false,0,0,"X",0.5,2,0.5,2),
("rect",24,44.5,6,0.25,0.25,false,0,0,"X",0.5,2,0.5,2),
("rect",44,24,6,0.25,0.25,false,0,0,"X",0.5,2,1.5,1.5),
("rect",44.5,24,6,0.25,0.25,false,0,0,"X",0.5,2,1.5,1.5),
("rect",24,36,6,0.25,0.25,false,0,0,"X",0.5,2,1.5,1.5),
("rect",24,36.5,6,0.25,0.25,false,0,0,"X",0.5,2,1.5,1.5),
("rect",40,40,6,0.25,0.25,false,0,0,"X",0.5,2,1.5,1.5),
("rect",60,36,6,0.25,0.25,false,0,0,"X",0.5,2,1.5,1.5),
("rect",24,44,6,0.25,0.25,false,0,0,"X",0.5,2,1.5,1.5),
("rect",24,44.5,6,0.25,0.25,false,0,0,"X",0.5,2,1.5,1.5),
("rect",44,24,6,0.25,0.25,false,0,0,"X",0.5,2,1.5,0.5),
("rect",44.5,24,6,0.25,0.25,false,0,0,"X",0.5,2,1.5,0.5),
("rect",24,36,6,0.25,0.25,false,0,0,"X",0.5,2,1.5,0.5),
("rect",24,36.5,6,0.25,0.25,false,0,0,"X",0.5,2,1.5,0.5),
("rect",40,40,6,0.25,0.25,false,0,0,"X",0.5,2,1.5,0.5),
("rect",60,36,6,0.25,0.25,false,0,0,"X",0.5,2,1.5,0.5),
("rect",24,44,6,0.25,0.25,false,0,0,"X",0.5,2,1.5,0.5),
("rect",24,44.5,6,0.25,0.25,false,0,0,"X",0.5,2,1.5,0.5),
("rect",44,24,6,0.25,0.25,false,0,0,"X",0.5,2,0.5,1.5),
("rect",44.5,24,6,0.25,0.25,false,0,0,"X",0.5,2,0.5,1.5),
("rect",24,36,6,0.25,0.25,false,0,0,"X",0.5,2,0.5,1.5),
("rect",24,36.5,6,0.25,0.25,false,0,0,"X",0.5,2,0.5,1.5),
("rect",40,40,6,0.25,0.25,false,0,0,"X",0.5,2,0.5,1.5),
("rect",60,36,6,0.25,0.25,false,0,0,"X",0.5,2,0.5,1.5),
("rect",24,44,6,0.25,0.25,false,0,0,"X",0.5,2,0.5,1.5),
("rect",24,44.5,6,0.25,0.25,false,0,0,"X",0.5,2,0.5,1.5),
("rect",44,24,6,0.25,0.25,false,0,0,"X",0.5,2,0.5,0.5),
("rect",44.5,24,6,0.25,0.25,false,0,0,"X",0.5,2,0.5,0.5),
("rect",24,36,6,0.25,0.25,false,0,0,"X",0.5,2,0.5,0.5),
("rect",24,36.5,6,0.25,0.25,false,0,0,"X",0.5,2,0.5,0.5),
("rect",40,40,6,0.25,0.25,false,0,0,"X",0.5,2,0.5,0.5),
("rect",60,36,6,0.25,0.25,false,0,0,"X",0.5,2,0.5,0.5),
("rect",24,44,6,0.25,0.25,false,0,0,"X",0.5,2,0.5,0.5),
("rect",24,44.5,6,0.25,0.25,false,0,0,"X",0.5,2,0.5,0.5),
("rect",44,24,6,0.25,0.25,false,0,0,"X",0.5,2,1,1),
("rect",44.5,24,6,0.25,0.25,false,0,0,"X",0.5,2,1,1),
("rect",24,36,6,0.25,0.25,false,0,0,"X",0.5,2,1,1),
("rect",24,36.5,6,0.25,0.25,false,0,0,"X",0.5,2,1,1),
("rect",40,40,6,0.25,0.25,false,0,0,"X",0.5,2,1,1),
("rect",60,36,6,0.25,0.25,false,0,0,"X",0.5,2,1,1),
("rect",24,44,6,0.25,0.25,false,0,0,"X",0.5,2,1,1),
("rect",24,44.5,6,0.25,0.25,false,0,0,"X",0.5,2,1,1),
("clear-rect",44,40,7,0,0,true,0,0,"X",0.75,2,2,2),
("clear-rect",44,40,7,0.5,0,true,0,0,"X",0.75,2,2,2),
("clear-rect",44,40,7,0,0.5,true,0,0,"X",0.75,2,2,2),
("clear-rect",44,40,7,0.5,0.5,true,0,0,"X",0.75,2,2,2),
("clear-rect",44,40,7,0,0,true,0,0,"X",0.75,2,0.5,2),
("clear-rect",44,40,7,0.5,0,true,0,0,"X",0.75,2,0.5,2),
("clear-rect",44,40,7,0,0.5,true,0,0,"X",0.75,2,0.5,2),
("clear-rect",44,40,7,0.5,0.5,true,0,0,"X",0.75,2,0.5,2),
("clear-rect",44,40,7,0,0,true,0,0,"X",0.75,2,2,0.5),
("clear-rect",44,40,7,0.5,0,true,0,0,"X",0.75,2,2,0.5),
("clear-rect",44,40,7,0,0.5,true,0,0,"X",0.75,2,2,0.5),
("clear-rect",44,40,7,0.5,0.5,true,0,0,"X",0.75,2,2,0.5)]
 for (i,c) in cases.enumerated(){
   let (kind,w,h,r,dx,dy,dark,levelIndex,styleIndex,label,level,displayScale,ax,ay)=c
   let dir=root.appendingPathComponent(String(format:"%02d",i)+"-"+kind);try FileManager.default.createDirectory(at:dir,withIntermediateDirectories:true)
   let host=NSHostingView(rootView:Scene(kind:kind,width:w,height:h,radius:r,level:level,dx:dx,dy:dy,scheme:dark ? .dark : .light,levelIndex:levelIndex,styleIndex:styleIndex,label:label,displayScale:displayScale,ax:ax,ay:ay));host.frame=bounds;host.wantsLayer=true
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
   try save(["kind":kind,"requestedSize":[w,h],"radius":r,"offset":[dx,dy],"dark":dark,"levelIndex":levelIndex,"styleIndex":styleIndex,"label":label,"level":level,"targetSize":[W,H],"displayScale":displayScale,"requestedScale":[ax,ay],"hashes":hashes,"elapsed":elapsed,"delay":delay,"wait":wait,"step":step,"strategy":strategy,"requested":requested,"visible":win.isVisible,"key":win.isKeyWindow,"active":app.isActive],dir.appendingPathComponent("result.json"))
   print(kind,level,hashes.last!);fflush(stdout)
   renderer.layer=nil;win.contentView=nil
 }
}
try MainActor.assumeIsolated{try run()}

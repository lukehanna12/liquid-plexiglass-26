// Public owned native clock witness. A custom animation records the elapsed
// time SwiftUI actually supplies, rather than substituting callback wall time.
// Public display-link stamps are separately observed, not inferred as source.
import AppKit
import SwiftUI
import QuartzCore
import Metal
import CryptoKit
import Darwin
func word(_ v:Double)->String{String(format:"%016llx",v.bitPattern)}
enum Log{
 nonisolated(unsafe) static var rows=[[String:Any]]()
 nonisolated(unsafe) static var scene = -1
 nonisolated(unsafe) static var seq=0
 nonisolated(unsafe) static var context=0
 static func add(_ kind:String,_ data:[String:Any]=[:]){
  precondition(Thread.isMainThread)
  var r=data;r["kind"]=kind;r["seq"]=seq;r["wall"]=word(CACurrentMediaTime());r["scene"]=scene
  rows.append(r);seq+=1
 }
 static func flush(){
  for r in rows{let d=try! JSONSerialization.data(withJSONObject:r,options:[.sortedKeys]);print(String(decoding:d,as:UTF8.self))}
  rows=[];fflush(stdout)
 }
}
enum Identity:AnimationStateKey{static let defaultValue=0}
enum Count:AnimationStateKey{static let defaultValue=0}
struct Witness:CustomAnimation{
 let id:Int
 let accept:Bool
 let duration:Double
 func animate<V:VectorArithmetic>(value:V,time:TimeInterval,context:inout AnimationContext<V>)->V?{
  let entered=CACurrentMediaTime(),mach=mach_absolute_time()
  if context.state[Identity.self]==0{Log.context+=1;context.state[Identity.self]=Log.context}
  let identity=context.state[Identity.self],count=context.state[Count.self]
  let old=context.isLogicallyComplete
  context.state[Count.self]+=1
  if time>=duration/2{context.isLogicallyComplete=true}
  var out=value;out.scale(by:max(0,min(1,time/duration)))
  let nilled=time>duration
  Log.add("animate",["event":id,"context":identity,"count":count,"t":word(time),"entered":word(entered),"mach":String(mach),"logicalIn":old,"logicalOut":context.isLogicallyComplete,"scalar":value is Double,"target":word(value as? Double ?? 0),"result":nilled ? NSNull() : word(out as? Double ?? 0) as Any])
  return nilled ? nil:out
 }
 func velocity<V:VectorArithmetic>(value:V,time:TimeInterval,context:AnimationContext<V>)->V?{
  Log.add("velocity",["event":id,"context":context.state[Identity.self],"count":context.state[Count.self],"t":word(time),"logical":context.isLogicallyComplete])
  var v=value;v.scale(by:1/duration);return v
 }
 func shouldMerge<V:VectorArithmetic>(previous:Animation,value:V,time:TimeInterval,context:inout AnimationContext<V>)->Bool{
  Log.add("merge",["event":id,"context":context.state[Identity.self],"count":context.state[Count.self],"t":word(time),"logical":context.isLogicallyComplete,"accept":accept,"target":word(value as? Double ?? 0)])
  return accept
 }
}
enum EventKey:TransactionKey{static let defaultValue=0}
extension Transaction{var eventID:Int{get{self[EventKey.self]}set{self[EventKey.self]=newValue}}}
let W=160,H=112
func image(_ seed:Int)->NSImage{
 var raw=[UInt8]();for y in 0..<H{for x in 0..<W{raw += [UInt8((x*3+y*7+seed*31)%256),UInt8((x*11+y*5+seed*17)%256),UInt8((x*13+y*19+seed*47)%256),255]}}
 let provider=CGDataProvider(data:Data(raw) as CFData)!
 let cg=CGImage(width:W,height:H,bitsPerComponent:8,bitsPerPixel:32,bytesPerRow:W*4,space:CGColorSpace(name:CGColorSpace.sRGB)!,bitmapInfo:CGBitmapInfo(rawValue:CGImageAlphaInfo.premultipliedLast.rawValue),provider:provider,decode:nil,shouldInterpolate:false,intent:.defaultIntent)!
 return NSImage(cgImage:cg,size:NSSize(width:W,height:H))
}
@MainActor final class Model:ObservableObject{
 struct Input{var x:Double=0;var alpha:Double=0.375;var source=0;var payload=0}
 @Published var input=Input()
}
struct Probe:View{
 @ObservedObject var m:Model
 let style:Int
 let sources:[NSImage]
 var body:some View{
  let x=m.input
  let glass:Glass=style==0 ? .clear:style==1 ? .regular:.identity
  let lens=Color.clear.frame(width:80+x.x/4,height:40).glassEffect(glass.tint(Color(.sRGB,red:0.75,green:0.125,blue:0.25,opacity:x.alpha)),in:Capsule()).offset(x:20+x.x,y:30)
  ZStack(alignment:.topLeading){
   Image(nsImage:sources[x.source]).resizable().interpolation(.none).frame(width:CGFloat(W),height:CGFloat(H))
   lens
  }.frame(width:CGFloat(W),height:CGFloat(H),alignment:.topLeading).clipped().environment(\.colorScheme,.dark)
   .transaction{t in Log.add("traversal",["event":t.eventID,"payload":x.payload,"source":x.source,"x":word(x.x),"alpha":word(x.alpha),"hasAnimation":t.animation != nil,"disabled":t.disablesAnimations])}
 }
}
@MainActor final class DisplayWitness:NSObject{
 @objc func tick(_ l:CADisplayLink){
  Log.add("display",["timestamp":word(l.timestamp),"targetTimestamp":word(l.targetTimestamp),"duration":word(l.duration)])
 }
}
@MainActor func main() throws{
 let device=MTLCreateSystemDefaultDevice()!;precondition(device.name=="Apple M2");let queue=device.makeCommandQueue()!
 let args=CommandLine.arguments,root=URL(fileURLWithPath:args[1]),trace=args[2]=="trace"
 if trace{LPTraceInstall(device,queue)}
 let app=NSApplication.shared;app.setActivationPolicy(.prohibited)
 let win=NSWindow(contentRect:NSRect(x:15,y:15,width:160,height:112),styleMask:[.borderless],backing:.buffered,defer:false)
 win.isReleasedWhenClosed=false;win.hasShadow=false;win.isOpaque=true;win.backgroundColor = .black;win.colorSpace = .sRGB;win.appearance=NSAppearance(named:.darkAqua)
 let witness=DisplayWitness(),bounds=CGRect(x:0,y:0,width:160,height:112)
 var info=mach_timebase_info_data_t();mach_timebase_info(&info)
 for i in 0..<8{
  Log.scene=i;let m=Model(),style=i==7 ? 2:i%2,mode=i%3,kind=(i/2)%3
  let dir=root.appendingPathComponent("scene-\(i)");try FileManager.default.createDirectory(at:dir,withIntermediateDirectories:true)
  let host=NSHostingView(rootView:Probe(m:m,style:style,sources:[image(13),image(22)]));host.wantsLayer=true;win.contentView=host;win.orderFront(nil)
  let link=host.displayLink(target:witness,selector:#selector(DisplayWitness.tick(_:)));link.add(to:.current,forMode:.common)
  Log.add("configuration",["mode":mode,"style":style,"kind":kind,"active":app.isActive,"key":win.isKeyWindow,"machNumer":info.numer,"machDenom":info.denom,"trace":trace])
  CATransaction.flush();RunLoop.current.run(until:Date().addingTimeInterval(0.18));host.layoutSubtreeIfNeeded()
  let td=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba16Float,width:160,height:112,mipmapped:false);td.storageMode = .shared;td.usage=[.renderTarget,.shaderRead]
  let target=device.makeTexture(descriptor:td)!,initial=[UInt16](repeating:0x3555,count:160*112*4)
  target.label="LP26-owned-temporal-target"
  initial.withUnsafeBytes{target.replace(region:MTLRegionMake2D(0,0,160,112),mipmapLevel:0,withBytes:$0.baseAddress!,bytesPerRow:160*8)}
  if trace{LPTraceStart(target,false)}
  let renderer=CARenderer(mtlTexture:target,options:[kCARendererColorSpace:CGColorSpace(name:CGColorSpace.extendedLinearSRGB)!,kCARendererMetalCommandQueue:queue])
  renderer.layer=host.layer;renderer.bounds=bounds
  let start=CACurrentMediaTime()
  for frame in 0..<7{
   precondition(!win.isKeyWindow && !win.isMainWindow && !app.isActive && win.isVisible)
   if frame==2||frame==4{
    let id=i*2+(frame==2 ? 1:2)
    var x=m.input;x.payload+=1
    if kind != 0{x.x=frame==2 ? 24:4;x.alpha=frame==2 ? 0.75:0.25}
    if kind != 1{x.source=frame==2 ? 1:0}
    var animation:Animation?=kind==0 ? nil:Animation(Witness(id:id,accept:frame==4,duration:0.1875))
    if mode==2{animation=animation?.delay(0.03125).speed(2)}
    var tr=Transaction(animation:animation);tr.eventID=id
    tr.addAnimationCompletion(criteria:.logicallyComplete){Log.add("completion",["event":id,"criteria":"logical"])}
    tr.addAnimationCompletion(criteria:.removed){Log.add("completion",["event":id,"criteria":"removed"])}
    Log.add("eventBegin",["event":id,"payload":x.payload,"source":x.source,"x":word(x.x),"alpha":word(x.alpha),"animated":animation != nil])
    withTransaction(tr){m.input=x};Log.add("eventEnd",["event":id]);CATransaction.flush()
    host.layoutSubtreeIfNeeded()
   }
   if frame==4&&mode==2{Log.add("stallBegin");Thread.sleep(forTimeInterval:0.09);Log.add("stallEnd")}
   let t=mode==0 ? start: mode==1 ? start+Double(frame)/60 : start+Double(frame)/8
   if trace{LPTraceFrame(frame)}
   Log.add("renderBegin",["frame":frame,"requested":word(t),"requestedElapsed":word(t-start),"source":m.input.source,"payload":m.input.payload])
   renderer.beginFrame(atTime:t,timeStamp:nil);renderer.addUpdate(bounds);renderer.render();renderer.endFrame()
   let cb=queue.makeCommandBuffer()!;cb.commit();cb.waitUntilCompleted();precondition(cb.status == .completed)
   var data=Data(count:160*112*8);data.withUnsafeMutableBytes{target.getBytes($0.baseAddress!,bytesPerRow:160*8,from:MTLRegionMake2D(0,0,160,112),mipmapLevel:0)}
   Log.add("renderEnd",["frame":frame,"sha256":SHA256.hash(data:data).map{String(format:"%02x",$0)}.joined(),"sentinel":data==initial.withUnsafeBytes{Data($0)}])
   let wait=mode==0 ? 0.0:frame%2==0 ? 0.04:0.012
   if wait>0{RunLoop.current.run(until:Date().addingTimeInterval(wait))}
  }
  if trace{LPTraceFinish(dir.path)}
  RunLoop.current.run(until:Date().addingTimeInterval(0.24))
  renderer.layer=nil;link.invalidate();win.orderOut(nil);win.contentView=nil;Log.add("sceneEnd",["active":app.isActive,"key":win.isKeyWindow]);Log.flush()
 }
}
try MainActor.assumeIsolated{try main()}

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
@MainActor final class Model:ObservableObject{@Published var x:Double=0}
struct Probe:View{
 @ObservedObject var m:Model
 let glass:Bool
 var body:some View{
  let base=Color.blue.frame(width:60,height:28)
  Group{if glass{base.glassEffect(.regular)}else{base}}.offset(x:m.x)
 }
}
@MainActor final class DisplayWitness:NSObject{
 @objc func tick(_ l:CADisplayLink){
  Log.add("display",["timestamp":word(l.timestamp),"targetTimestamp":word(l.targetTimestamp),"duration":word(l.duration)])
 }
}
@MainActor func main(){
 let device=MTLCreateSystemDefaultDevice()!;precondition(device.name=="Apple M2");let queue=device.makeCommandQueue()!
 let app=NSApplication.shared;app.setActivationPolicy(.prohibited)
 let win=NSWindow(contentRect:NSRect(x:15,y:15,width:160,height:112),styleMask:[.borderless],backing:.buffered,defer:false)
 win.isReleasedWhenClosed=false
 let witness=DisplayWitness(),bounds=CGRect(x:0,y:0,width:160,height:112)
 var info=mach_timebase_info_data_t();mach_timebase_info(&info)
 for i in 0..<12{
  Log.scene=i;let m=Model(),glass=i%2==0,mode=i%3,wait=i%4<2 ? 0.0:0.018
  let host=NSHostingView(rootView:Probe(m:m,glass:glass));host.wantsLayer=true;win.contentView=host;win.orderFront(nil)
  let link=host.displayLink(target:witness,selector:#selector(DisplayWitness.tick(_:)));link.add(to:.current,forMode:.common)
  Log.add("configuration",["mode":mode,"glass":glass,"wait":wait,"active":app.isActive,"key":win.isKeyWindow,"machNumer":info.numer,"machDenom":info.denom])
  CATransaction.flush();RunLoop.current.run(until:Date().addingTimeInterval(0.13));host.layoutSubtreeIfNeeded()
  let td=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba16Float,width:160,height:112,mipmapped:false);td.storageMode = .shared;td.usage=[.renderTarget,.shaderRead]
  let target=device.makeTexture(descriptor:td)!,initial=[UInt16](repeating:0x3555,count:160*112*4)
  initial.withUnsafeBytes{target.replace(region:MTLRegionMake2D(0,0,160,112),mipmapLevel:0,withBytes:$0.baseAddress!,bytesPerRow:160*8)}
  let renderer=CARenderer(mtlTexture:target,options:[kCARendererColorSpace:CGColorSpace(name:CGColorSpace.extendedLinearSRGB)!,kCARendererMetalCommandQueue:queue])
  renderer.layer=host.layer;renderer.bounds=bounds
  let start=CACurrentMediaTime()
  for frame in 0..<7{
   if frame==1||frame==4{
    let id=i*2+(frame==1 ? 1:2),accept=false
    var animation=Animation(Witness(id:id,accept:accept,duration:0.1875))
    if mode==2{animation=animation.delay(0.03125).speed(2)}
    var tr=Transaction(animation:animation)
    tr.addAnimationCompletion(criteria:.logicallyComplete){Log.add("completion",["event":id,"criteria":"logical"])}
    tr.addAnimationCompletion(criteria:.removed){Log.add("completion",["event":id,"criteria":"removed"])}
    let x=frame==1 ? 32.0 : -8.0
    Log.add("eventBegin",["event":id,"target":word(x),"accept":accept,"mode":mode])
    withTransaction(tr){m.x=x}
    Log.add("eventEnd",["event":id])
    CATransaction.flush()
   }
   let t=mode==0 ? start: mode==1 ? start+Double(frame)/60 : start+Double(frame)/8
   Log.add("renderBegin",["frame":frame,"requested":word(t),"requestedElapsed":word(t-start)])
   renderer.beginFrame(atTime:t,timeStamp:nil);renderer.addUpdate(bounds);renderer.render();renderer.endFrame()
   let cb=queue.makeCommandBuffer()!;cb.commit();cb.waitUntilCompleted();precondition(cb.status == .completed)
   var data=Data(count:160*112*8);data.withUnsafeMutableBytes{target.getBytes($0.baseAddress!,bytesPerRow:160*8,from:MTLRegionMake2D(0,0,160,112),mipmapLevel:0)}
   Log.add("renderEnd",["frame":frame,"sha256":SHA256.hash(data:data).map{String(format:"%02x",$0)}.joined(),"sentinel":data==initial.withUnsafeBytes{Data($0)}])
   if wait>0{RunLoop.current.run(until:Date().addingTimeInterval(wait))}
  }
  RunLoop.current.run(until:Date().addingTimeInterval(0.24))
  withTransaction(Transaction(animation:nil)){m.x=0};CATransaction.flush()
  renderer.layer=nil;link.invalidate();win.orderOut(nil);Log.add("sceneEnd",["active":app.isActive,"key":win.isKeyWindow]);Log.flush()
 }
}
MainActor.assumeIsolated{main()}

import Foundation
import AppKit
import SwiftUI
import QuartzCore
import Metal
import Darwin

@_silgen_name("shell_variant_call") func call(_ fn:UnsafeRawPointer,_ selfPtr:UnsafeRawPointer,_ arg:UInt,_ out:UnsafeMutableRawPointer)
@_silgen_name("lpo_filter_state") func filterState(_ obj:AnyObject)
@_silgen_name("lpo_sdf_state") func sdfState(_ obj:AnyObject)
let prefix="$s7SwiftUI8MaterialV13_GlassVariantV"
func sym(_ n:String)->UnsafeMutableRawPointer{
 guard let p=dlsym(UnsafeMutableRawPointer(bitPattern:-2),n) else{fatalError("missing "+n)};return p
}
func transform<T>(_ v:T,_ method:String,_ argument:UInt=0)->T{
 let p=UnsafeMutablePointer<T>.allocate(capacity:1)
 withUnsafePointer(to:v){s in call(sym(prefix+method),s,argument,p)}
 let result=p.move();p.deallocate();return result
}
func material<T>(_ t:T.Type,kind:String,size:UInt8?,adaptive:Bool?,noShadow:Bool,lensing:Bool?,disabled:UInt8?,subdued:Bool)->Material{
 let names=["notification":"18notificationCenterAEvgZ","dock":"4dockAEvgZ","regular":"7regularAEvgZ","widgets":"7widgetsAEvgZ"]
 let f=unsafeBitCast(sym(prefix+names[kind]!),to:(@convention(thin) ()->T).self)
 var v=f()
 if let size{var x=size;v=withUnsafePointer(to:&x){transform(v,"4sizeyA2E4SizeOF",UInt(bitPattern:$0))}}
 if let adaptive{v=transform(v,"8adaptiveyAESbF",adaptive ? 1:0)}
 if noShadow{v=transform(v,"15excludingShadowAEyF")}
 if let disabled{var x=disabled;v=withUnsafePointer(to:&x){transform(v,"16interactionStateyA2E011InteractionG0OF",UInt(bitPattern:$0))}}
 if let lensing{v=transform(v,"14contentLensingyAESbF",lensing ? 1:0)}
 if subdued{v=transform(v,"12forceSubduedAEyF")}
 print("VARIANT",String(reflecting:v));fflush(stdout)
 return unsafeBitCast(sym("$s7SwiftUI8MaterialV6_glassyA2C13_GlassVariantVFZ"),to:(@convention(thin)(T)->Material).self)(v)
}
struct Panel:View{
 let material:Material;let w:CGFloat;let h:CGFloat;let radius:CGFloat;let dark:Bool;let gray:Double
 var body:some View{ZStack{Color(white:gray);RoundedRectangle(cornerRadius:radius).fill(material).frame(width:w,height:h)}.frame(width:w+100,height:h+100).environment(\.colorScheme,dark ? .dark:.light)}
}
func walk(_ l:CALayer,_ depth:Int=0){
 let cls=NSStringFromClass(type(of:l));print("LAYER",depth,cls,l.bounds.width,l.bounds.height)
 if cls=="CABackdropLayer"{print("SCALE",l.value(forKey:"scale") as Any)}
 if cls.contains("SDF"){sdfState(l)}
 for f in l.filters ?? []{filterState(f as AnyObject)}
 for c in l.sublayers ?? []{walk(c,depth+1)}
}
@inline(never) @_cdecl("shell_capture_marker") public func marker(){print("CAPTURE");fflush(stdout)}
@MainActor func run(){
 guard ProcessInfo.processInfo.operatingSystemVersion.majorVersion == 26, ProcessInfo.processInfo.operatingSystemVersion.minorVersion == 5, ProcessInfo.processInfo.operatingSystemVersion.patchVersion == 1 else { fatalError("Target OS mismatch") }
 let t=_typeByName("7SwiftUI8MaterialV13_GlassVariantV")!
 let args=CommandLine.arguments
 guard args.count == 14 else { fatalError("Expected kind width height radius appearance") }
 let kind=args[1],w=Double(args[2])!,h=Double(args[3])!,r=Double(args[4])!,dark=args[5]=="dark"
 let size=args.count>6 ? UInt8(args[6]):nil,adaptive=args.count>7 && args[7] != "-" ? args[7]=="1":nil
 let shadow=args.count>8 && args[8]=="1",lensing=args.count>9 && args[9] != "-" ? args[9]=="1":nil,disabled=args.count>10 ? UInt8(args[10]):nil,subdued=args.count>11 && args[11]=="1"
 guard size == nil || size == 1 || size == 2, disabled == nil || disabled == 1 else { fatalError("Unsupported private enum argument") }
 func make<T>(_ tt:T.Type)->Material{material(tt,kind:kind,size:size,adaptive:adaptive,noShadow:shadow,lensing:lensing,disabled:disabled,subdued:subdued)}
 let m=_openExistential(t,do:make)
 NSApplication.shared.setActivationPolicy(.prohibited)
 let bounds=CGRect(x:0,y:0,width:max(w,Double(args[12])!)+100,height:max(h,Double(args[13])!)+100)
 let win=NSWindow(contentRect:bounds,styleMask:[.borderless],backing:.buffered,defer:false);win.isReleasedWhenClosed=false
 win.appearance=NSAppearance(named:dark ? .darkAqua:.aqua)
 let host=NSHostingView(rootView:Panel(material:m,w:w,h:h,radius:r,dark:dark,gray:0.5));host.frame=bounds;win.contentView=host;host.wantsLayer=true
 host.layoutSubtreeIfNeeded();host.displayIfNeeded();CATransaction.flush();RunLoop.current.run(until:Date().addingTimeInterval(0.3))
 guard let l=host.layer,let device=MTLCreateSystemDefaultDevice(),let queue=device.makeCommandQueue() else{fatalError("no native renderer")}
 let desc=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.bgra8Unorm,width:Int(bounds.width.rounded(.up)),height:Int(bounds.height.rounded(.up)),mipmapped:false)
 desc.storageMode = .shared;desc.usage=[.renderTarget,.shaderRead]
 let texture=device.makeTexture(descriptor:desc)!
 let renderer=CARenderer(mtlTexture:texture,options:[kCARendererColorSpace:CGColorSpace(name:CGColorSpace.sRGB)!,kCARendererMetalCommandQueue:queue])
 renderer.layer=l;renderer.bounds=bounds
 let otherW=Double(args[12])!,otherH=Double(args[13])!
 let canSubdue=kind=="notification" || kind=="widgets"
 let phases:[(Double,Double,Double,Bool,Bool)] = [(w,h,0.5,true,false),(w,h,0.12,false,false),(w,h,0.88,false,canSubdue),(otherW,otherH,0.88,true,canSubdue),(w,h,0.5,true,false)]
 let start=CACurrentMediaTime()
 for (i,phase) in phases.enumerated() {
  func phaseMaterial<T>(_ tt:T.Type)->Material {
   material(tt,kind:kind,size:size,adaptive:adaptive,noShadow:shadow,lensing:lensing,disabled:disabled,subdued:phase.4)
  }
  let current=_openExistential(t,do:phaseMaterial)
  win.appearance=NSAppearance(named:phase.3 ? .darkAqua:.aqua)
  host.rootView=Panel(material:current,w:phase.0,h:phase.1,radius:min(r,phase.0/2,phase.1/2),dark:phase.3,gray:phase.2)
  host.layoutSubtreeIfNeeded();host.displayIfNeeded();CATransaction.flush()
  for frame in 0..<5 {
   renderer.beginFrame(atTime:CACurrentMediaTime(),timeStamp:nil);renderer.addUpdate(bounds);renderer.render();renderer.endFrame()
   let sync=queue.makeCommandBuffer()!;sync.commit();sync.waitUntilCompleted()
   guard sync.status == .completed else{fatalError("GPU sync failed")}
   RunLoop.current.run(until:Date().addingTimeInterval(0.08))
   if frame==4 {
    print("PHASE",i,phase.0,phase.1,phase.2,phase.3 ? "dark":"light",phase.4 ? "subdued":"normal",win.effectiveAppearance.name.rawValue,CACurrentMediaTime()-start)
    walk(l);marker()
   }
  }
 }

 win.close()
}
MainActor.assumeIsolated{run()}

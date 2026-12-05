// Owned independent SwiftUI glass tiles; explicit sRGB CARenderer target.
import Foundation
import AppKit
import SwiftUI
import QuartzCore
import Metal
struct RGB: Decodable {let r:Double;let g:Double;let b:Double}
struct Scene: Decodable {
 let scheme:String
 let style:String
 let shape:String
 let width:Double
 let height:Double
 let columns:Int
 let colors:[RGB]
 let tint:[Double]?
 let format:String?
 let extended:Bool?
 let headroom:Double?
 let opacityFactors:[Double]?
 let tintSpace:String?
 let linearSource:Bool?
}
func tintColor(_ c:Scene)->Color? {
 guard let x=c.tint else{return nil}
 var v=Color(c.tintSpace=="p3" ? .displayP3:c.tintSpace=="srgb" ? .sRGB:.sRGBLinear,red:x[0],green:x[1],blue:x[2],opacity:x[3])
 for a in c.opacityFactors ?? [] {v=v.opacity(a)}
 if let h=c.headroom {v=v.headroom(h)}
 return v
}
@MainActor final class Readback {
 var data:[String:Any] = [:]
 func capture(_ color:Color?,_ env:EnvironmentValues) {
  var result:[String:Any]=["scheme":env.colorScheme == .dark ? "dark":"light"]
  if let color {
   let c=color.resolveHDR(in:env),r=color.resolve(in:env),v=c.animatableData
   func w(_ x:Float)->String {String(format:"%08x",x.bitPattern)}
   result["resolved"]=[r.linearRed,r.linearGreen,r.linearBlue,r.opacity].map(w)
   result["hdr"]=[c.linearRed,c.linearGreen,c.linearBlue,c.opacity].map(w)
   result["headroom"]=c.headroom.map(w) ?? "nil"
   result["payload"]=withUnsafeBytes(of:v){$0.prefix(20).map{String(format:"%02x",$0)}.joined()}
  }
  data=result
 }
}
struct Tile:View {
 let c:Scene
 let rgb:RGB
 var glass:Glass {
  let g:Glass = c.style == "regular" ? .regular : .clear
  return tintColor(c).map { g.tint($0) } ?? g
 }
 @ViewBuilder var lens:some View {
  switch c.shape {
  case "rectangle": Color.clear.frame(width:c.width,height:c.height).glassEffect(glass,in:Rectangle())
  case "circle": Color.clear.frame(width:c.width,height:c.height).glassEffect(glass,in:Circle())
  case "rounded": Color.clear.frame(width:c.width,height:c.height).glassEffect(glass,in:RoundedRectangle(cornerRadius:12))
  default: Color.clear.frame(width:c.width,height:c.height).glassEffect(glass,in:Capsule())
  }
 }
 var body:some View {
  ZStack {Color(c.linearSource==true ? .sRGBLinear:.sRGB,red:rgb.r,green:rgb.g,blue:rgb.b,opacity:1);lens}
   .frame(width:c.width+32,height:c.height+32)
 }
}
struct Grid:View {
 let c:Scene
 let readback:Readback
 @Environment(\.self) var env
 var body:some View {
  VStack(spacing:0){
   ForEach(0..<(c.colors.count/c.columns),id:\.self){row in
    HStack(spacing:0){ForEach(0..<c.columns,id:\.self){col in
     Tile(c:c,rgb:c.colors[row*c.columns+col])
    }}
   }
  }.onAppear {readback.capture(tintColor(c),env)}
 }
}
func scalars(_ root:CALayer)->[[String:Any]] {
 var result:[[String:Any]]=[]
 if NSStringFromClass(type(of:root))=="CABackdropLayer" {
  for f in root.filters ?? [] {
   guard let o=f as? NSObject,(o.value(forKey:"type") as? String)=="glassBackground" else {continue}
   var row:[String:Any]=[:]
   for k in (o.value(forKey:"inputKeys") as? [String] ?? []).sorted() {
    if let v=o.value(forKey:k) as? NSNumber {row[k]=v.doubleValue}
   }
   if let fill=o.value(forKey:"inputFaceColorMatrixFillColor") {
    let color=fill as! CGColor;row["fillRGBA"]=color.components ?? []
   }
   row["bounds"]=[root.bounds.width,root.bounds.height]
   row["scale"]=(root as NSObject).value(forKey:"scale") as? NSNumber
   result.append(row)
  }
 }
 for l in root.sublayers ?? [] {result+=scalars(l)}
 return result
}
func graph(_ root:CALayer)->[[String:Any]] {
 var r:[String:Any]=["class":NSStringFromClass(type(of:root)),"bounds":[root.bounds.width,root.bounds.height],"opacity":root.opacity,"hidden":root.isHidden]
 r["filters"]=(root.filters ?? []).compactMap{($0 as? NSObject)?.value(forKey:"type") as? String}
 r["backgroundFilters"]=(root.backgroundFilters ?? []).compactMap{($0 as? NSObject)?.value(forKey:"type") as? String}
 return [r]+(root.sublayers ?? []).flatMap(graph)
}
func tintFilters(_ root:CALayer)->[[String:Any]] {
 var result:[[String:Any]]=[]
 for f in root.filters ?? [] {
  guard let o=f as? NSObject,(o.value(forKey:"type") as? String)=="vibrantColorMatrix",let m=o.value(forKey:"inputColorMatrix") as? NSValue else{continue}
  var bytes=[UInt8](repeating:0,count:80)
  if String(cString:m.objCType)=="{CAColorMatrix=ffffffffffffffffffff}"{bytes.withUnsafeMutableBytes{m.getValue($0.baseAddress!,size:80)}}
  result.append(["class":NSStringFromClass(type(of:root)),"opacity":root.opacity,"matrix":bytes.map{String(format:"%02x",$0)}.joined(),"backdropAware":(o.value(forKey:"inputBackdropAware") as? NSNumber).map{$0.boolValue} as Any? ?? NSNull(),"clamp":o.value(forKey:"inputClamp") as? NSNumber as Any? ?? NSNull()])
 }
 for l in root.sublayers ?? [] {result+=tintFilters(l)}
 return result
}
func emit(_ row:[String:Any]) {
 print(String(data:try! JSONSerialization.data(withJSONObject:row,options:[.sortedKeys]),encoding:.utf8)!)
 fflush(stdout)
}
@MainActor func run() throws {
 let c=try JSONDecoder().decode(Scene.self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1])))
 let app=NSApplication.shared;app.setActivationPolicy(.prohibited)
 guard let device=MTLCreateSystemDefaultDevice(),device.name=="Apple M2",let queue=device.makeCommandQueue() else {fatalError("Exact target required")}
 let cellW=Int(c.width)+32,cellH=Int(c.height)+32
 let w=cellW*c.columns,h=cellH*c.colors.count/c.columns
 let bounds=CGRect(x:0,y:0,width:w,height:h)
 let win=NSWindow(contentRect:bounds,styleMask:[.borderless],backing:.buffered,defer:false)
 win.isReleasedWhenClosed=false;win.hasShadow=false;win.isOpaque=true;win.colorSpace = .sRGB
 win.appearance=NSAppearance(named:c.scheme=="dark" ? .darkAqua:.aqua)
 let readback=Readback()
 let host=NSHostingView(rootView:Grid(c:c,readback:readback).environment(\.colorScheme,c.scheme=="dark" ? .dark:.light));host.frame=bounds;host.wantsLayer=true;win.contentView=host;win.orderFront(nil)
 defer {win.orderOut(nil)}
 host.needsLayout=true;host.layoutSubtreeIfNeeded();host.displayIfNeeded();CATransaction.flush()
 RunLoop.current.run(until:Date().addingTimeInterval(0.7))
 let layer=host.layer!
 let half=c.format=="half"
 let stride=half ? 8:4
 let desc=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:half ? .rgba16Float:.bgra8Unorm,width:w,height:h,mipmapped:false)
 desc.storageMode = .shared;desc.usage=[.renderTarget,.shaderRead]
 let texture=device.makeTexture(descriptor:desc)!
 let renderer=CARenderer(mtlTexture:texture,options:[kCARendererColorSpace:CGColorSpace(name:c.extended==true ? CGColorSpace.extendedSRGB:CGColorSpace.sRGB)!,kCARendererMetalCommandQueue:queue])
 renderer.layer=layer;renderer.bounds=bounds
 for _ in 0..<8 {
 renderer.beginFrame(atTime:CACurrentMediaTime(),timeStamp:nil);renderer.addUpdate(bounds);renderer.render();renderer.endFrame()
 let sync=queue.makeCommandBuffer()!;sync.commit();sync.waitUntilCompleted()
 guard sync.status == .completed else {fatalError("GPU sync failed")}
 RunLoop.current.run(until:Date().addingTimeInterval(0.15))
 }
 var bytes=[UInt8](repeating:0,count:w*h*stride)
 bytes.withUnsafeMutableBytes{texture.getBytes($0.baseAddress!,bytesPerRow:w*stride,from:MTLRegionMake2D(0,0,w,h),mipmapLevel:0)}
 try Data(bytes).write(to:URL(fileURLWithPath:CommandLine.arguments[2]))
 func pixel(_ x:Int,_ y:Int)->[Int]{
  let o=((h-1-y)*w+x)*stride
  if half {return (0..<4).map { Int(bytes[o+2*$0])+256*Int(bytes[o+2*$0+1]) }}
  return [Int(bytes[o+2]),Int(bytes[o+1]),Int(bytes[o]),Int(bytes[o+3])]
 }
 var rows:[[String:Any]]=[]
 for i in 0..<c.colors.count {
  let x=i%c.columns*cellW,y=i/c.columns*cellH,rgb=c.colors[i]
  rows.append(["source":[rgb.r,rgb.g,rgb.b],"outside":pixel(x+4,y+cellH/2),"center":pixel(x+cellW/2,y+cellH/2)])
 }
 precondition(!app.isActive && !win.isKeyWindow)
 precondition(readback.data["scheme"] as? String == c.scheme)
 emit(["resolvedTint":readback.data,"tintFilters":tintFilters(layer),"format":c.format ?? "byte","extended":c.extended ?? false,"active":app.isActive,"key":win.isKeyWindow,"scheme":c.scheme,"style":c.style,"shape":c.shape,"size":[c.width,c.height],"frameSize":[w,h],"columns":c.columns,"rows":rows,"filters":scalars(layer),"graph":graph(layer)])
}
try MainActor.assumeIsolated{try run()}

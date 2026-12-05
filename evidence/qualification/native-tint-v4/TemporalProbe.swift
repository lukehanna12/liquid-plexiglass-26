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
 let cellWidth:Int?
 let cellHeight:Int?
 let interactive:Bool?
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
 let tinted:Bool
 var glass:Glass {
  let g:Glass = c.style == "regular" ? .regular : .clear
  let styled=tinted ? (tintColor(c).map { g.tint($0) } ?? g) : g
  return styled.interactive(c.interactive ?? false)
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
   .frame(width:Double(c.cellWidth ?? Int(c.width)+32),height:Double(c.cellHeight ?? Int(c.height)+32))
 }
}
@MainActor final class Model:ObservableObject {
 @Published var c:Scene
 init(_ c:Scene){self.c=c}
}
struct Grid:View {
 @ObservedObject var model:Model
 let readback:Readback
 var body:some View {
  let c=model.c
  VStack(spacing:0){
   ForEach(0..<c.colors.count,id:\.self){row in
    HStack(spacing:0){
     Tile(c:c,rgb:c.colors[row],tinted:false)
     Tile(c:c,rgb:c.colors[row],tinted:true)
    }
   }
  }.environment(\.colorScheme,c.scheme=="dark" ? .dark:.light)
 }
}
struct Reader:View {
 @ObservedObject var model:Model
 let readback:Readback
 @Environment(\.self) var env
 var body:some View {
  Grid(model:model,readback:readback).onAppear{readback.capture(tintColor(model.c),env)}
    .onChange(of:model.c.scheme){_,_ in readback.capture(tintColor(model.c),env)}
    .onChange(of:model.c.tint){_,_ in readback.capture(tintColor(model.c),env)}
 }
}
struct Root:View {
 @ObservedObject var model:Model
 let readback:Readback
 var body:some View {Reader(model:model,readback:readback).environment(\.colorScheme,model.c.scheme=="dark" ? .dark:.light)}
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
 let cases=try JSONDecoder().decode([Scene].self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1])))
 precondition(!cases.isEmpty)
 let first=cases[0],model=Model(first),readback=Readback()
 let app=NSApplication.shared;app.setActivationPolicy(.prohibited)
 guard let device=MTLCreateSystemDefaultDevice(),device.name=="Apple M2",let queue=device.makeCommandQueue() else{fatalError("Exact target required")}
 let cellW=first.cellWidth!,cellH=first.cellHeight!,w=cellW*2,h=cellH*first.colors.count
 let bounds=CGRect(x:0,y:0,width:w,height:h)
 let win=NSWindow(contentRect:bounds,styleMask:[.borderless],backing:.buffered,defer:false)
 win.isReleasedWhenClosed=false;win.hasShadow=false;win.isOpaque=true;win.colorSpace = .sRGB
 let host=NSHostingView(rootView:Root(model:model,readback:readback));host.frame=bounds;host.wantsLayer=true;win.contentView=host
 win.appearance=NSAppearance(named:first.scheme=="dark" ? .darkAqua:.aqua)
 defer{win.orderOut(nil)}
 host.needsLayout=true;host.layoutSubtreeIfNeeded();host.displayIfNeeded();CATransaction.flush()
 RunLoop.current.run(until:Date().addingTimeInterval(0.7))
 let layer=host.layer!
 let desc=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba16Float,width:w,height:h,mipmapped:false)
 desc.storageMode = .shared;desc.usage=[.renderTarget,.shaderRead]
 let texture=device.makeTexture(descriptor:desc)!
 let renderer=CARenderer(mtlTexture:texture,options:[kCARendererColorSpace:CGColorSpace(name:CGColorSpace.extendedSRGB)!,kCARendererMetalCommandQueue:queue]);renderer.layer=layer;renderer.bounds=bounds
 var baseClock=CACurrentMediaTime()
 var frame=0
 func renderFrame(_ phase:Int,_ requested:Scene,_ changed:Double,_ duration:Double)throws{
   let t=CACurrentMediaTime()
   renderer.beginFrame(atTime:t,timeStamp:nil);renderer.addUpdate(bounds);renderer.render();renderer.endFrame()
   let sync=queue.makeCommandBuffer()!;sync.commit();sync.waitUntilCompleted();precondition(sync.status == .completed)
   precondition(!app.isActive && !win.isKeyWindow && !win.isVisible)
   var bytes=[UInt8](repeating:0,count:w*h*8)
   bytes.withUnsafeMutableBytes{texture.getBytes($0.baseAddress!,bytesPerRow:w*8,from:MTLRegionMake2D(0,0,w,h),mipmapLevel:0)}
   let name=String(format:"frame-%04d",frame)
   try Data(bytes).write(to:URL(fileURLWithPath:CommandLine.arguments[2]+"/"+name+".bin"))
   func pixel(_ x:Int,_ y:Int)->[Int]{let o=((h-1-y)*w+x)*8;return (0..<4).map{Int(bytes[o+2*$0])+256*Int(bytes[o+2*$0+1])}}
   var rows:[[String:Any]]=[]
   for i in 0..<first.colors.count{
    let y=i*cellH+cellH/2
    rows.append(["outside":pixel(4,y),"base":pixel(cellW/2,y),"tinted":pixel(cellW+cellW/2,y),"tintedOutside":pixel(cellW+4,y)])
   }
   var env=EnvironmentValues();env.colorScheme=requested.scheme=="dark" ? .dark:.light
   readback.capture(tintColor(requested),env)
   emit(["frame":frame,"phase":phase,"name":name,"scheme":requested.scheme,"style":requested.style,"size":[requested.width,requested.height],"frameSize":[w,h],"time":t-baseClock,"elapsed":t-changed,"duration":duration,"rows":rows,"filters":scalars(layer),"tintFilters":tintFilters(layer),"presentationTintFilters":layer.presentation().map{tintFilters($0)} ?? [],"resolvedTint":readback.data,"active":app.isActive,"key":win.isKeyWindow,"visible":win.isVisible])
   frame+=1
 }
 for (index,c) in cases.enumerated(){
   precondition(c.cellWidth==cellW && c.cellHeight==cellH && c.colors.count==first.colors.count)
   let duration=0.6
   let start=CACurrentMediaTime()
   // Explicit public SwiftUI animation transaction; no simulated events.
   win.appearance=NSAppearance(named:c.scheme=="dark" ? .darkAqua:.aqua)
   withAnimation(.linear(duration:duration)){model.c=c}
   host.needsLayout=true;host.layoutSubtreeIfNeeded();host.displayIfNeeded();CATransaction.flush()
   var tick=0
   while CACurrentMediaTime()-start < duration+0.35{
    try renderFrame(index,c,start,duration)
    tick+=1
    let next=start+Double(tick)/60
    RunLoop.current.run(until:Date().addingTimeInterval(max(0.001,next-CACurrentMediaTime())))
   }
 }
}
try MainActor.assumeIsolated{try run()}

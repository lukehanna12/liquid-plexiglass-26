import AppKit
import SwiftUI
import QuartzCore
import Metal
import IOSurface
struct Config {
 let style:String; let dark:Bool; let rtl:Bool; let enabled:Bool; let scale:Double; let bold:Bool; let interactive:Bool; let size:Double; let cx:Double; let cy:Double; let width:Double; let shape:Int; let radius:Double; let clip:Bool
}
struct Triangle: Shape {
 func path(in r:CGRect)->Path { Path { p in p.move(to:CGPoint(x:r.midX,y:r.minY));p.addLine(to:CGPoint(x:r.maxX,y:r.maxY));p.addLine(to:CGPoint(x:r.minX,y:r.maxY));p.closeSubpath() } }
}
struct PathShape: Shape {
 let kind:Int; let radius:Double
 func path(in r:CGRect)->Path {
  switch kind {
  case 10:return Rectangle().path(in:r)
  case 11:return Circle().path(in:r)
  case 12:return RoundedRectangle(cornerRadius:radius,style:.continuous).path(in:r)
  default:return Capsule().path(in:r)
  }
 }
}
struct Probe: View {
 func shape()->AnyShape {
  switch c.shape {
  case 0:return AnyShape(Rectangle())
  case 1:return AnyShape(Capsule())
  case 2:return AnyShape(Circle())
  case 3:return AnyShape(RoundedRectangle(cornerRadius:c.radius,style:.continuous))
  case 4:return AnyShape(RoundedRectangle(cornerRadius:c.radius,style:.circular))
  case 5:return AnyShape(UnevenRoundedRectangle(topLeadingRadius:c.radius,bottomLeadingRadius:c.radius*0.5,bottomTrailingRadius:c.radius*1.5,topTrailingRadius:c.radius*2))
  case 6:return AnyShape(Triangle())
  case 7:return AnyShape(Capsule(style:.circular))
  case 8:return AnyShape(UnevenRoundedRectangle(topLeadingRadius:c.radius,bottomLeadingRadius:c.radius,bottomTrailingRadius:c.radius,topTrailingRadius:c.radius))
  case 9:return AnyShape(UnevenRoundedRectangle(topLeadingRadius:c.radius,bottomLeadingRadius:c.radius*0.5,bottomTrailingRadius:c.radius*1.5,topTrailingRadius:c.radius*2,style:.circular))
  default:return AnyShape(PathShape(kind:c.shape,radius:c.radius))
  }
 }
 let c:Config
 var body:some View {
  let g:Glass = c.style=="clear" ? .clear : .regular
  ZStack {
   Color(.sRGB,white:0.625,opacity:1)
   if c.clip {
    Color.clear.frame(width:c.width,height:c.size).glassEffect(g.interactive(c.interactive),in:shape()).clipShape(Rectangle()).position(x:c.cx,y:c.cy)
   } else {
    Color.clear.frame(width:c.width,height:c.size).glassEffect(g.interactive(c.interactive),in:shape()).position(x:c.cx,y:c.cy)
   }
  }.frame(width:280,height:160)
   .environment(\.colorScheme,c.dark ? .dark:.light)
   .environment(\.layoutDirection,c.rtl ? .rightToLeft:.leftToRight)
   .environment(\.isEnabled,c.enabled)
   .environment(\.displayScale,c.scale)
   .environment(\.legibilityWeight,c.bold ? .bold:.regular)
 }
}
func encode(_ o:Any?)->Any {
 if let v=o as? NSNumber{return v.doubleValue.isFinite ? v : String(describing:v)}
 if let v=o,CFGetTypeID(v as CFTypeRef)==CGColor.typeID {let c=v as! CGColor;return ["components":c.components ?? [],"space":c.colorSpace?.name.map{String($0)} ?? "unknown"] as [String:Any]}
 if let v=o as? NSValue {
  let t=String(cString:v.objCType)
  if t=="{CAColorMatrix=ffffffffffffffffffff}"{var a=[UInt8](repeating:0,count:80);a.withUnsafeMutableBytes{v.getValue($0.baseAddress!,size:80)};return a.map{String(format:"%02x",$0)}.joined()}
  if t=="{CGSize=dd}"{return [v.sizeValue.width,v.sizeValue.height]}
  if t=="{CGPoint=dd}"{return [v.pointValue.x,v.pointValue.y]}
  if t=="{CGRect={CGPoint=dd}{CGSize=dd}}"{let r=v.rectValue;return [r.minX,r.minY,r.width,r.height]}
  return t
 }
 if let v=o as? String{return v}
 if let v=o as? [Any]{return v.map{encode($0)}}
 return o == nil ? NSNull() : String(describing:type(of:o!)) as Any
}
func rect(_ r:CGRect)->[Double]{[r.minX,r.minY,r.width,r.height]}
func transform(_ t:CATransform3D)->[Double]{[t.m11,t.m12,t.m13,t.m14,t.m21,t.m22,t.m23,t.m24,t.m31,t.m32,t.m33,t.m34,t.m41,t.m42,t.m43,t.m44]}
func state(_ l:CALayer)->[String:Any]{["bounds":rect(l.bounds),"position":[l.position.x,l.position.y],"opacity":l.opacity,"radius":l.cornerRadius,"transform":transform(l.transform),"hidden":l.isHidden,"background":encode(l.backgroundColor)]}
func graph(_ root:CALayer)->[[String:Any]]{
 var out=[[String:Any]]()
 func visit(_ l:CALayer,_ path:String){
  let filters=(l.filters ?? []).compactMap{f -> [String:Any]? in guard let o=f as? NSObject else{return nil};var inputs:[String:Any]=[:];for k in (o.value(forKey:"inputKeys") as? [String] ?? []).sorted(){inputs[k]=encode(o.value(forKey:k))};return ["type":encode(o.value(forKey:"type")),"inputs":inputs]}
  var extra:[String:Any]=[:]
  for k in ["smoothness","gaussianRadius","effectOffset","mergeElements","operation","mode","contentsOneValueDistance","contentsZeroValueDistance","gradientOvalization","hitTestsAsFill","effect","name","anchorPoint"] {
   if l.responds(to:NSSelectorFromString(k)){extra[k]=encode(l.value(forKey:k))}
  }
  if NSStringFromClass(type(of:l))=="CASDFElementLayer" {
   if let c=l.contents {
    let o=c as CFTypeRef
    var metadata:[String:Any]=["type":String(describing:type(of:c))]
    if CFGetTypeID(o)==CGImage.typeID {
     let im=c as! CGImage
     metadata["width"]=im.width;metadata["height"]=im.height
     metadata["bitsPerComponent"]=im.bitsPerComponent;metadata["bitsPerPixel"]=im.bitsPerPixel
     metadata["bytesPerRow"]=im.bytesPerRow;metadata["alphaInfo"]=im.alphaInfo.rawValue
     metadata["colorSpace"]=im.colorSpace?.name.map{String($0)} ?? "none"
    } else if CFGetTypeID(o)==IOSurfaceGetTypeID() {
     let surface=c as! IOSurfaceRef
     metadata["width"]=IOSurfaceGetWidth(surface);metadata["height"]=IOSurfaceGetHeight(surface)
     metadata["pixelFormat"]=IOSurfaceGetPixelFormat(surface)
     metadata["bytesPerElement"]=IOSurfaceGetBytesPerElement(surface)
     metadata["bytesPerRow"]=IOSurfaceGetBytesPerRow(surface)
    }
    extra["ownedContentMetadata"]=metadata
   } else {extra["ownedContentMetadata"]=NSNull()}
  }
  out.append(["path":path,"class":NSStringFromClass(type(of:l)),"model":state(l),"curve":l.cornerCurve.rawValue,"contentsScale":l.contentsScale,"extra":extra,"filters":filters])
  for (i,c) in (l.sublayers ?? []).enumerated(){visit(c,path+"/"+String(i))}
 }
 visit(root,"0");return out
}

@MainActor func run(){
 let app=NSApplication.shared;app.setActivationPolicy(.accessory)
 let w=NSWindow(contentRect:NSRect(x:0,y:0,width:280,height:160),styleMask:[.titled],backing:.buffered,defer:false)
 w.isReleasedWhenClosed=false
 defer {w.orderOut(nil)}
 func settle(_ t:Double){CATransaction.flush();RunLoop.current.run(until:Date().addingTimeInterval(t))}
 while let line=readLine() {
  let input=try! JSONSerialization.jsonObject(with:Data(line.utf8)) as! [String:Any]
  let shape=input["shape"] as! Int, radius=input["radius"] as! Double
  let c=Config(style:input["style"] as! String,dark:false,rtl:input["rtl"] as! Bool,enabled:true,scale:input["scale"] as! Double,bold:false,interactive:false,size:input["height"] as! Double,cx:129.875,cy:75.625,width:input["width"] as! Double,shape:shape,radius:radius,clip:input["clip"] as! Bool)
  w.appearance=NSAppearance(named:.aqua)
  let host=NSHostingView(rootView:Probe(c:c));host.wantsLayer=true;w.contentView=host;w.makeKeyAndOrderFront(nil)
  host.layoutSubtreeIfNeeded();settle(0.045)
  let g=graph(host.layer!)
  let elems=g.filter{($0["class"] as? String)=="CASDFElementLayer"}
  let backdrops=g.filter{($0["class"] as? String)=="CABackdropLayer"}
  var rows=[[String:Any]]()
  for e in elems {
    let m=e["model"] as! [String:Any],x=e["extra"] as! [String:Any]
    rows.append(["bounds":m["bounds"]!,"position":m["position"]!,"radius":m["radius"]!,"curve":e["curve"]!,"contentsScale":e["contentsScale"]!,"mode":x["mode"] ?? NSNull(),"operation":x["operation"] ?? NSNull(),"one":x["contentsOneValueDistance"] ?? NSNull(),"zero":x["contentsZeroValueDistance"] ?? NSNull(),"image":x["ownedContentMetadata"] ?? NSNull()])
  }
  let bounds=backdrops.map{($0["model"] as! [String:Any])["bounds"]!}
  let out:[String:Any]=["id":input["id"]!,"active":app.isActive,"key":w.isKeyWindow,"elements":rows,"backdrops":bounds,"classes":g.map{$0["class"]!}]
  print(String(decoding:try! JSONSerialization.data(withJSONObject:out,options:[.sortedKeys]),as:UTF8.self));fflush(stdout)
 }
}
MainActor.assumeIsolated{run()}

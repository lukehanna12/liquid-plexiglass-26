import AppKit
import QuartzCore
import Metal
import Foundation

struct Case: Codable {
 let id:String; let style:String; let x:Double; let y:Double; let w:Double; let h:Double
 let corner:Double; let dark:Bool; let tint:Int
}
func encode(_ value:Any?) -> Any {
 if let n=value as? NSNumber{return n.doubleValue.isFinite ? n : String(describing:n)}
 if let v=value,CFGetTypeID(v as CFTypeRef)==CGColor.typeID {
  let c=v as! CGColor
  return ["components":c.components ?? [],"space":c.colorSpace?.name.map{String($0)} ?? "unknown"] as [String:Any]
 }
 if let s=value as? String{return s}
 return value == nil ? NSNull() : String(describing:type(of:value!)) as Any
}
func rect(_ r:CGRect)->[Double]{[r.origin.x,r.origin.y,r.size.width,r.size.height]}
func graph(_ layer:CALayer)->[[String:Any]] {
 var out=[[String:Any]]()
 func visit(_ l:CALayer,_ path:String){
  let f=(l.filters ?? []).compactMap { f -> [String:Any]? in
   guard let o=f as? NSObject,(o.value(forKey:"type") as? String)=="glassBackground" else{return nil}
   var inputs=[String:Any]()
   for k in (o.value(forKey:"inputKeys") as? [String] ?? []).sorted(){inputs[k]=encode(o.value(forKey:k))}
   return inputs
  }
  if !f.isEmpty {
   var v:[String:Any]=["path":path,"class":NSStringFromClass(type(of:l)),"bounds":rect(l.bounds),"position":[l.position.x,l.position.y],"filters":f]
   if l.responds(to:NSSelectorFromString("scale")){v["scale"]=encode(l.value(forKey:"scale"))}
   out.append(v)
  }
  for (i,c) in (l.sublayers ?? []).enumerated(){visit(c,path+"/"+String(i))}
 }
 visit(layer,"0")
 return out
}
@MainActor func run() throws {
 let args=CommandLine.arguments
 let cases=try JSONDecoder().decode([Case].self,from:Data(contentsOf:URL(fileURLWithPath:args[1])))
 let app=NSApplication.shared;app.setActivationPolicy(.prohibited)
 let device=MTLCreateSystemDefaultDevice()!
 let base=NSView(frame:NSRect(x:0,y:0,width:500,height:500));base.wantsLayer=true
 base.layer!.bounds=CGRect(x:0,y:0,width:500,height:500);base.layer!.position=CGPoint(x:250,y:250)
 base.layer!.backgroundColor=CGColor(red:0.3,green:0.3,blue:0.3,alpha:1)
 let win=NSWindow(contentRect:base.frame,styleMask:[.borderless],backing:.buffered,defer:false)
 win.contentView=base;win.isReleasedWhenClosed=false
 defer{win.orderOut(nil)}
 let td=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.bgra8Unorm,width:500,height:500,mipmapped:false)
 td.usage=[.renderTarget,.shaderRead];td.storageMode = .shared
 let texture=device.makeTexture(descriptor:td)!
 for c in cases {
  // Fresh child per case, no active or visible window and no private mutation.
  win.appearance=NSAppearance(named:c.dark ? .darkAqua:.aqua)
  let glass=NSGlassEffectView(frame:.zero);glass.wantsLayer=true
  base.addSubview(glass)
  CATransaction.begin();CATransaction.setDisableActions(true)
  glass.style=c.style=="regular" ? .regular:.clear
  glass.frame=NSRect(x:c.x,y:c.y,width:c.w,height:c.h);glass.cornerRadius=c.corner
  if c.tint==1{glass.tintColor=NSColor(srgbRed:0.8,green:0.1,blue:0.2,alpha:0.4)}
  if c.tint==2{glass.tintColor=NSColor(srgbRed:0.1,green:0.3,blue:0.9,alpha:0)}
  CATransaction.commit();CATransaction.flush()
  RunLoop.current.run(until:Date().addingTimeInterval(0.035))
  let renderer=CARenderer(mtlTexture:texture,options:nil)
  renderer.bounds=base.bounds;renderer.layer=base.layer!
  for j in 0..<2 {
   renderer.beginFrame(atTime:CACurrentMediaTime()+Double(j)*0.018,timeStamp:nil)
   renderer.addUpdate(base.bounds);renderer.render();renderer.endFrame()
   RunLoop.current.run(until:Date().addingTimeInterval(0.02))
  }
  let out:[String:Any]=["id":c.id,"style":c.style,"frame":rect(glass.frame),"bounds":rect(glass.bounds),"key":win.isKeyWindow,"visible":win.isVisible,"appActive":app.isActive,"graph":graph(glass.layer!)]
  print(String(decoding:try JSONSerialization.data(withJSONObject:out,options:[.sortedKeys]),as:UTF8.self));fflush(stdout)
  renderer.layer=nil;glass.removeFromSuperview()
 }
}
try MainActor.assumeIsolated{try run()}

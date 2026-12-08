import AppKit
import ApplicationServices
import Foundation
func attr(_ el: AXUIElement,_ key: String)->CFTypeRef? {
 var v: CFTypeRef?; let s=AXUIElementCopyAttributeValue(el,key as CFString,&v)
 return s == .success ? v : nil
}
func rect(_ el: AXUIElement)->[Double]? {
 guard let p=attr(el,kAXPositionAttribute),let s=attr(el,kAXSizeAttribute),CFGetTypeID(p)==AXValueGetTypeID(),CFGetTypeID(s)==AXValueGetTypeID() else{return nil}
 var pt=CGPoint.zero, sz=CGSize.zero
 guard AXValueGetValue(p as! AXValue,.cgPoint,&pt),AXValueGetValue(s as! AXValue,.cgSize,&sz) else{return nil}
 return [pt.x,pt.y,sz.width,sz.height]
}
func nodes(_ el:AXUIElement,_ depth:Int)->[String:Any] {
 let role=attr(el,kAXRoleAttribute) as? String ?? "unavailable"
 var o:[String:Any]=["role":role]
 if let r=rect(el) {o["rect"]=r}
 // Only geometric role/position/size; never title, value, description, or app artwork.
 if depth>0,let c=attr(el,kAXChildrenAttribute) as? [AXUIElement] {
  o["children"]=c.prefix(256).map{nodes($0,depth-1)}
 }
 return o
}
let trusted=AXIsProcessTrusted()
var out:[String:Any]=["schema":1,"target":"25F80 arm64","trusted":trusted]
if trusted {
 let dock=NSRunningApplication.runningApplications(withBundleIdentifier:"com.apple.dock").first
 if let d=dock {
  let root=AXUIElementCreateApplication(d.processIdentifier)
  AXUIElementSetMessagingTimeout(root,1)
  out["dock"]=nodes(root,3)
 }
 // Public read-only preferences: no persistent settings changed.
 let preferences=UserDefaults(suiteName:"com.apple.dock")
 var settings:[String:Any]=[:]
 for key in ["orientation","tilesize","magnification","largesize","autohide"] {
  if let v=preferences?.object(forKey:key){settings[key]=v}
 }
 out["dockSettings"]=settings
}
FileHandle.standardOutput.write(try JSONSerialization.data(withJSONObject:out,options:[.sortedKeys]))

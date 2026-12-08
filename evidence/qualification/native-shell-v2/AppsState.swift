import AppKit
import ApplicationServices
import CoreGraphics
import Foundation
func attr(_ e:AXUIElement,_ k:String)->CFTypeRef? {
 var v:CFTypeRef?
 return AXUIElementCopyAttributeValue(e,k as CFString,&v) == .success ? v:nil
}
func role(_ e:AXUIElement)->String{attr(e,kAXRoleAttribute) as? String ?? "unavailable"}
func sub(_ e:AXUIElement)->String{attr(e,kAXSubroleAttribute) as? String ?? ""}
func rect(_ e:AXUIElement)->[Double]? {
 guard let p=attr(e,kAXPositionAttribute),let s=attr(e,kAXSizeAttribute),CFGetTypeID(p)==AXValueGetTypeID(),CFGetTypeID(s)==AXValueGetTypeID() else{return nil}
 var pt=CGPoint.zero,sz=CGSize.zero
 guard AXValueGetValue(p as! AXValue,.cgPoint,&pt),AXValueGetValue(s as! AXValue,.cgSize,&sz) else{return nil}
 return [pt.x,pt.y,sz.width,sz.height]
}
func children(_ e:AXUIElement)->[AXUIElement]{Array((attr(e,kAXChildrenAttribute) as? [AXUIElement] ?? []).prefix(256))}
func panel()->AXUIElement?{
 guard let a=NSRunningApplication.runningApplications(withBundleIdentifier:"com.apple.Spotlight").first else{return nil}
 let e=AXUIElementCreateApplication(a.processIdentifier)
 AXUIElementSetMessagingTimeout(e,0.5)
 return children(e).first{role($0)=="AXWindow" && sub($0)=="AXSystemDialog" && (rect($0)?[2] ?? 0)>500}
}
func all(_ e:AXUIElement,_ d:Int,_ b:inout Int)->[AXUIElement]{
 b-=1
 var out=[e]
 if d>0 && b>0{for c in children(e) where b>0 {out+=all(c,d-1,&b)}}
 return out
}
func geometry(_ e:AXUIElement,_ depth:Int,_ budget:inout Int)->[String:Any]{
 budget-=1
 var o:[String:Any]=["role":role(e),"subrole":sub(e)]
 if let r=rect(e){o["rect"]=r}
 // Only selection/focus boolean on geometry roles; no title, label, app value,
 // description, catalog identity, artwork, or application content.
 if ["AXButton","AXCell","AXTextField"].contains(role(e)){
  if let f=attr(e,kAXFocusedAttribute) as? Bool{o["focused"]=f}
  if let s=attr(e,kAXSelectedAttribute) as? Bool{o["selected"]=s}
 }
 if role(e)=="AXScrollBar",let v=attr(e,kAXValueAttribute) as? NSNumber{o["scrollFraction"]=v.doubleValue}
 if depth>0 && budget>0{
  var c:[[String:Any]]=[]
  for child in children(e) where budget>0{c.append(geometry(child,depth-1,&budget))}
  o["children"]=c
 }
 return o
}
func record(_ label:String,_ e:AXUIElement)->[String:Any]{
 var b=550
 return ["label":label,"tree":geometry(e,6,&b),"budgetRemaining":b]
}
func settle(){Thread.sleep(forTimeInterval:0.65)}
var out:[String:Any]=["schema":1,"target":"25F80 arm64","trusted":AXIsProcessTrusted()]
if AXIsProcessTrusted(){
 let prior=NSWorkspace.shared.frontmostApplication
 if panel() != nil{out["skippedExistingPanel"]=true}
 else{
  let p=Process();p.executableURL=URL(fileURLWithPath:"/usr/bin/open");p.arguments=["-b","com.apple.apps.launcher"];p.standardOutput=FileHandle.nullDevice;p.standardError=FileHandle.nullDevice
  try p.run();p.waitUntilExit();out["openStatus"]=p.terminationStatus
  settle()
  var records:[[String:Any]]=[],actions:[[String:Any]]=[]
  if let win=panel(){
   records.append(record("initial",win))
   var b=550
   let nodes=all(win,6,&b)
   let category=nodes.first{role($0)=="AXScrollArea" && rect($0)?[3]==24}
   if let c=category{
    let tabs=children(c).filter{role($0)=="AXButton"}
    var ok=true
    for index in [1,2,4,0] where ok && index<tabs.count{
     // Public action on category buttons only; never launch an app cell.
     let status=AXUIElementPerformAction(tabs[index],kAXPressAction as CFString)
     actions.append(["action":"category","index":index,"status":status.rawValue])
     ok=status == .success
     if ok{settle();if let w=panel(){records.append(record("category-"+String(index),w))}}
    }
   }
   if let w=panel(){
    var n=550
    let nodes=all(w,6,&n)
    if let scroll=nodes.first(where:{role($0)=="AXScrollBar" && (rect($0)?[3] ?? 0)>200}){
     for i in 0..<3{
      let status=AXUIElementPerformAction(scroll,kAXIncrementAction as CFString)
      actions.append(["action":"scrollIncrement","index":i,"status":status.rawValue])
      if status != .success{break}
      settle();if let w=panel(){records.append(record("scroll-"+String(i),w))}
     }
    }
   }
   // Close only this probe-opened panel via public AX cancel if advertised.
   if let w=panel(){
    var names:CFArray?
    if AXUIElementCopyActionNames(w,&names) == .success,(names as? [String])?.contains("AXCancel")==true{
     out["cancelStatus"]=AXUIElementPerformAction(w,"AXCancel" as CFString).rawValue
    }
   }
   if let f=NSWorkspace.shared.frontmostApplication,["com.apple.Spotlight","com.apple.apps.launcher"].contains(f.bundleIdentifier ?? ""),panel() != nil{
    CGEvent(keyboardEventSource:nil,virtualKey:53,keyDown:true)?.post(tap:.cghidEventTap)
    CGEvent(keyboardEventSource:nil,virtualKey:53,keyDown:false)?.post(tap:.cghidEventTap)
   }
   if let prior=prior{out["previousApplicationRestored"]=prior.activate(options:[])}
   settle();out["panelClosed"]=panel()==nil
  }
  out["frames"]=records;out["actions"]=actions
 }
}
FileHandle.standardOutput.write(try JSONSerialization.data(withJSONObject:out,options:[.sortedKeys]))

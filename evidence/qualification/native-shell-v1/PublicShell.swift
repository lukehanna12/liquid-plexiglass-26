import AppKit
import ApplicationServices
import Foundation
import CoreGraphics

// Public AX roles and geometry only. Never request title, value,
// description, private app data, notification text, artwork or screenshots.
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
func nodes(_ el:AXUIElement,_ depth:Int,_ budget:inout Int)->[String:Any] {
 budget-=1
 let role=attr(el,kAXRoleAttribute) as? String ?? "unavailable"
 var o:[String:Any]=["role":role]
 if let sub=attr(el,kAXSubroleAttribute) as? String {o["subrole"]=sub}
 if let r=rect(el) {o["rect"]=r}
 if depth>0,budget>0,let c=attr(el,kAXChildrenAttribute) as? [AXUIElement] {
  var children=[[String:Any]]()
  for child in c.prefix(256) where budget>0 { children.append(nodes(child,depth-1,&budget)) }
  o["children"]=children
 }
 return o
}
func snapshot(_ ids:[String],depth:Int)->[[String:Any]] {
 var result=[[String:Any]]()
 for id in ids {
  guard let app=NSRunningApplication.runningApplications(withBundleIdentifier:id).first else {
   result.append(["bundle":id,"running":false]);continue
  }
  let root=AXUIElementCreateApplication(app.processIdentifier)
  AXUIElementSetMessagingTimeout(root,0.5)
  var budget=550
  result.append(["bundle":id,"running":true,"tree":nodes(root,depth,&budget),"budgetRemaining":budget])
 }
 return result
}
func windowGeometry(_ ids:[String])->[UInt32:[String:Any]] {
 let pids=Set(ids.flatMap{NSRunningApplication.runningApplications(withBundleIdentifier:$0).map{$0.processIdentifier}})
 var result:[UInt32:[String:Any]]=[:]
 for row in (CGWindowListCopyWindowInfo([.optionOnScreenOnly,.excludeDesktopElements],kCGNullWindowID) as? [[String:Any]] ?? []) {
  guard let pid=row[kCGWindowOwnerPID as String] as? Int32,pids.contains(pid),
   let id=row[kCGWindowNumber as String] as? UInt32,
   let bounds=row[kCGWindowBounds as String] as? [String:Double],
   let x=bounds["X"],let y=bounds["Y"],let w=bounds["Width"],let h=bounds["Height"] else {continue}
  result[id]=["rect":[x,y,w,h],"layer":row[kCGWindowLayer as String] as? Int ?? 0,"alpha":row[kCGWindowAlpha as String] as? Double ?? 0]
 }
 return result
}
func command(_ executable:String,_ args:[String])->Int32 {
 let p=Process();p.executableURL=URL(fileURLWithPath:executable);p.arguments=args
 p.standardOutput=FileHandle.nullDevice;p.standardError=FileHandle.nullDevice
 do {try p.run();p.waitUntilExit();return p.terminationStatus} catch{return -1}
}
func hasPanel(_ tree:Any)->Bool {
 if let d=tree as? [String:Any] {
  if let role=d["role"] as? String,role=="AXWindow",let r=d["rect"] as? [Double],r.count==4,r[2]>500,r[3]>300{return true}
  return d.values.contains(where:hasPanel)
 }
 if let a=tree as? [Any]{return a.contains(where:hasPanel)}
 return false
}
let mode=CommandLine.arguments.count==2 ? CommandLine.arguments[1] : ""
var out:[String:Any]=["schema":1,"target":"25F80 arm64","trusted":AXIsProcessTrusted(),"mode":mode]
if AXIsProcessTrusted() {
 switch mode {
 case "apps":
  let ids=["com.apple.apps.launcher","com.apple.Spotlight"]
  let before=snapshot(ids,depth:4), prior=NSWorkspace.shared.frontmostApplication
  out["before"]=before
  let existing=hasPanel(before)
  if !existing {
   let status=command("/usr/bin/open",["-b","com.apple.apps.launcher"])
   out["publicLaunchStatus"]=Int(status)
   if status==0 { Thread.sleep(forTimeInterval:0.9) }
  }
  let after=snapshot(ids,depth:6)
  out["after"]=after
  out["panelObserved"]=hasPanel(after)
  if !existing,hasPanel(after),let f=NSWorkspace.shared.frontmostApplication,let bid=f.bundleIdentifier,ids.contains(bid) {
   // Close only a panel opened by this probe and only when it owns focus.
   if let down=CGEvent(keyboardEventSource:nil,virtualKey:53,keyDown:true),let up=CGEvent(keyboardEventSource:nil,virtualKey:53,keyDown:false) {
    down.post(tap:.cghidEventTap);up.post(tap:.cghidEventTap);out["dismissedByEscape"]=true
   }
  }
  if !existing,let prior=prior { out["previousApplicationRestored"]=prior.activate(options:[]) }
 case "widgets":
  out["roots"]=snapshot(["com.apple.WindowManager"],depth:4)
  out["publicWindowGeometry"]=Array(windowGeometry(["com.apple.WindowManager"]).values)
 case "dock":
  out["roots"]=snapshot(["com.apple.dock"],depth:3)
 case "notification":
  let ids=["com.apple.notificationcenterui","com.apple.NotificationCenter"]
  let before=windowGeometry(ids)
  let status=command("/usr/bin/osascript",["-e","display notification \"Synthetic LP26 geometry control.\" with title \"LP26 Pass 30\""])
  out["syntheticCommandStatus"]=Int(status)
  if status==0 {
   // Only newly appearing window geometry. No prior-window content retained.
   var frames=[[String:Any]]()
   let t=ProcessInfo.processInfo.systemUptime
   for _ in 0..<24 {
    let q=windowGeometry(ids)
    frames.append(["elapsed":ProcessInfo.processInfo.systemUptime-t,"newGeometry":q.filter{before[$0.key]==nil}.values.map{$0}])
    Thread.sleep(forTimeInterval:0.25)
   }
   out["frames"]=frames
  }
 default:break
 }
}
FileHandle.standardOutput.write(try JSONSerialization.data(withJSONObject:out,options:[.sortedKeys]))

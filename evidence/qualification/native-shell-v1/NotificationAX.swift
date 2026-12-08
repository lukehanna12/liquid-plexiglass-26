import AppKit
import ApplicationServices
import Foundation
func attr(_ el:AXUIElement,_ key:String)->CFTypeRef? {
 var v:CFTypeRef?;return AXUIElementCopyAttributeValue(el,key as CFString,&v) == .success ? v : nil
}
func candidates(_ el:AXUIElement,_ depth:Int,_ budget:inout Int)->[[String:Any]] {
 budget-=1
 let role=attr(el,kAXRoleAttribute) as? String ?? "unavailable"
 var o=[[String:Any]]()
 // Geometry only: never title, value, text, label or notification content.
 if let p=attr(el,kAXPositionAttribute),let s=attr(el,kAXSizeAttribute),CFGetTypeID(p)==AXValueGetTypeID(),CFGetTypeID(s)==AXValueGetTypeID() {
  var pt=CGPoint.zero,sz=CGSize.zero
  if AXValueGetValue(p as! AXValue,.cgPoint,&pt),AXValueGetValue(s as! AXValue,.cgSize,&sz),sz.width>=250,sz.width<=650,sz.height>=40,sz.height<=250 {
   o.append(["role":role,"rect":[pt.x,pt.y,sz.width,sz.height]])
  }
 }
 if depth>0,budget>0,let children=attr(el,kAXChildrenAttribute) as? [AXUIElement] {
  for c in children.prefix(64) where budget>0 {o+=candidates(c,depth-1,&budget)}
 }
 return o
}
func snapshot()->[[String:Any]] {
 let ids=["com.apple.notificationcenterui","com.apple.NotificationCenter"]
 var o=[[String:Any]]()
 for id in ids {
  for app in NSRunningApplication.runningApplications(withBundleIdentifier:id) {
   let root=AXUIElementCreateApplication(app.processIdentifier)
   AXUIElementSetMessagingTimeout(root,0.2)
   var budget=120
   o+=candidates(root,5,&budget)
  }
 }
 return o
}
func signature(_ x:[String:Any])->String {
 let data=try! JSONSerialization.data(withJSONObject:x,options:[.sortedKeys])
 return String(data:data,encoding:.utf8)!
}
var output:[String:Any]=["schema":1,"target":"25F80 arm64","trusted":AXIsProcessTrusted()]
if AXIsProcessTrusted() {
 var cases=[[String:Any]]()
 let messages=["Short owned probe.",String(repeating:"Synthetic content for bounded geometry. ",count:6)]
 for (i,body) in messages.enumerated() {
  let baseline=Set(snapshot().map(signature))
  let p=Process();p.executableURL=URL(fileURLWithPath:"/usr/bin/osascript");p.arguments=["-e","display notification \""+body+"\" with title \"LP26 synthetic geometry "+String(i)+"\""]
  p.standardOutput=FileHandle.nullDevice;p.standardError=FileHandle.nullDevice
  try p.run();p.waitUntilExit()
  var frames=[[String:Any]]()
  if p.terminationStatus==0 {
   let start=ProcessInfo.processInfo.systemUptime
   for _ in 0..<24 {
    let v=snapshot().filter{!baseline.contains(signature($0))}
    frames.append(["elapsed":ProcessInfo.processInfo.systemUptime-start,"newCandidates":v])
    Thread.sleep(forTimeInterval:0.22)
   }
  }
  cases.append(["contentCase":i,"commandStatus":p.terminationStatus,"frames":frames])
  if p.terminationStatus != 0 {break}
 }
 output["cases"]=cases
}
FileHandle.standardOutput.write(try JSONSerialization.data(withJSONObject:output,options:[.sortedKeys]))

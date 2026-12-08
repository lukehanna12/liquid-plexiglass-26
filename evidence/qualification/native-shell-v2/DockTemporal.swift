import AppKit
import ApplicationServices
import Foundation
import CoreGraphics

// Only public AX role/subrole/geometry; no titles, values, app names or artwork.
func attr(_ e:AXUIElement,_ k:String)->CFTypeRef? {
 var v:CFTypeRef?
 return AXUIElementCopyAttributeValue(e,k as CFString,&v) == .success ? v:nil
}
func rect(_ e:AXUIElement)->[Double]? {
 guard let p=attr(e,kAXPositionAttribute),let s=attr(e,kAXSizeAttribute),CFGetTypeID(p)==AXValueGetTypeID(),CFGetTypeID(s)==AXValueGetTypeID() else{return nil}
 var pt=CGPoint.zero,sz=CGSize.zero
 guard AXValueGetValue(p as! AXValue,.cgPoint,&pt),AXValueGetValue(s as! AXValue,.cgSize,&sz) else{return nil}
 return [pt.x,pt.y,sz.width,sz.height]
}
func snap()->[String:Any] {
 guard let a=NSRunningApplication.runningApplications(withBundleIdentifier:"com.apple.dock").first else{return ["available":false]}
 let root=AXUIElementCreateApplication(a.processIdentifier)
 AXUIElementSetMessagingTimeout(root,0.5)
 guard let list=(attr(root,kAXChildrenAttribute) as? [AXUIElement])?.first(where:{attr($0,kAXRoleAttribute) as? String=="AXList"}),
 let r=rect(list),let items=attr(list,kAXChildrenAttribute) as? [AXUIElement] else{return ["available":false]}
 return ["available":true,"rect":r,"items":items.prefix(256).compactMap{e -> [String:Any]? in
  guard let b=rect(e) else{return nil}
  return ["subrole":attr(e,kAXSubroleAttribute) as? String ?? "unknown","rect":b]
 }]
}
func settle(_ seconds:Double){RunLoop.current.run(until:Date().addingTimeInterval(seconds))}
func prefs()->[String:Any]{
 let p=UserDefaults(suiteName:"com.apple.dock")
 var d:[String:Any]=[:]
 for k in ["orientation","tilesize","magnification","largesize","autohide","minimize-to-application","show-recents"]{
  if let v=p?.object(forKey:k){d[k]=v}
 }
 return d
}
let app=NSApplication.shared
let before=prefs(),trusted=AXIsProcessTrusted()
let initial=snap()
var result:[String:Any]=["schema":1,"target":"25F80 arm64","trusted":trusted,"settingsBefore":before,"initial":initial]
if trusted && (before["minimize-to-application"] as? Bool != true) {
 let prior=NSWorkspace.shared.frontmostApplication
 app.setActivationPolicy(.accessory)
 app.finishLaunching()
 var windows:[NSWindow]=[]
 var frames:[[String:Any]]=[]
 // Ordinary owned windows only. No user configuration changes.
 for count in [0,3,1,4,0] {
  let started=ProcessInfo.processInfo.systemUptime
  while windows.count<count {
   let w=NSWindow(contentRect:NSRect(x:80,y:160,width:160,height:100),styleMask:[.titled,.closable,.miniaturizable],backing:.buffered,defer:false)
   w.isReleasedWhenClosed=false
   w.title="LP26 synthetic"
   w.orderFront(nil)
   w.miniaturize(nil)
   windows.append(w)
   settle(0.02)
  }
  while windows.count>count {
   let w=windows.removeLast();w.close();settle(0.02)
  }
  var samples:[[String:Any]]=[]
  for _ in 0..<12 {
   let start=ProcessInfo.processInfo.systemUptime-started
   let q=snap()
   samples.append(["start":start,"end":ProcessInfo.processInfo.systemUptime-started,"snapshot":q])
   settle(0.045)
  }
  settle(0.65)
  let s=snap()
  settle(0.18)
  let repeatSample=snap()
  frames.append(["ownedCount":count,"miniaturizedCount":windows.filter{$0.isMiniaturized}.count,"first":s,"second":repeatSample,"samples":samples])
 }
 windows.forEach{$0.close()}
 settle(0.8)
 result["frames"]=frames
 result["restored"]=snap()
 if let prior=prior,NSWorkspace.shared.frontmostApplication?.processIdentifier==ProcessInfo.processInfo.processIdentifier{result["restoredPreviousFocus"]=prior.activate(options:[])}
}
result["settingsAfter"]=prefs()
if let main=NSScreen.main{result["screen"]=[main.frame.origin.x,main.frame.origin.y,main.frame.width,main.frame.height];result["scale"]=main.backingScaleFactor}
FileHandle.standardOutput.write(try JSONSerialization.data(withJSONObject:result,options:[.sortedKeys]))

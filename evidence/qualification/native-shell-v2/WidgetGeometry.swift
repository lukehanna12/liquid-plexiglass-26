import AppKit
import CoreGraphics
import ApplicationServices
import Foundation
// Geometry only. Include desktop-element windows rather than excluding them.
// Filter to known system hosts; never request titles, content or pixels.
let systemIDs:Set<String>=["com.apple.WindowManager","com.apple.notificationcenterui","com.apple.NotificationCenter","com.apple.dock"]
let hosts=NSWorkspace.shared.runningApplications.filter{a in
 guard let id=a.bundleIdentifier else{return false}
 return systemIDs.contains(id) || id.hasPrefix("com.apple.") && id.lowercased().contains("widget")
}
let map=Dictionary(uniqueKeysWithValues:hosts.map{($0.processIdentifier,$0.bundleIdentifier!)})
func sample(_ option:CGWindowListOption)->[[String:Any]]{
 let rows=CGWindowListCopyWindowInfo(option,kCGNullWindowID) as? [[String:Any]] ?? []
 return rows.compactMap{row in
  guard let pid=row[kCGWindowOwnerPID as String] as? Int32,let host=map[pid],let b=row[kCGWindowBounds as String] as? [String:Double],
   let x=b["X"],let y=b["Y"],let w=b["Width"],let h=b["Height"] else{return nil}
  // Disclose only possible widget-sized system surfaces, not other windows.
  guard w>=120,w<=800,h>=120,h<=800 else{return nil}
  return ["host":host,"rect":[x,y,w,h],"layer":row[kCGWindowLayer as String] as? Int ?? 0,"alpha":row[kCGWindowAlpha as String] as? Double ?? 0,"onscreen":row[kCGWindowIsOnscreen as String] as? Bool ?? false]
 }
}
let out:[String:Any]=["schema":1,"target":"25F80 arm64","hostCount":hosts.count,"onScreen":sample(.optionOnScreenOnly),"all":sample(.optionAll)]
FileHandle.standardOutput.write(try JSONSerialization.data(withJSONObject:out,options:[.sortedKeys]))

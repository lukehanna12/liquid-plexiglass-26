import AppKit
import CoreGraphics
import Foundation
let owners = Set(NSRunningApplication.runningApplications(withBundleIdentifier:"com.apple.Spotlight").map{$0.processIdentifier} + NSRunningApplication.runningApplications(withBundleIdentifier:"com.apple.apps.launcher").map{$0.processIdentifier})
let raw = CGWindowListCopyWindowInfo([.optionOnScreenOnly],kCGNullWindowID) as? [[String:Any]] ?? []
let matching=raw.compactMap { d -> [Double]? in
 guard let pid=d[kCGWindowOwnerPID as String] as? Int32,owners.contains(pid),let r=d[kCGWindowBounds as String] as? [String:Double],let w=r["Width"],let h=r["Height"],(w==844 && h==577)||(w==924 && h==657) else{return nil}
 return [r["X"] ?? 0,r["Y"] ?? 0,w,h]
}
let obj:[String:Any]=["schema":1,"scope":"Read-only on-screen WindowServer geometry of known Spotlight/Apps hosts, only exact previously observed panel dimensions. No names or user content.","matchingPanelRects":matching]
print(String(data:try JSONSerialization.data(withJSONObject:obj,options:[.prettyPrinted,.sortedKeys]),encoding:.utf8)!)

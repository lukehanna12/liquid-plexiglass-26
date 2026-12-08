import AppKit
import ApplicationServices
import CoreText
import Foundation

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
func candidates(_ e:AXUIElement,_ depth:Int,_ budget:inout Int)->[(AXUIElement,[Double])]{
 budget-=1
 var a:[(AXUIElement,[Double])]=[]
 if attr(e,kAXRoleAttribute) as? String=="AXGroup",let r=rect(e),r[2]>=250,r[2]<=650,r[3]>=40,r[3]<=280 {a.append((e,r))}
 if depth>0,budget>0,let kids=attr(e,kAXChildrenAttribute) as? [AXUIElement]{
  for c in kids.prefix(64) where budget>0{a+=candidates(c,depth-1,&budget)}
 }
 return a
}
func snapshot()->[(AXUIElement,[Double])]{
 let ids=["com.apple.notificationcenterui","com.apple.NotificationCenter"]
 var a:[(AXUIElement,[Double])]=[]
 for id in ids {
  for app in NSRunningApplication.runningApplications(withBundleIdentifier:id){
   let root=AXUIElementCreateApplication(app.processIdentifier)
   AXUIElementSetMessagingTimeout(root,0.25)
   var budget=150;a+=candidates(root,6,&budget)
  }
 }
 return a
}
// Only geometry of the newly associated synthetic group. No private labels,
// values, text, descriptions, identifiers or contents are requested.
func tree(_ e:AXUIElement,_ depth:Int,_ budget:inout Int)->[String:Any] {
 budget-=1
 var o:[String:Any]=["role":attr(e,kAXRoleAttribute) as? String ?? "unavailable"]
 if let r=rect(e){o["rect"]=r}
 if depth>0,budget>0,let kids=attr(e,kAXChildrenAttribute) as? [AXUIElement] {
  var ch:[[String:Any]]=[]
  for c in kids.prefix(32) where budget>0{ch.append(tree(c,depth-1,&budget))}
  o["children"]=ch
 }
 return o
}
func lineMetrics(_ s:String,_ size:Double,_ weight:NSFont.Weight)->[String:Any]{
 let f=NSFont.systemFont(ofSize:size,weight:weight)
 let a=NSAttributedString(string:s,attributes:[.font:f])
 let l=CTLineCreateWithAttributedString(a)
 var asc:CGFloat=0,desc:CGFloat=0,lead:CGFloat=0
 let adv=CTLineGetTypographicBounds(l,&asc,&desc,&lead)
 let ts=CTTypesetterCreateWithAttributedString(a)
 var breaks:[String:[Int]]=[:]
 for w in [240,248,252,256,260,264,268,272,276,280,284,288,292,296,300,304,308,312] {
  var i=0,lines:[Int]=[]
  while i<a.length && lines.count<64{
   let n=max(1,CTTypesetterSuggestLineBreak(ts,i,Double(w)))
   i+=n;lines.append(i)
  }
  breaks[String(w)]=lines
 }
 return ["advance":adv,"ascent":asc,"descent":desc,"leading":lead,"breaks":breaks]
}
let discovery:[(String,String)]=[
 ("LP26","Short."),
 ("LP26",String(repeating:"W",count:35)),
 ("LP26",String(repeating:"i",count:80)),
 ("LP26",String(repeating:"Synthetic content for bounded geometry. ",count:2)),
 ("LP26",String(repeating:"Synthetic content for bounded geometry. ",count:4)),
 ("LP26","Line one\nLine two\nLine three"),
 ("LP26","Line one\nLine two\nLine three\nLine four\nLine five\nLine six"),
 (String(repeating:"Wide title ",count:12),"Short.")
]
let heldout:[(String,String)]=[
 ("LP26","One two three four five six seven eight nine ten eleven twelve."),
 ("LP26",String(repeating:"W",count:18)),
 ("LP26",String(repeating:"W",count:55)),
 ("LP26",String(repeating:"i",count:120)),
 ("LP26","A\nB"),
 ("LP26","A\nB\nC\nD"),
 ("LP26",String(repeating:"Synthetic short words. ",count:9)),
 (String(repeating:"W",count:45),"Two lines\nSecond line")
]
let isHeld=CommandLine.arguments.dropFirst().first=="heldout"
var result:[String:Any]=["schema":1,"target":"25F80 arm64","trusted":AXIsProcessTrusted(),"partition":isHeld ? "heldout":"discovery"]
if AXIsProcessTrusted() {
 var cases:[[String:Any]]=[]
 for (i,pair) in (isHeld ? heldout:discovery).enumerated(){
  let baseline=snapshot()
  // Only synthetic content generated here is retained.
  let process=Process()
  process.executableURL=URL(fileURLWithPath:"/usr/bin/osascript")
  // argv avoids embedding strings in AppleScript source.
  process.arguments=["-e","on run argv","-e","display notification (item 2 of argv) with title (item 1 of argv)","-e","end run","--",pair.0,pair.1]
  process.standardOutput=FileHandle.nullDevice;process.standardError=FileHandle.nullDevice
  try process.run();process.waitUntilExit()
  var frames:[[String:Any]]=[],oneTree:[String:Any]?=nil,ambiguous=0,seen=false,missing=0
  let start=ProcessInfo.processInfo.systemUptime
  if process.terminationStatus==0 {
   for j in 0..<80{
    let v=snapshot().filter{e,r in !baseline.contains(where:{CFEqual($0.0,e) || $0.1==r})}
    if v.count==1{
     seen=true;missing=0
     let r=v[0].1
     frames.append(["elapsed":ProcessInfo.processInfo.systemUptime-start,"rect":r])
     if oneTree==nil && r[0]<1400 && r[0]>1200 {
      var budget=64;oneTree=tree(v[0].0,4,&budget)
     }
    }else{
     if v.count>1{ambiguous+=1}
     if seen && v.isEmpty{missing+=1}
     frames.append(["elapsed":ProcessInfo.processInfo.systemUptime-start,"candidateCount":v.count])
    }
    if missing>=3{break}
    Thread.sleep(forTimeInterval:0.12)
   }
  }
  var metrics:[String:Any]=[:]
  for size in [11.0,12.0,13.0,14.0]{
   metrics[String(size)]=["title":lineMetrics(pair.0,size,.semibold),"body":lineMetrics(pair.1,size,.regular)]
  }
  var record:[String:Any]=["index":i,"title":pair.0,"body":pair.1,"status":process.terminationStatus,"frames":frames,"ambiguous":ambiguous,"metrics":metrics]
  if let t=oneTree{record["settledTree"]=t}
  cases.append(record)
  if process.terminationStatus != 0 {break}
  Thread.sleep(forTimeInterval:0.35)
 }
 result["cases"]=cases
}
FileHandle.standardOutput.write(try JSONSerialization.data(withJSONObject:result,options:[.sortedKeys]))

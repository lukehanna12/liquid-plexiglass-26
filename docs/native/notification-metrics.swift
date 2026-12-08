// Requested synthetic/host-owned strings only. This provides independent
// pre-cap CoreText line metrics; it is not Notification Center's private text
// renderer or an unrestricted font-selection contract.
import Foundation
import AppKit
import CoreText
let input=FileHandle.standardInput.readDataToEndOfFile()
guard input.count<=32768,let q=try JSONSerialization.jsonObject(with:input) as? [String:String],let title=q["title"],let body=q["body"],!title.isEmpty,!body.isEmpty,title.utf16.count<=4096,body.utf16.count<=4096,!title.contains("\t"),!body.contains("\t"),!title.contains("\r"),!body.contains("\r"),!title.hasSuffix("\n"),!body.hasSuffix("\n") else{fatalError("Expected nonempty requested title and body, no tabs/CR or terminal newline")}
func breaks(_ text:String,_ weight:NSFont.Weight)->[Int]{
 let font=NSFont.systemFont(ofSize:13,weight:weight)
 let a=NSAttributedString(string:text,attributes:[.font:font])
 let ts=CTTypesetterCreateWithAttributedString(a)
 var i=0,lines:[Int]=[]
 while i<a.length {
  let n=CTTypesetterSuggestLineBreak(ts,i,274)
  guard n>0 else{fatalError("Unresolved line break")}
  i+=n;lines.append(i)
 }
 return lines
}
let t=breaks(title,.semibold),b=breaks(body,.regular),u=Array(body.utf16)
let hard=b.count>4 ? b.prefix(4).filter{u[$0-1]==10}.count : 0
let out:[String:Any]=["titleLines":t.count,"bodyLines":b.count,"bodyPrefixHardBreaks":hard]
FileHandle.standardOutput.write(try JSONSerialization.data(withJSONObject:out,options:[.sortedKeys]))

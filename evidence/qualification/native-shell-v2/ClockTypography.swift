import Foundation
import AppKit
import CoreText
import CoreGraphics
let rows=(try JSONSerialization.jsonObject(with:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1]))) as! [String:Any])["rows"] as! [[String:Any]]
var out:[[String:Any]]=[]
for r in rows{
 let declared=(r["declaredSize"] as! NSNumber).doubleValue
 let epoch=(r["syntheticEpoch"] as! NSNumber).doubleValue
 let hour24=(r["hour24"] as! NSNumber).boolValue
 let formatter=DateFormatter();formatter.dateFormat=hour24 ? "HH:mm":"h:mm"
 let text=formatter.string(from:Date(timeIntervalSince1970:epoch))
 // Public synthetic formatting only; no actual user's clock date or locale
 // identifier is recorded. CoreText glyph path bounds, not outlines/assets.
 for s in (declared==0 ? [13.0,14,15,16,17]:[declared]) {
  for tabular in [false,true] {
   let font=tabular ? NSFont.monospacedDigitSystemFont(ofSize:s,weight:.regular):NSFont.systemFont(ofSize:s,weight:.regular)
   let line=CTLineCreateWithAttributedString(NSAttributedString(string:text,attributes:[.font:font]))
   let b=CTLineGetBoundsWithOptions(line,[.useGlyphPathBounds])
   let a=CTLineGetTypographicBounds(line,nil,nil,nil)
   out.append(["declaredSize":declared,"width":r["width"]!,"hour24":hour24,"syntheticEpoch":epoch,"text":text,"size":s,"tabular":tabular,"font":font.fontName,"advance":a,"ink":[b.origin.x,b.origin.y,b.width,b.height]])
  }
 }
}
FileHandle.standardOutput.write(try JSONSerialization.data(withJSONObject:["schema":1,"target":"25F80 arm64","rows":out],options:[.sortedKeys]))

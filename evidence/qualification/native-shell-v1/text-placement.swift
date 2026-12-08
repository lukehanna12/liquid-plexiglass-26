import AppKit
import CoreText
import Foundation
let strings = ["12:34", "08:59", "١٢:٣٤", "۱۲:۳۴", "12:34 AM", "09:41 PM", " 08:59 ", "12:34\u{0301}", "12:34\u{200F}", "１２:３４"]
let sizes: [CGFloat] = [8,17,19.8178,28,51.75,63,69.75,96,157.5,240]
let fractions: [CGFloat] = [0,0.25,0.5,0.75,1]
var rows: [[String:Any]] = []
for (i,text) in strings.enumerated() {
 for size in sizes {
  let font = NSFont.systemFont(ofSize:size, weight:.regular) as CTFont
  let line = CTLineCreateWithAttributedString(NSAttributedString(string:text,attributes:[NSAttributedString.Key(kCTFontAttributeName as String):font]))
  var asc:CGFloat=0, desc:CGFloat=0, leading:CGFloat=0
  let advance = CTLineGetTypographicBounds(line,&asc,&desc,&leading)
  let trailing = CTLineGetTrailingWhitespaceWidth(line)
  for width in [max(0,advance-13.25), advance, advance+37.125, advance+121.75] {
   for f in fractions {
    rows.append(["textIndex":i,"size":Double(size),"font":CTFontCopyPostScriptName(font) as String,"advance":advance,"trailing":trailing,"ascent":Double(asc),"descent":Double(desc),"leading":Double(leading),"width":width,"flush":Double(f),"offset":CTLineGetPenOffsetForFlush(line,Double(f),width)])
   }
  }
 }
}
let out:[String:Any] = ["schema":1,"target":"25F80 arm64","strings":strings,"rows":rows]
FileHandle.standardOutput.write(try JSONSerialization.data(withJSONObject:out,options:[.sortedKeys]))

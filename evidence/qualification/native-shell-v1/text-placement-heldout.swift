import AppKit
import CoreText
import Foundation
let strings = ["23:07", "٠٧:٥٨ ", "۰۱:۲۳", "5:03\u{202f}PM", "08:21\u{200f}", "    ", "", "12:59\u{00a0}", "12:59\t", "  16:41", "７:５９", "07:41\u{0308} "]
let sizes: [CGFloat] = [9.25,16.99,17.01,23.375,31.2,58.125,71.875,95.99,96.01,211.625]
let fractions: [CGFloat] = [0,0.125,0.3,0.5,0.73,0.9,1]
var rows: [[String:Any]] = []
for (i,text) in strings.enumerated() {
 for size in sizes {
  let font = NSFont.systemFont(ofSize:size, weight:.regular) as CTFont
  let line = CTLineCreateWithAttributedString(NSAttributedString(string:text,attributes:[NSAttributedString.Key(kCTFontAttributeName as String):font]))
  var asc:CGFloat=0, desc:CGFloat=0, leading:CGFloat=0
  let advance = CTLineGetTypographicBounds(line,&asc,&desc,&leading)
  let trailing = CTLineGetTrailingWhitespaceWidth(line)
  for width in [0,17.375,99.125,317.8125,advance+0.125] {
   for f in fractions {
    rows.append(["textIndex":i,"size":Double(size),"font":CTFontCopyPostScriptName(font) as String,"advance":advance,"trailing":trailing,"ascent":Double(asc),"descent":Double(desc),"leading":Double(leading),"width":width,"flush":Double(f),"offset":CTLineGetPenOffsetForFlush(line,Double(f),width)])
   }
  }
 }
}
let out:[String:Any] = ["schema":1,"target":"25F80 arm64","strings":strings,"rows":rows]
FileHandle.standardOutput.write(try JSONSerialization.data(withJSONObject:out,options:[.sortedKeys]))

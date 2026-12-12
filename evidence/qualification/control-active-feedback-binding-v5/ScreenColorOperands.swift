import AppKit
import CoreGraphics
import Foundation
let input=try JSONSerialization.jsonObject(with:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1]))) as! [String:Any]
let rows=input["colors"] as! [[String:Any]]
let screen=NSScreen.main!,ss=screen.colorSpace!.cgColorSpace!,source=CGColorSpace(name:CGColorSpace.sRGB)!
let spaces:[(String,CGColorSpace)]=[("screen",ss),("displayP3",CGColorSpace(name:CGColorSpace.displayP3)!),("extendedDisplayP3",CGColorSpace(name:CGColorSpace.extendedDisplayP3)!),("extendedLinearDisplayP3",CGColorSpace(name:CGColorSpace.extendedLinearDisplayP3)!)]
var r=[[String:Any]]()
for row in rows {
 let rgb=row["rgb"] as! [Double]
 let c=CGColor(colorSpace:source,components:(rgb+[1]).map{CGFloat($0)})!
 var vals=[String:Any]()
 for (name,sp) in spaces{var q=[String:[CGFloat]]();for (n,i) in [("default",CGColorRenderingIntent.defaultIntent),("relative",.relativeColorimetric),("absolute",.absoluteColorimetric),("perceptual",.perceptual),("saturation",.saturation)]{q[n]=c.converted(to:sp,intent:i,options:nil)!.components!};vals[name]=q}
 r.append(["rgb":rgb,"conversions":vals])
}
let result:[String:Any]=["screen":screen.localizedName,"colorSpace":String(describing:ss.name),"profile":screen.colorSpace!.localizedName ?? "", "rows":r]
print(String(data:try JSONSerialization.data(withJSONObject:result,options:[.sortedKeys]),encoding:.utf8)!)

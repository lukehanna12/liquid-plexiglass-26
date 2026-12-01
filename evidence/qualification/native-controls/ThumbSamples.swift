import AppKit
let rep=NSBitmapImageRep(data:try! Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1])))!
func rgb(_ x:Double,_ y:Double)->[Double]{
 let c=rep.colorAt(x:Int(x*Double(rep.pixelsWide)/340),y:Int(y*Double(rep.pixelsHigh)/180))!.usingColorSpace(.extendedSRGB)!
 return [c.redComponent,c.greenComponent,c.blueComponent,c.alphaComponent]
}
var s=[[Double]]()
for dy in stride(from:-24.0,through:24.0,by:1.0){for dx in stride(from:-24.0,through:24.0,by:2.0){s.append([dx+0.25,dy+0.25]+rgb(115+dx,90+dy))}}
let data=try! JSONSerialization.data(withJSONObject:["body":rgb(115,90),"background":rgb(115,60),"samples":s],options:[.sortedKeys])
print(String(data:data,encoding:.utf8)!)

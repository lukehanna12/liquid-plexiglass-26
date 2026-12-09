import Foundation
import SwiftUI
import AppKit
import CoreGraphics
import Metal
@main struct Producer {
 @MainActor static func main() {
  precondition(MTLCreateSystemDefaultDevice()?.name=="Apple M2")
  let src:[Color.RGBColorSpace]=[.sRGB,.sRGBLinear,.displayP3]
  let dest=[CGColorSpace.extendedSRGB,CGColorSpace.extendedLinearSRGB,CGColorSpace.extendedLinearDisplayP3].map{CGColorSpace(name:$0)!}
  let palettes=[[[0.25,0.5,0.75,1],[0.9,0.2,0.1,0.625],[0.17,0.39,0.93,0.125],[0.72,0.11,0.46,1]],[[0.95,0.04,0.7,0.5],[0.05,0.85,0.2,1],[0.2,0.8,0.15,0.875],[0.42,0.17,0.63,0.25]]]
  let env=EnvironmentValues()
  var rows=[[String:Any]]()
  for (p,palette) in palettes.enumerated() {
   for (s,space) in src.enumerated() {
    for (j,v) in palette.enumerated() {
     let c=Color(space,red:v[0],green:v[1],blue:v[2],opacity:v[3])
     let r=c.resolveHDR(in:env)
     let e=[r.red,r.green,r.blue,r.opacity]
     let l=[r.linearRed,r.linearGreen,r.linearBlue,r.opacity]
     let cg=CGColor(colorSpace:dest[0],components:e.map{CGFloat($0)})!
     let conv=dest.map{space in cg.converted(to:space,intent:.defaultIntent,options:nil)!.components!}
     rows.append(["p":p+1,"s":s,"j":j,"encoded":e.map(\.bitPattern),"linear":l.map(\.bitPattern),"converted":conv])
    }
   }
  }
  // Independent public conversion basis controls. No private ColorSync profile or memory reads.
  for (i,v) in [[1.0,0,0,1],[0,1,0,1],[0,0,1,1],[0.5,0.5,0.5,1],[0.3,-0.1,0.2,1]].enumerated() {
   let cg=CGColor(colorSpace:dest[1],components:v.map{CGFloat($0)})!
   let conv=cg.converted(to:dest[2],intent:.defaultIntent,options:nil)!.components!
   rows.append(["basis":i,"input":v,"converted":conv])
  }
  let data=try! JSONSerialization.data(withJSONObject:rows,options:[.sortedKeys])
  print(String(decoding:data,as:UTF8.self))
 }
}

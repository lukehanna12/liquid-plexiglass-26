import Foundation
import CoreGraphics
import Metal
@main struct MatrixProbe {
 static func main() throws {
  precondition(MTLCreateSystemDefaultDevice()?.name=="Apple M2")
  let src=CGColorSpace(name:CGColorSpace.extendedLinearSRGB)!
  let dst=CGColorSpace(name:CGColorSpace.extendedLinearDisplayP3)!
  let input=try String(contentsOfFile:CommandLine.arguments[1],encoding:.utf8).split(separator:"\n")
  for line in input {
   let rgb=line.split(separator:" ").map{Float(bitPattern:UInt32($0,radix:16)!)}
   let cg=CGColor(colorSpace:src,components:rgb.map{CGFloat($0)}+[1])!
   let out=cg.converted(to:dst,intent:.defaultIntent,options:nil)!.components!
   print(out.prefix(3).map{String(format:"%08x",Float($0).bitPattern)}.joined(separator:" "))
  }
 }
}

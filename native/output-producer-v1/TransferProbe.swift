import Foundation
import CoreGraphics
import Metal
@main struct TransferProbe {
 static func main() throws {
  precondition(MTLCreateSystemDefaultDevice()?.name=="Apple M2")
  let src=CGColorSpace(name:CGColorSpace.extendedSRGB)!
  let dst=CGColorSpace(name:CGColorSpace.extendedLinearSRGB)!
  let p3=CGColorSpace(name:CGColorSpace.extendedLinearDisplayP3)!
  for (name,space) in [("src",src),("dst",dst),("p3",p3)] {
    if let icc=space.copyICCData() as Data? {try icc.write(to:URL(fileURLWithPath:CommandLine.arguments[2]+"/"+name+".icc"))}
  }
  let input=try String(contentsOfFile:CommandLine.arguments[1],encoding:.utf8).split(separator:"\n")
  for line in input {
   let x=Float(bitPattern:UInt32(line,radix:16)!)
   let cg=CGColor(colorSpace:src,components:[CGFloat(x),0,0,1])!
   let out=cg.converted(to:dst,intent:.defaultIntent,options:nil)!.components!
   print(out.prefix(3).map{String(format:"%08x",Float($0).bitPattern)}.joined(separator:" "))
  }
 }
}

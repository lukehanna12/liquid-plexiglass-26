import SwiftUI
import Foundation
@main struct EncodeProbe {
 @MainActor static func main() throws {
  let env=EnvironmentValues()
  for l in try String(contentsOfFile:CommandLine.arguments[1],encoding:.utf8).split(separator:"\n") {
   let x=Float(bitPattern:UInt32(l,radix:16)!)
   let r=Color(.sRGBLinear,red:Double(x),green:0,blue:0,opacity:0.625).resolveHDR(in:env)
   print(String(format:"%08x %08x",r.linearRed.bitPattern,r.red.bitPattern))
  }
 }
}

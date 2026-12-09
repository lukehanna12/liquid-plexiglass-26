import SwiftUI
import AppKit
import CoreGraphics
import Foundation
import Metal

@main struct ColorProbe {
 @MainActor static func main() throws {
  precondition(ProcessInfo.processInfo.operatingSystemVersionString.contains("26.5.1"))
  precondition(MTLCreateSystemDefaultDevice()?.name == "Apple M2")
  let spaces:[Color.RGBColorSpace] = [.sRGB,.sRGBLinear,.displayP3]
  let colors:[[Double]] = [[0.25,0.50,0.75],[0.9,0.2,0.1],[1.25,0.02,0.8],[-0.1,0.6,1.2],[0.04045,0.0031308,0.5],[0.003,0.8,0.2],[0.17,0.39,0.93],[0.72,0.11,0.46]]
  let alphas:[Double] = [0,0.125,0.5,0.875,1]
  let modes:[ColorRenderingMode?] = [nil,.nonLinear,.linear,.extendedLinear]
  let env=EnvironmentValues()
  let w:(Float)->String = {String(format:"%08x",$0.bitPattern)}
  for (s,space) in spaces.enumerated() {
   for (i,c) in colors.enumerated() {
    for alpha in alphas {
     let color=Color(space,red:c[0],green:c[1],blue:c[2],opacity:alpha)
     let resolved=color.resolveHDR(in:env)
     let lanes=[resolved.linearRed,resolved.linearGreen,resolved.linearBlue,resolved.opacity].map(w)
     for (m,mode) in modes.enumerated() {
      let renderer=ImageRenderer(content:color.frame(width:8,height:8))
      renderer.scale=1
      if let mode {renderer.colorMode=mode}
      guard let im=renderer.cgImage,let data=im.dataProvider?.data else { fatalError("no image") }
      let length=im.bitsPerPixel/8
      let offset=im.bytesPerRow*4+4*length
      let p=CFDataGetBytePtr(data)!
      let pixel=(0..<length).map{String(format:"%02x",p[offset+$0])}.joined()
      let name=im.colorSpace?.name.map{$0 as String} ?? "unnamed"
      let all=(0..<im.height).allSatisfy{y in (0..<im.width).allSatisfy{x in (0..<length).allSatisfy{k in p[y*im.bytesPerRow+x*length+k] == p[offset+k]}}}
      print([String(s),String(i),String(alpha),String(m),lanes.joined(separator:":"),name,String(im.bitsPerComponent),String(im.bitsPerPixel),String(im.bitmapInfo.rawValue),String(im.alphaInfo.rawValue),pixel,String(all)].joined(separator:"\t"))
     }
    }
   }
  }
 }
}

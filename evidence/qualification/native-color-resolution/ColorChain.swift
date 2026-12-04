import SwiftUI
import Foundation
func word(_ x:Float)->String{String(format:"%08x",x.bitPattern)}
func emit(_ o:[String:Any]){print(String(decoding:try! JSONSerialization.data(withJSONObject:o,options:[.sortedKeys]),as:UTF8.self))}
var seed:UInt64=0x7069ac12
func rnd()->Double{seed=seed &* 6364136223846793005 &+ 1442695040888963407;return Double(seed>>11)/9007199254740992}
var env=EnvironmentValues()
let edges:[Double] = [-2,-1,-0.04045,-0.0031308,-0.0,0,0.0031308,0.04045,0.5,1,2,4]
for i in 0..<1024 {
 let c:[Double]=i<edges.count ? [edges[i],edges[(i+3)%edges.count],edges[(i+7)%edges.count]] : [rnd()*2-0.5,rnd()*2-0.5,rnd()*2-0.5]
 let alpha:[Double]=[-0.5,0,0.125,0.5,1,1.5]
 let a=alpha[i%alpha.count]
 for (name,space) in [("srgb",Color.RGBColorSpace.sRGB),("linear",.sRGBLinear),("p3",.displayP3)] {
  let color=Color(space,red:c[0],green:c[1],blue:c[2],opacity:a)
  env.colorScheme = i%2==0 ? .light:.dark
  let r=color.resolve(in:env)
  let h=color.resolveHDR(in:env)
  let v=h.animatableData
  let payload=withUnsafeBytes(of:v){$0.prefix(20).map{String(format:"%02x",$0)}.joined()}
  emit(["id":i,"space":name,"input":(c+[a]).map{word(Float($0))},"r":[r.linearRed,r.linearGreen,r.linearBlue,r.opacity].map(word),"hdr":[h.linearRed,h.linearGreen,h.linearBlue,h.opacity].map(word),"head":h.headroom.map(word) ?? "nil","payload":payload])
 }
}

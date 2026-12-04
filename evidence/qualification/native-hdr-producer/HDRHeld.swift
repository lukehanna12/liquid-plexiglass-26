import SwiftUI
import Foundation
func words<T>(_ x:T)->String{withUnsafeBytes(of:x){$0.prefix(MemoryLayout<T>.size).map{String(format:"%02x",$0)}.joined()}}
func emit(_ x:[String:Any]){print(String(decoding:try! JSONSerialization.data(withJSONObject:x,options:[.sortedKeys]),as:UTF8.self))}
typealias C=Color.ResolvedHDR
typealias V=C.AnimatableData
func raw(_ c:C)->[String]{[c.linearRed,c.linearGreen,c.linearBlue,c.opacity].map(words)+[c.headroom.map(words) ?? "nil"]}
func resolved(_ x:[Float],_ h:Float?)->C{C(Color.Resolved(colorSpace:.sRGBLinear,red:x[0],green:x[1],blue:x[2],opacity:x[3]),headroom:h)}
func run(){
 print("SIZE",MemoryLayout<V>.size,MemoryLayout<V>.stride)
 var seed:UInt64=0x5fa9cc12
 func random()->Float{seed=seed &* 6364136223846793005 &+ 1442695040888963407;return Float(Double(seed>>11)/9007199254740992)}
 let headrooms:[Float?]=[nil,0,0.125,0.75,1.25,4,12,32,-2]
 let alphas:[Float]=[0,0.0000001,0.000001,0.25,1,1.5,-0.25]
 let zero=V.zero
 emit(["kind":"zero","v":words(zero),"norm":words(zero.magnitudeSquared)])
 for i in 0..<3072{
  let x:[Float]=[random()*2-0.5,random()*2-0.5,random()*2-0.5,alphas[i%alphas.count]]
  let y:[Float]=[random()*2-0.5,random()*2-0.5,random()*2-0.5,alphas[(i/7)%alphas.count]]
  let h=headrooms[(i/49)%headrooms.count],j=headrooms[(i/13)%headrooms.count]
  let a=resolved(x,h),b=resolved(y,j)
  let v=a.animatableData,w=b.animatableData
  var decoded=a;decoded.animatableData=v
  let sum=v+w,diff=v-w
  var scaled=v;let factor=Double(random())*4-2;scaled.scale(by:factor)
  var fromSum=a;fromSum.animatableData=sum
  var fromDiff=a;fromDiff.animatableData=diff
  var fromScale=a;fromScale.animatableData=scaled
  emit(["kind":"sample","id":i,"a":raw(a),"b":raw(b),"v":words(v),"w":words(w),"roundtrip":raw(decoded),"sum":words(sum),"diff":words(diff),"scale":words(scaled),"factor":words(factor),"sumDecoded":raw(fromSum),"diffDecoded":raw(fromDiff),"scaleDecoded":raw(fromScale),"norm":words(v.magnitudeSquared),"equal":v==w])
 }
}
run()

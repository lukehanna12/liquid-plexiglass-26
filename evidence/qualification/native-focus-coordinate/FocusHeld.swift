import SwiftUI
import Foundation
func word(_ x:Double)->String{String(format:"%016llx",x.bitPattern)}
func out(_ x:UnitPoint.AnimatableData)->[String]{[word(Double(x.first)),word(Double(x.second))]}
var seed:UInt64=0x9a264e39
func random()->Double{seed=seed &* 6364136223846793005 &+ 1442695040888963407;return Double(seed>>11)/9007199254740992}
for i in 0..<6144 {
 let e = i % 25 - 12; let m = pow(2.0,Double(e)); let x = i % 23 == 0 ? -0.0 : (random()*2-1)*m; let y = i % 29 == 0 ? 0.0 : (random()*2-1)*m; let z = (random()*2-1)*m; let w = (random()*2-1)*m; let k = i % 31 == 0 ? -0.0 : random()*8-4
 let p=UnitPoint(x:x,y:y),q=UnitPoint(x:z,y:w)
 let a=p.animatableData,b=q.animatableData
 var s=a;s.scale(by:k)
 var d=p;d.animatableData=a-b
 let row:[String:Any]=["id":i,"p":[word(x),word(y)],"q":[word(z),word(w)],"a":out(a),"b":out(b),"sum":out(a+b),"diff":out(a-b),"scale":out(s),"factor":word(k),"norm":word(a.magnitudeSquared),"decoded":[word(Double(d.x)),word(Double(d.y))]]
 print(String(decoding:try! JSONSerialization.data(withJSONObject:row,options:[.sortedKeys]),as:UTF8.self))
}

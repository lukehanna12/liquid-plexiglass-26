import SwiftUI
import Foundation
func w(_ x:Float)->String{String(format:"%08x",x.bitPattern)}
func f(_ x:Color.ResolvedHDR)->[String]{[x.linearRed,x.linearGreen,x.linearBlue,x.opacity].map(w)+[x.headroom.map(w) ?? "nil"]}
var seed:UInt64=0x98321ba5
func rnd()->Double{seed=seed &* 6364136223846793005 &+ 1442695040888963407;return Double(seed>>11)/9007199254740992}
let env=EnvironmentValues()
for i in 0..<2048 {
 let a=rnd()*2-0.5,b=rnd()*2-0.5,c=rnd()*2-0.5
 let h:[Float]=[-1,0,0.25,0.5,1,2,4,16]
 let v=Color(.sRGBLinear,red:rnd()*4-1,green:rnd()*4-1,blue:rnd()*4-1,opacity:a)
 let x=v.opacity(b).opacity(c)
 let y=x.headroom(Double(h[i%8]))
 let z=y.headroom(Double(h[(i/8)%8]))
 let row:[String:Any]=["id":i,"base":f(v.resolveHDR(in:env)),"opacity1":w(Float(b)),"opacity2":w(Float(c)),"opacityResult":f(x.resolveHDR(in:env)),"h1":w(h[i%8]),"h2":w(h[(i/8)%8]),"first":f(y.resolveHDR(in:env)),"second":f(z.resolveHDR(in:env))]
 print(String(decoding:try! JSONSerialization.data(withJSONObject:row,options:[.sortedKeys]),as:UTF8.self))
}

import Foundation
import SwiftUI
func word(_ x:Double)->String {String(format:"%016llx",x.bitPattern)}
let source=URL(fileURLWithPath:CommandLine.arguments[1])
for line in try String(contentsOf:source,encoding:.utf8).split(separator:"\n"){
 let r=try JSONSerialization.jsonObject(with:Data(line.utf8)) as! [String:Any]
 guard r["kind"] as? String=="analytic" else{continue}
 func d(_ key:String)->Double{Double(bitPattern:UInt64(r[key] as! String,radix:16)!)}
 let mass=d("mass"),stiffness=d("stiffness"),damping=d("damping"),iv=d("iv")
 let s=Spring(mass:mass,stiffness:stiffness,damping:damping)
 let row:[String:Any]=["mass":word(mass),"stiffness":word(stiffness),"damping":word(damping),"iv":word(iv),
 "publicMass":word(s.mass),"publicStiffness":word(s.stiffness),"publicDamping":word(s.damping),
 "publicRatio":word(s.dampingRatio),"publicResponse":word(s.response),"publicSettling":word(s.settlingDuration(target:1.0,initialVelocity:iv,epsilon:0.001)),
 "publicValue":word(s.value(target:1.0,initialVelocity:iv,time:0.127)),
 "publicVelocity":word(s.velocity(target:1.0,initialVelocity:iv,time:0.127))]
 print(String(decoding:try JSONSerialization.data(withJSONObject:row,options:[.sortedKeys]),as:UTF8.self))
}

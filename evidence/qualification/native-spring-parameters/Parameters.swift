import SwiftUI
import Foundation
import Metal
precondition(MTLCreateSystemDefaultDevice()?.name=="Apple M2")
func w(_ x:Double)->String{String(format:"%016llx",x.bitPattern)}
func emit(_ o:[String:Any]){let data=try! JSONSerialization.data(withJSONObject:o,options:[.sortedKeys]);print(String(decoding:data,as:UTF8.self))}
let durations:[Double]=[0.0001,0.005,0.03,0.15,0.3,0.5,0.9,1.5,10.0]
let bounces:[Double]=[-2,-1,-1.0.nextUp,-1.0.nextDown,-0.9,-0.5,-0.15,-0.001,-0.0,0.0,0.001,0.15,0.2,0.5,0.9,1.0.nextDown,1.0,1.0.nextUp,2]
func fields(_ a:Animation)->[String:Any]{
 var out:[String:Any]=[:]
 for c in Mirror(reflecting:a.base).children{
  if let k=c.label,let v=c.value as? Double{out[k]=w(v)}
 }
 return out
}
for d in durations {for b in bounces{for blend in [0.0,0.01,0.25,1.0]{
 for interactive in [false,true]{
  let a=interactive ? Animation.interactiveSpring(duration:d,extraBounce:b,blendDuration:blend):Animation.spring(duration:d,bounce:b,blendDuration:blend)
  emit(["duration":w(d),"bounce":w(b),"blend":w(blend),"interactive":interactive,"fields":fields(a)])
 }
}}}

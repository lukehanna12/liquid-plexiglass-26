import SwiftUI
@inline(never) func apply<V: VectorArithmetic>(_ x: V, _ scalar: Double) -> (V,Double) {
    var v = x
    v.scale(by: scalar)
    return (v,v.magnitudeSquared)
}
var seed: UInt64 = 0x109029392283
func next() -> UInt64 {
  seed = seed &* 6364136223846793005 &+ 1442695040888963407
  return seed
}
var narrow=0, wide=0, mismatch=0, normNarrow=0, normWide=0, normMismatch=0
for _ in 0..<100000 {
 let x=Float(bitPattern: UInt32(truncatingIfNeeded: next() >> 32) & 0x807fffff | 0x3f000000)
 let s=Double(next() >> 11) / 9007199254740992.0 * 4 - 2
 let (v,n)=apply(x,s)
 let a=x*Float(s), b=Float(Double(x)*s)
 if a.bitPattern != b.bitPattern {
   if v.bitPattern == a.bitPattern {narrow+=1} else if v.bitPattern == b.bitPattern {wide+=1} else {mismatch+=1}
 }
 let na=Double(v*v),nb=Double(v)*Double(v)
 if na.bitPattern != nb.bitPattern {
   if n.bitPattern == na.bitPattern {normNarrow+=1} else if n.bitPattern == nb.bitPattern {normWide+=1} else {normMismatch+=1}
 }
}
print(narrow,wide,mismatch,normNarrow,normWide,normMismatch)

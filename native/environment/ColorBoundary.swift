import SwiftUI
import Foundation
func w(_ x:Float)->String{String(format:"%08x",x.bitPattern)}
func fields(_ r:Color.ResolvedHDR)->[String]{[r.linearRed,r.linearGreen,r.linearBlue,r.opacity].map(w)+[r.headroom.map(w) ?? "nil"]}
let env=EnvironmentValues()
while let line=readLine(){
 let t=line.split(separator:" ")
 precondition(t.count==10)
 let sp:[Color.RGBColorSpace]=[.sRGB,.sRGBLinear,.displayP3]
 let a=t.dropFirst().map{Double(bitPattern:UInt64($0,radix:16)!)}
 let c=Color(sp[Int(t[0])!],red:a[0],green:a[1],blue:a[2],opacity:a[3])
 let v=c.resolveHDR(in:env)
 let h=c.opacity(a[4]).opacity(a[5]).headroom(a[6]).headroom(a[7]).resolveHDR(in:env)
 let p=h.animatableData
 let payload=withUnsafeBytes(of:p){$0.prefix(20).map{String(format:"%02x",$0)}.joined()}
 // Standalone owned libm is a diagnostic, not assumed to be the native color function.
 let powWords=a.prefix(3).map{v->String in
  let x=abs(Float(v));let y=x<=0.04045 ? x/12.92 : powf((x+0.055)/1.055,2.4)
  return w(copysign(y,Float(v)))
 }
 let corrected=a.prefix(3).map{v->String in
  let x=abs(Float(v))
  let y:Float=x<=Float(bitPattern:0x3d25aee6) ? x*Float(bitPattern:0x3d9e8391) : powf(x*Float(bitPattern:0x3f72a76f)+Float(bitPattern:0x3d55891a),Float(bitPattern:0x4019999a))
  return w(copysign(y,Float(v)))
 }
 let r=h.linearRed,g=h.linearGreen,b=h.linearBlue,alpha=h.opacity
 let lms:[Float]=[(r*Float(bitPattern:0x3ed30eb1)+g*Float(bitPattern:0x3f094d17))+b*Float(bitPattern:0x3d52b909),
                  (r*Float(bitPattern:0x3e58fd3b)+g*Float(bitPattern:0x3f2e4253))+b*Float(bitPattern:0x3ddbf2f0),
                  (r*Float(bitPattern:0x3db4d7ec)+g*Float(bitPattern:0x3e903d74))+b*Float(bitPattern:0x3f214649)]
 let roots=lms.map{copysign(powf(abs($0),Float(bitPattern:0x3eaaaaab)),$0)}
 let encoded=roots.map{w(($0*alpha)*128)}+[w(alpha*128),w(h.headroom ?? 0)]
 print((fields(v)+fields(h)+[payload]+powWords+corrected+lms.map(w)+roots.map(w)+encoded).joined(separator:" "))
}

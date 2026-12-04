import SwiftUI
import Foundation
let e=EnvironmentValues()
for c in [[1.0,0,0],[0,1,0],[0,0,1],[1,1,1],[0,0,0],[-1,0,0],[0,-1,0],[0,0,-1]] {
 let r=Color(.displayP3,red:c[0],green:c[1],blue:c[2]).resolve(in:e)
 print(c,[r.linearRed,r.linearGreen,r.linearBlue].map{String(format:"%08x",$0.bitPattern)})
}

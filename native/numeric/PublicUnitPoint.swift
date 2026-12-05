import Foundation
import SwiftUI

// Public value API only. No view/window or private process access.
func word(_ x: Double) -> String { String(format: "%016llx", x.bitPattern) }
while let line = readLine() {
    let v = line.split(separator: " ").map { Double(bitPattern: UInt64($0, radix: 16)!) }
    precondition(v.count == 4 && v.allSatisfy(\.isFinite))
    let p = UnitPoint(x: v[0], y: v[1])
    let a = p.animatableData
    var b = a
    b.first = v[2]
    b.second = v[3]
    var q = p
    q.animatableData = b
    print([word(Double(a.first)), word(Double(a.second)),
           word(a.magnitudeSquared), word(Double(q.x)), word(Double(q.y))].joined(separator: " "))
}

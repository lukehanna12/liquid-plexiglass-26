import Foundation
import CoreGraphics
// Independent public winding/fill witness, no private raster or window state.
struct Query: Decodable { let id: Int; let contours: [[[[Double]]]]; let points: [[Double]] }
struct Row: Encodable { let id: Int; let nonzero: [Bool]; let evenodd: [Bool] }
let decoder = JSONDecoder(), encoder = JSONEncoder()
encoder.outputFormatting = [.sortedKeys]
func point(_ p: [Double]) -> CGPoint { CGPoint(x: p[0], y: p[1]) }
while let line = readLine() {
    let q = try decoder.decode(Query.self, from: Data(line.utf8))
    let p = CGMutablePath()
    for contour in q.contours {
        p.move(to: point(contour[0][0]))
        for s in contour {
            switch s.count {
            case 2: p.addLine(to: point(s[1]))
            case 3: p.addQuadCurve(to: point(s[2]), control: point(s[1]))
            case 4: p.addCurve(to: point(s[3]), control1: point(s[1]), control2: point(s[2]))
            default: fatalError("invalid controls")
            }
        }
        p.closeSubpath()
    }
    let row = Row(id:q.id, nonzero:q.points.map { p.contains(point($0), using:.winding) }, evenodd:q.points.map { p.contains(point($0), using:.evenOdd) })
    print(String(data:try encoder.encode(row), encoding:.utf8)!)
}

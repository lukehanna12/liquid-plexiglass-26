import Foundation
import SwiftUI
import CoreGraphics

// Owned public value observation only; no windows or private state.
struct Case: Decodable {
    let id: Int
    let shape: String
    let rect: [Double]
    let radii: [Double]
    let transform: [Double]
    let controls: [[Double]]?
}
struct Element: Encodable {
    let kind: Int
    let words: [String]
}
struct Row: Encodable {
    let id: Int
    let elements: [Element]
    let bounds: [String]
}
func word(_ value: CGFloat) -> String {
    String(format: "%016llx", Double(value).bitPattern)
}
let decoder = JSONDecoder()
let encoder = JSONEncoder()
encoder.outputFormatting = [.sortedKeys]
while let line = readLine() {
    let c = try decoder.decode(Case.self, from: Data(line.utf8))
    let r = CGRect(x: c.rect[0], y: c.rect[1], width: c.rect[2], height: c.rect[3])
    let v = c.radii
    let p: Path
    switch c.shape {
    case "triangle": p = Path { q in q.move(to: CGPoint(x:r.midX,y:r.minY));q.addLine(to:CGPoint(x:r.maxX,y:r.maxY));q.addLine(to:CGPoint(x:r.minX,y:r.maxY));q.closeSubpath() }
    case "points":
        let a = c.controls!
        func pt(_ i:Int)->CGPoint { CGPoint(x:a[i][0],y:a[i][1]) }
        p = Path { q in
            q.move(to: pt(0));q.addLine(to:pt(1));q.addQuadCurve(to:pt(3),control:pt(2));q.addCurve(to:pt(6),control1:pt(4),control2:pt(5));q.closeSubpath()
        }
    case "rectangle": p = Rectangle().path(in: r)
    case "circle": p = Circle().path(in: r)
    case "capsule": p = Capsule(style: .continuous).path(in: r)
    case "capsule-circular": p = Capsule(style: .circular).path(in: r)
    case "continuous": p = RoundedRectangle(cornerSize: CGSize(width: v[0], height: v[1]), style: .continuous).path(in: r)
    case "circular": p = RoundedRectangle(cornerSize: CGSize(width: v[0], height: v[1]), style: .circular).path(in: r)
    case "uneven-continuous": p = UnevenRoundedRectangle(topLeadingRadius: v[0], bottomLeadingRadius: v[3], bottomTrailingRadius: v[2], topTrailingRadius: v[1], style: .continuous).path(in: r)
    case "uneven-circular": p = UnevenRoundedRectangle(topLeadingRadius: v[0], bottomLeadingRadius: v[3], bottomTrailingRadius: v[2], topTrailingRadius: v[1], style: .circular).path(in: r)
    default: fatalError("unknown shape")
    }
    let a = c.transform
    let q = p.applying(CGAffineTransform(a: a[0], b: a[1], c: a[2], d: a[3], tx: a[4], ty: a[5])).cgPath
    var elements = [Element]()
    q.applyWithBlock { pointer in
        let e = pointer.pointee
        let n: Int
        switch e.type {
        case .moveToPoint, .addLineToPoint: n = 1
        case .addQuadCurveToPoint: n = 2
        case .addCurveToPoint: n = 3
        case .closeSubpath: n = 0
        @unknown default: fatalError("unknown path element")
        }
        elements.append(Element(kind: Int(e.type.rawValue), words: (0..<n).flatMap { [word(e.points[$0].x), word(e.points[$0].y)] }))
    }
    let b = q.boundingBoxOfPath
    let row = Row(id: c.id, elements: elements, bounds: [word(b.origin.x),word(b.origin.y),word(b.size.width),word(b.size.height)])
    print(String(data: try encoder.encode(row), encoding: .utf8)!)
}

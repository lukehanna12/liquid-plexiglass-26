import SwiftUI
import CoreGraphics
import Foundation

struct Row: Codable {
    let width, height, radius: Double
    let corner: [[[Double]]]
}
var rows: [Row] = []
for (w,h,r) in [(120.0,60.0,12.0),(180,100,24),(360,96,32),(1200,740,150)] {
    let rect=CGRect(x:-w/2,y:-h/2,width:w,height:h)
    var segments: [[[Double]]] = []
    var previous: [Double] = []
    var done = false
    RoundedRectangle(cornerRadius:r,style:.continuous).path(in:rect).cgPath.applyWithBlock { pointer in
        if done { return }
        let e=pointer.pointee
        let n: Int
        switch e.type {
        case .moveToPoint: n=1
        case .addLineToPoint: n=1
        case .addQuadCurveToPoint: n=2
        case .addCurveToPoint: n=3
        case .closeSubpath: n=0
        @unknown default: fatalError("Unknown path element")
        }
        let points=(0..<n).map { [Double(e.points[$0].x),Double(e.points[$0].y)] }
        if e.type == .moveToPoint { previous=points[0]; return }
        if n == 0 { return }
        if e.type == .addLineToPoint && points[0][0] <= 0 && previous[1] == h/2 && points[0][1] == h/2 {
            segments.append([previous,[0,h/2]])
            done=true
            return
        }
        if n == 1 && previous == points[0] { return }
        segments.append([previous]+points)
        previous=points.last!
    }
    precondition(done)
    rows.append(Row(width:w,height:h,radius:r,corner:segments))
}
print(String(data:try JSONEncoder().encode(rows),encoding:.utf8)!)

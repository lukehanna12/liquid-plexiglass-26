import SwiftUI
import CoreGraphics

func record(_ path: Path) -> [[Double]] {
    var rows: [[Double]] = []
    path.cgPath.applyWithBlock { pointer in
        let e = pointer.pointee
        let count: Int
        switch e.type {
        case .moveToPoint, .addLineToPoint: count = 1
        case .addQuadCurveToPoint: count = 2
        case .addCurveToPoint: count = 3
        case .closeSubpath: count = 0
        @unknown default: count = 0
        }
        var row = [Double(e.type.rawValue)]
        for i in 0..<count { row += [Double(e.points[i].x), Double(e.points[i].y)] }
        rows.append(row)
    }
    return rows
}
for (w,h) in [(20.0,20.0),(120,40),(40,120),(243.5,38.5),(18.5,95.5)] {
    let rect = CGRect(x: 7.25, y: 13.5, width: w, height: h)
    let d = record(DefaultGlassEffectShape().path(in: rect))
    let c = record(Capsule().path(in: rect))
    print("DEFAULT",w,h,d.count,c.count,d == c)
}
let r = Glass.regular
print("EQUALITY",r == Glass.regular, r.tint(nil) == r, r.interactive(false) == r, r.interactive() == r, r.tint(.red).tint(nil) == r, Glass.clear == r, Glass.identity == r)
let red = r.tint(.red)
let blue = r.tint(.blue)
let on = r.interactive()
print("TINT",red.tint(nil) == red,red.tint(.red) == red,red.tint(.blue) == blue,red.tint(.blue) == red,blue.tint(.red) == red)
print("INTERACTIVE",on.interactive(false) == r,on.interactive(false) == on,on.interactive() == on,red.interactive().tint(nil) == red.interactive(),red.interactive(false) == red)

let clearTint = r.tint(.clear)
let redZero = r.tint(.red.opacity(0))
let blueZero = r.tint(.blue.opacity(0))
print("ZERO", clearTint == r, redZero == r, redZero == blueZero, clearTint == redZero, clearTint.tint(nil) == clearTint, clearTint.interactive(false) == clearTint, Glass.identity.tint(.clear) == Glass.identity)

for (w,h) in [(120.0,40.0),(40,120),(60,60)] {
    let r=CGRect(x:7,y:13,width:w,height:h)
    let c=Circle().path(in:r).cgPath.boundingBoxOfPath
    print("CIRCLE",w,h,c.origin.x,c.origin.y,c.width,c.height)
}
print("SHAPE_ROLE",DefaultGlassEffectShape.role,DefaultGlassEffectShape().layoutDirectionBehavior)
for (w,h) in [(nil,nil),(100.0,nil),(nil,60.0),(100.0,60.0)] as [(CGFloat?,CGFloat?)] {
    let p=DefaultGlassEffectShape().sizeThatFits(ProposedViewSize(width:w,height:h))
    print("SHAPE_FIT",p.width,p.height)
}

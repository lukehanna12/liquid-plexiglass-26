import CoreGraphics
import Foundation
// Public value operations in an owned process, not private renderer inputs.
struct Case: Codable {
    let id: Int
    let a: [Double]
    let b: [Double]
    let offset: [Double]
    let inset: [Double]
    let transform: [Double]
}
func rect(_ a: [Double]) -> CGRect {
    CGRect(x:a[0], y:a[1], width:a[2], height:a[3])
}
func words(_ r: CGRect) -> [String] {
    [r.origin.x,r.origin.y,r.size.width,r.size.height].map { String(format:"%016llx",Double($0).bitPattern) }
}
while let line = readLine() {
    let c = try JSONDecoder().decode(Case.self, from:Data(line.utf8))
    let a = rect(c.a), b = rect(c.b), t = c.transform
    let transform = CGAffineTransform(a:t[0],b:t[1],c:t[2],d:t[3],tx:t[4],ty:t[5])
    let p = a.applying(transform)
    let q = b.applying(transform)
    let i = a.intersection(b)
    let u = a.union(b)
    let out: [String:Any] = [
        "id":c.id,"standard":words(a.standardized),"offset":words(a.offsetBy(dx:c.offset[0],dy:c.offset[1])),
        "inset":words(a.insetBy(dx:c.inset[0],dy:c.inset[1])),
        "intersection":words(i),"union":words(u),"integral":words(a.integral),
        "transformed":words(p),"transformedIntersection":words(p.intersection(q)),
        "transformedUnion":words(p.union(q)),"intersectionNull":i.isNull,
        "intersectionEmpty":i.isEmpty,"intersects":a.intersects(b),"empty":a.isEmpty
    ]
    print(String(decoding:try JSONSerialization.data(withJSONObject:out,options:[.sortedKeys]),as:UTF8.self))
}

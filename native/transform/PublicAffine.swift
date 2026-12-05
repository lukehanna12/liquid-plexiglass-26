import Foundation
import CoreGraphics
struct Case:Codable{let id:Int;let a:[Double];let b:[Double];let p:[Double]}
func t(_ a:[Double])->CGAffineTransform{CGAffineTransform(a:a[0],b:a[1],c:a[2],d:a[3],tx:a[4],ty:a[5])}
func word(_ x:Double)->String{String(format:"%016llx",x.bitPattern)}
func words(_ a:[Double])->[String]{a.map(word)}
func lanes(_ a:CGAffineTransform)->[String]{words([a.a,a.b,a.c,a.d,a.tx,a.ty])}
let dec=JSONDecoder()
while let line=readLine(){
 let c=try! dec.decode(Case.self,from:Data(line.utf8));let a=t(c.a),b=t(c.b);let p=CGPoint(x:c.p[0],y:c.p[1])
 let x=a.concatenating(b),v=p.applying(a),w=v.applying(b),y=p.applying(x)
 let out:[String:Any]=["id":c.id,"concatenated":lanes(x),"inverted":lanes(a.inverted()),"applied":words([v.x,v.y]),"sequential":words([w.x,w.y]),"composed":words([y.x,y.y])]
 print(String(decoding:try! JSONSerialization.data(withJSONObject:out,options:[.sortedKeys]),as:UTF8.self))
}

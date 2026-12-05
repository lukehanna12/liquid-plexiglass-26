import AppKit
import SwiftUI
import QuartzCore
// Owned inactive view only. Public model-layer geometry; no private getters,
// renderer-object inspection, tracing, screen capture or system settings.
struct Case: Codable {
    let id:Int; let rtl:Bool; let scale:Double; let style:String
    let size:[Double]; let center:[Double]; let inner:[Double]; let outer:[Double]
    let nested:Bool; let clip:Bool
}
func affine(_ v:[Double])->CGAffineTransform {
    CGAffineTransform(a:v[0],b:v[1],c:v[2],d:v[3],tx:v[4],ty:v[5])
}
struct OwnedView: View {
    let c:Case
    @ViewBuilder var material: some View {
        Color.clear.frame(width:c.size[0],height:c.size[1])
            .glassEffect(c.style=="clear" ? .clear : .regular,in:Rectangle())
    }
    @ViewBuilder var transformed: some View {
        if c.nested {
            if c.clip {
                material.transformEffect(affine(c.inner)).clipped().transformEffect(affine(c.outer))
            } else {
                material.transformEffect(affine(c.inner)).transformEffect(affine(c.outer))
            }
        } else {
            if c.clip {material.transformEffect(affine(c.inner)).clipped()}
            else {material.transformEffect(affine(c.inner))}
        }
    }
    var body: some View {
        ZStack {
            Color(.sRGB,white:0.625,opacity:1)
            transformed.position(x:c.center[0],y:c.center[1])
        }.frame(width:280,height:160)
            .environment(\.layoutDirection,c.rtl ? .rightToLeft:.leftToRight)
            .environment(\.displayScale,c.scale)
            .environment(\.colorScheme,.light)
    }
}
func word(_ x:Double)->String {String(format:"%016llx",x.bitPattern)}
func words(_ x:[Double])->[String]{x.map(word)}
func rect(_ x:CGRect)->[String]{words([x.origin.x,x.origin.y,x.size.width,x.size.height])}
func pt(_ x:CGPoint)->[String]{words([x.x,x.y])}
func mat(_ t:CATransform3D)->[String]{words([t.m11,t.m12,t.m13,t.m14,t.m21,t.m22,t.m23,t.m24,t.m31,t.m32,t.m33,t.m34,t.m41,t.m42,t.m43,t.m44])}
func layerGraph(_ root:CALayer)->[[String:Any]] {
    var out=[[String:Any]]()
    func visit(_ l:CALayer,_ path:String){
        let probes=[CGPoint(x:0,y:0),CGPoint(x:1,y:0),CGPoint(x:0,y:1),CGPoint(x:3.25,y:-7.5)]
        let points=probes.map{pt(l.convert($0,to:root))}
        out.append(["path":path,"class":NSStringFromClass(type(of:l)),"bounds":rect(l.bounds),"position":pt(l.position),"anchor":pt(l.anchorPoint),"transform":mat(l.transform),"sublayerTransform":mat(l.sublayerTransform),"clip":l.masksToBounds,"toRoot":points])
        for (i,k) in (l.sublayers ?? []).enumerated(){visit(k,path+"/"+String(i))}
    }
    visit(root,"0")
    return out
}
@MainActor func run(){
    let app=NSApplication.shared;app.setActivationPolicy(.accessory)
    let win=NSWindow(contentRect:NSRect(x:0,y:0,width:280,height:160),styleMask:[.titled],backing:.buffered,defer:false)
    win.isReleasedWhenClosed=false
    defer{win.orderOut(nil)}
    let decoder=JSONDecoder()
    while let line=readLine(){
        let c=try! decoder.decode(Case.self,from:Data(line.utf8))
        let host=NSHostingView(rootView:OwnedView(c:c));host.wantsLayer=true
        win.contentView=host
        win.orderFront(nil)
        host.layoutSubtreeIfNeeded()
        CATransaction.flush()
        RunLoop.current.run(until:Date().addingTimeInterval(0.10))
        let graph=layerGraph(host.layer!)
        let r:[String:Any]=["id":c.id,"active":app.isActive,"key":win.isKeyWindow,"main":win.isMainWindow,"backingScale":word(win.backingScaleFactor),"graph":graph]
        print(String(decoding:try! JSONSerialization.data(withJSONObject:r,options:[.sortedKeys]),as:UTF8.self));fflush(stdout)
    }
}
MainActor.assumeIsolated{run()}

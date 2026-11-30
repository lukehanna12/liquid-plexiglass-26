// Owned-window observation only. No system-wide event posting or screenshots.
import AppKit
import SwiftUI
import QuartzCore
import Metal

struct Probe: View {
    let style: String
    let scheme: ColorScheme
    @ViewBuilder var control: some View {
        let button=Button(action:{print("CLICK");fflush(stdout)}) {
            Text("Control").frame(width:100,height:30)
        }
        if style=="clear" { button.buttonStyle(.glass(.clear)) }
        else if style=="prominent" { button.buttonStyle(.glassProminent) }
        else { button.buttonStyle(.glass) }
    }
    var body: some View {
        ZStack { Color.gray; control }.frame(width:300,height:200).environment(\.colorScheme,scheme)
    }
}
func layers(_ l: CALayer) -> [CALayer] { [l]+(l.sublayers ?? []).flatMap(layers) }
func matrix(_ l: CALayer) -> String? {
    for f in l.filters ?? [] {
        guard let o=f as? NSObject, (o.value(forKey:"type") as? String)=="vibrantColorMatrix",
              let v=o.value(forKey:"inputColorMatrix") as? NSValue,
              String(cString:v.objCType)=="{CAColorMatrix=ffffffffffffffffffff}" else { continue }
        var d=[UInt8](repeating:0,count:80)
        d.withUnsafeMutableBytes { v.getValue($0.baseAddress!,size:80) }
        return d.map { String(format:"%02x",$0) }.joined()
    }
    return nil
}
func scalarWords(_ layer: CALayer) -> [String:String] {
    var out: [String:String]=[:]
    for f in layer.filters ?? [] {
        guard let o=f as? NSObject else { continue }
        for k in (o.value(forKey:"inputKeys") as? [String] ?? []).sorted() {
            if let v=o.value(forKey:k) as? NSNumber {
                out[k]=String(format:"%016llx",v.doubleValue.bitPattern)
            }
        }
    }
    return out
}
func emit(_ o: [String:Any]) {
    print(String(data:try! JSONSerialization.data(withJSONObject:o,options:[.sortedKeys]),encoding:.utf8)!)
    fflush(stdout)
}
@MainActor func run() {
    let style=CommandLine.arguments[1], dark=CommandLine.arguments[2]=="dark"
    precondition(["regular","clear","prominent"].contains(style))
    precondition(MTLCreateSystemDefaultDevice()?.name=="Apple M2")
    let app=NSApplication.shared
    app.setActivationPolicy(.accessory)
    let win=NSWindow(contentRect:NSRect(x:0,y:0,width:300,height:200),styleMask:[.titled],backing:.buffered,defer:false)
    win.isReleasedWhenClosed=false
    win.center()
    win.appearance=NSAppearance(named:dark ? .darkAqua:.aqua)
    let host=NSHostingView(rootView:Probe(style:style,scheme:dark ? .dark:.light))
    win.contentView=host
    win.makeKeyAndOrderFront(nil)
    defer { win.orderOut(nil) }
    func settle(_ t:Double) { CATransaction.flush();RunLoop.current.run(until:Date().addingTimeInterval(t)) }
    func ev(_ type:NSEvent.EventType,_ x:Double=150,_ y:Double=100) {
        guard let e=NSEvent.mouseEvent(with:type,location:NSPoint(x:x,y:y),modifierFlags:[],timestamp:ProcessInfo.processInfo.systemUptime,windowNumber:win.windowNumber,context:nil,eventNumber:1,clickCount:1,pressure:type == .leftMouseDown ? 1:0) else {fatalError("event")}
        win.sendEvent(e)
    }
    // Appearance-dependent backdrop scalars may still be settling at 1.5s.
    // Establish the settled baseline before delivering the first owned event.
    settle(3.0)
    guard let l=host.layer else {fatalError("host layer")}
    let old=layers(l)
    let back=old.filter { NSStringFromClass(type(of:$0))=="CABackdropLayer" }
    let before=back.map(scalarWords)
    let text=old.filter { NSStringFromClass(type(of:$0)).contains("CGDrawingLayer") }
    let previous=text.compactMap(matrix)
    emit(["stage":"baseline","style":style,"scheme":dark ? "dark":"light","layers":old.count,"backdrops":back.count,"textMatrices":previous])
    let outside=CommandLine.arguments.count>3 && CommandLine.arguments[3]=="outside"
    let common: [(String,NSEvent.EventType,Double,Double)]=[("hover",.mouseMoved,150,100),("down",.leftMouseDown,150,100)]
    let sequence=common+(outside ? [("dragOutside",.leftMouseDragged,10,10),("dragInside",.leftMouseDragged,170,100),("releaseOutside",.leftMouseUp,10,10)] : [("drag",.leftMouseDragged,170,100),("up",.leftMouseUp,170,100)])
    let series=CommandLine.arguments.contains("series")
    let noEvents=CommandLine.arguments.contains("no-events")
    precondition(!noEvents || series)
    for (label,eventType,x,y) in sequence {
        if !noEvents {ev(eventType,x,y)}
        var elapsed=0.0
        let eventStart=ProcessInfo.processInfo.systemUptime
        for delay in (series ? [0.0,0.004,0.004,0.008,0.016,0.016,0.016,0.016,0.032,0.064,0.128,0.256,0.512] : [0.12]) {
        settle(delay)
        elapsed += delay
        let now=layers(l)
        let added=now.filter { q in !old.contains(where:{$0===q}) }
        let matrices=added.compactMap { q -> [String:Any]? in
            guard let m=matrix(q) else { return nil }
            return ["matrix":m,"opacity":q.opacity,"rgba":q.backgroundColor?.components ?? []]
        }
        let model=now.compactMap { q -> [String:Any]? in
            guard let m=matrix(q) else {return nil}
            let p=q.presentation()
            return ["class":NSStringFromClass(type(of:q)),"modelMatrix":m,"modelOpacity":q.opacity,
                    "presentationMatrix":p.flatMap(matrix) as Any? ?? NSNull(),
                    "presentationOpacity":p.map{$0.opacity} as Any? ?? NSNull(),
                    "animations":q.animationKeys() ?? [],
                    "isAdded":!old.contains(where:{$0===q})]
        }
        let current=now.filter { NSStringFromClass(type(of:$0))=="CABackdropLayer" }.map(scalarWords)
        emit(["stage":label,"observedElapsed":ProcessInfo.processInfo.systemUptime-eventStart,"modelPresentation":model,"delay":delay,"elapsedSinceEvent":elapsed,"style":style,"scheme":dark ? "dark":"light","layers":now.count,"added":added.count,"overlayMatrices":matrices,"unchangedBackdropScalars":before==current,"beforeScalars":before,"currentScalars":current,"textMatrices":now.filter {NSStringFromClass(type(of:$0)).contains("CGDrawingLayer")}.compactMap(matrix)])
        }
    }
}
MainActor.assumeIsolated { run() }

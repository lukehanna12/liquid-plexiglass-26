// Owned SwiftUI/AppKit window only. Public direct NSEvent delivery, not
// WindowServer physical input. No global injection, system attachment,
// activation override or accessibility trust change.
import AppKit
import SwiftUI
import QuartzCore
import Metal
func windowCoverage(_ w:NSWindow) -> [String:Any] {
    let id=CGWindowID(w.windowNumber)
    guard let own=(CGWindowListCopyWindowInfo(.optionIncludingWindow,id) as? [[String:Any]])?.first,
          let ownD=own[kCGWindowBounds as String] as? [String:Any],
          let ownR=CGRect(dictionaryRepresentation:ownD as CFDictionary),
          let above=CGWindowListCopyWindowInfo([.optionOnScreenAboveWindow,.excludeDesktopElements],id) as? [[String:Any]]
    else {return ["available":false]}
    var intersections=0
    var overlapping:[[String:Any]]=[]
    for q in above {
        guard (q[kCGWindowAlpha as String] as? NSNumber)?.doubleValue ?? 1 > 0,
              let d=q[kCGWindowBounds as String] as? [String:Any],let r=CGRect(dictionaryRepresentation:d as CFDictionary) else {continue}
        let overlap=ownR.intersection(r)
        if !overlap.isNull && overlap.width>0 && overlap.height>0 {
            let number=(q[kCGWindowNumber as String] as? NSNumber)?.uint32Value
            let same=(q[kCGWindowOwnerPID as String] as? NSNumber)?.int32Value == ProcessInfo.processInfo.processIdentifier
            overlapping.append(["ownWindow":number == id,"sameOwner":same,"layer":(q[kCGWindowLayer as String] as? NSNumber)?.intValue ?? -999,"alpha":(q[kCGWindowAlpha as String] as? NSNumber)?.doubleValue ?? -1,"intersection":[overlap.origin.x-ownR.origin.x,overlap.origin.y-ownR.origin.y,overlap.width,overlap.height]])
            if number != id {intersections += 1}
        }
    }
    return ["available":true,"intersectionsAbove":intersections,"overlaps":overlapping,"ownBounds":[ownR.origin.x,ownR.origin.y,ownR.width,ownR.height]]
}

@MainActor final class Model: ObservableObject {
    @Published var gray: Double = 0.5
    let disabled: Bool
    var clicks = 0
    var eventID = 0
    var actions: [Int] = []
    init(disabled: Bool) { self.disabled = disabled }
}
struct Probe: View {
    @ObservedObject var model: Model
    let style: String
    let scheme: ColorScheme
    @ViewBuilder var control: some View {
        let button=Button(action:{model.clicks += 1;model.actions.append(model.eventID)}) {
            Text("Control").frame(width:100,height:30)
        }
        if style=="clear" { button.buttonStyle(.glass(.clear)) }
        else { button.buttonStyle(.glass) }
    }
    var body: some View {
        ZStack { Color(white:model.gray); control.disabled(model.disabled) }
            .frame(width:300,height:200).environment(\.colorScheme,scheme)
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
func faceFill(_ backdrops:[CALayer]) -> [[String]] {
    backdrops.flatMap { layer in
        (layer.filters ?? []).compactMap { f in
            guard let o=f as? NSObject,(o.value(forKey:"type") as? String)=="glassBackground",
                  let v=o.value(forKey:"inputFaceColorMatrixFillColor") else { return nil }
            let c=v as! CGColor
            return (c.components ?? []).map { String(format:"%016llx",Double($0).bitPattern) }
        }
    }
}
func emit(_ o: [String:Any]) {
    print(String(data:try! JSONSerialization.data(withJSONObject:o,options:[.sortedKeys]),encoding:.utf8)!)
    fflush(stdout)
}

@MainActor func run() {
    precondition(MTLCreateSystemDefaultDevice()?.name=="Apple M2")
    let args=CommandLine.arguments
    let style=args[1], dark=args[2]=="dark", held=args.contains("held")
    let noEvents=args.contains("no-events"), disabled=args.contains("disabled"), vary=args.contains("vary")
    let app=NSApplication.shared
    let active = args.contains("active"), focused = args.contains("focused")
    app.setActivationPolicy(active ? .regular : .accessory)
    let win=NSWindow(contentRect:NSRect(x:0,y:0,width:300,height:200),styleMask:[.titled],backing:.buffered,defer:false)
    win.isReleasedWhenClosed=false
    win.center()
    win.appearance=NSAppearance(named:dark ? .darkAqua:.aqua)
    let model=Model(disabled:disabled)
    let host=NSHostingView(rootView:Probe(model:model,style:style,scheme:dark ? .dark:.light))
    win.contentView=host
    // Ordinary public app activation from a normally launched owned bundle.
    // Never alter global pointer state or force key status.
    win.title="LP26 owned interactive glass"
    win.makeKeyAndOrderFront(nil)
    if active {app.activate()}
    defer { win.orderOut(nil);win.close() }
    win.acceptsMouseMovedEvents=true
    func settle(_ t:Double) { CATransaction.flush();RunLoop.current.run(until:Date().addingTimeInterval(t)) }
    func state()->[String:Any] {
        ["frontmost":NSWorkspace.shared.frontmostApplication?.processIdentifier == ProcessInfo.processInfo.processIdentifier, "coverage":windowCoverage(win), "occlusionVisible":win.occlusionState.contains(.visible), "appearance":win.effectiveAppearance.bestMatch(from:[.aqua,.darkAqua])?.rawValue ?? "unknown", "hostFocused":win.firstResponder === host, "key":win.isKeyWindow,"main":win.isMainWindow,"active":app.isActive,"visible":win.isVisible,
         "scale":win.backingScaleFactor,"firstResponder":win.firstResponder.map{NSStringFromClass(type(of:$0))} ?? "none"]
    }
    func snapshot()->[String:Any] {
        let now=layers(host.layer!)
        let backs=now.filter {NSStringFromClass(type(of:$0))=="CABackdropLayer"}
        let matrices=now.compactMap { q -> [String:Any]? in
            guard let m=matrix(q) else {return nil}
            let p=q.presentation()
            return ["class":NSStringFromClass(type(of:q)),"model":m,"opacity":q.opacity,
                    "presentation":p.flatMap(matrix) as Any? ?? NSNull(),
                    "presentationOpacity":p.map{$0.opacity} as Any? ?? NSNull(),
                    "animations":q.animationKeys() ?? []]
        }
        let descriptors=backs.map { q -> [String:Any] in
            var focus:[String:String]=[:]
            for f in q.filters ?? [] {
                guard let o=f as? NSObject else {continue}
                for k in (o.value(forKey:"inputKeys") as? [String] ?? []).sorted()
                    where k.lowercased().contains("focus") || k.lowercased().contains("hover") || k.lowercased().contains("press") {
                    if let v=o.value(forKey:k) {focus[k]=String(describing:v)}
                }
            }
            let b=q.bounds
            return ["scalars":scalarWords(q),"fill":faceFill([q]),"focusFields":focus,
                    "bounds":[b.origin.x,b.origin.y,b.width,b.height],"animations":q.animationKeys() ?? []]
        }
        return ["layers":now.count,"matrices":matrices,"backdrops":descriptors,"clicks":model.clicks,
                "actions":model.actions,"gray":model.gray,"window":state()]
    }
    settle(0.8)
    let focusAccepted=active && focused ? win.makeFirstResponder(host) : false
    if active && !focused {_=win.makeFirstResponder(win)}
    settle(2.2)
    let initial=state()
    emit(["kind":"activeSetup","activeRequested":active,"focusedRequested":focused,"focusAccepted":focusAccepted,"state":initial])
    guard !active || (app.isActive && win.isKeyWindow && win.isMainWindow && win.occlusionState.contains(.visible) && initial["frontmost"] as? Bool == true) else {emit(["kind":"rejected","reason":"active preconditions not established"]);return}
    emit(["kind":"baseline","style":style,"scheme":dark ? "dark":"light","held":held,"disabled":disabled,
          "noEvents":noEvents,"vary":vary,"snapshot":snapshot()])
    let x:Double=held ? 173.25:150
    let y:Double=held ? 103.5:100
    let steps:[(String,NSEvent.EventType?,Double,Double,Double,Int,Double?)]=[
        ("approach",.mouseMoved,40,100,0,0,nil),
        ("enter",.mouseMoved,x,y,0,0,nil),
        ("move-inside",.mouseMoved,x-18,y+2,0,0,nil),
        ("down",.leftMouseDown,x,y,1,1,nil),
        ("hold",nil,x,y,0,0,vary ? (held ? 0.1875:0.125):nil),
        ("drag-out",.leftMouseDragged,10,10,0.75,1,nil),
        ("drag-in",.leftMouseDragged,x-12,y,0.75,1,vary ? (held ? 0.8125:0.875):nil),
        ("up-out",.leftMouseUp,10,10,0,1,nil),
        ("reenter",.mouseMoved,x,y,0,0,nil),
        ("down-2",.leftMouseDown,x-8,y,1,2,nil),
        ("up-2",.leftMouseUp,x-8,y,0,2,nil),
        ("move-release",.mouseMoved,x+12,y-2,0,0,vary ? (held ? 0.3125:0.25):nil),
        ("down-3",.leftMouseDown,x,y,1,1,nil),
        ("up-3",.leftMouseUp,x,y,0,1,nil),
        ("exit",.mouseMoved,20,20,0,0,nil)]
    for (index,s) in steps.enumerated() {
        let id=1000+index
        model.eventID=id
        let before=state()
        var delivered:[String:Any]?=nil
        if let g=s.6 {model.gray=g}
        let eventStart=ProcessInfo.processInfo.systemUptime
        if let type=s.1, !noEvents {
            let e=NSEvent.mouseEvent(with:type,location:NSPoint(x:s.2,y:s.3),modifierFlags:[],
                timestamp:eventStart,windowNumber:win.windowNumber,context:nil,eventNumber:id,
                clickCount:s.5,pressure:Float(s.4))!
            delivered=["id":e.eventNumber,"type":e.type.rawValue,"point":[e.locationInWindow.x,e.locationInWindow.y],
                       "pressure":e.pressure,"clickCount":e.clickCount,"timestamp":e.timestamp]
            win.sendEvent(e)
        }
        for (sample,delay) in [0.0,0.024,0.12].enumerated() {
            settle(delay)
            emit(["kind":"sample","id":id,"stage":s.0,"sample":sample,"delay":delay,
                  "elapsed":ProcessInfo.processInfo.systemUptime-eventStart,"point":[s.2,s.3],
                  "beforeWindow":before,"event":delivered as Any? ?? NSNull(),"snapshot":snapshot()])
        }
    }
}
MainActor.assumeIsolated {
    if let i=CommandLine.arguments.firstIndex(of:"output"), i+1<CommandLine.arguments.count {
        guard freopen(CommandLine.arguments[i+1],"w",stdout) != nil else {fatalError("output")}
    }
    let app=NSApplication.shared
    app.setActivationPolicy(.regular)
    DispatchQueue.main.async {run();app.terminate(nil)}
    app.run()
}

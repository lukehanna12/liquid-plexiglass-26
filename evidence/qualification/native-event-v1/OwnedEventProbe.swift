// Only public, owned AppKit objects. No application activation, global event
// posting, accessibility trust changes, private API, or system attachment.
import AppKit
import QuartzCore
import Metal

@MainActor enum Log {
    static var callbacks: [[String: Any]] = []
    static func emit(_ row: [String: Any]) {
        print(String(decoding: try! JSONSerialization.data(withJSONObject: row, options: [.sortedKeys]), as: UTF8.self))
        fflush(stdout)
    }
}
@MainActor func label(_ v: NSView?) -> String {
    guard let v else { return "none" }
    return v.identifier?.rawValue ?? "internal:" + NSStringFromClass(type(of: v))
}
@MainActor class Recorder: NSView {
    let fixtureFlipped: Bool
    init(_ name: String, _ frame: NSRect, flipped: Bool = false) {
        self.fixtureFlipped = flipped
        super.init(frame: frame)
        identifier = NSUserInterfaceItemIdentifier(name)
    }
    required init?(coder: NSCoder) { fatalError("owned fixture only") }
    override var isFlipped: Bool { fixtureFlipped }
    private func record(_ event: NSEvent, _ phase: String) {
        let p = convert(event.locationInWindow, from: nil)
        Log.callbacks.append(["target": label(self), "event": event.eventNumber,
                              "phase": phase, "point": [p.x,p.y],
                              "flags": event.modifierFlags.rawValue,
                              "clickCount": event.clickCount,
                              "key": window?.isKeyWindow ?? false,
                              "active": NSApplication.shared.isActive,
                              "caDisabled": CATransaction.disableActions(),
                              "caDuration": CATransaction.animationDuration()])
    }
    override func mouseDown(with event: NSEvent) { record(event,"down") }
    override func mouseDragged(with event: NSEvent) { record(event,"drag") }
    override func mouseUp(with event: NSEvent) { record(event,"up") }
    override func mouseMoved(with event: NSEvent) { record(event,"move") }
    override func rightMouseDown(with event: NSEvent) { record(event,"rightDown") }
    override func rightMouseDragged(with event: NSEvent) { record(event,"rightDrag") }
    override func rightMouseUp(with event: NSEvent) { record(event,"rightUp") }
}
@MainActor func rect(_ r: NSRect) -> [Double] { [r.origin.x,r.origin.y,r.width,r.height] }
@MainActor func point(_ p: NSPoint) -> [Double] { [p.x,p.y] }
@MainActor func state(_ w: NSWindow) -> [String:Any] {
    ["key":w.isKeyWindow,"main":w.isMainWindow,"active":NSApplication.shared.isActive,
     "visible":w.isVisible,"scale":w.backingScaleFactor,
     "firstResponder":(w.firstResponder as? NSView).map{label($0)} ?? "not-view"]
}
@MainActor func main() {
    precondition(MTLCreateSystemDefaultDevice()?.name == "Apple M2")
    let app = NSApplication.shared
    app.setActivationPolicy(.accessory)
    let held = CommandLine.arguments.contains("held")
    let offset: CGFloat = held ? 3.5 : 0
    for mode in ["plain","flipped","scaled","hidden","reordered","glass-regular","glass-clear","glass-container","disabled"] {
        let w = NSWindow(contentRect: NSRect(x:0,y:0,width:240,height:160),
                         styleMask: [.titled], backing: .buffered, defer: false)
        w.isReleasedWhenClosed = false
        defer { w.close() }
        let root = Recorder("root",NSRect(x:0,y:0,width:240,height:160),flipped:mode=="flipped")
        let group = Recorder("group",NSRect(x:24+offset,y:24,width:128,height:88),flipped:mode=="flipped")
        let a = Recorder("a",NSRect(x:8,y:8,width:64,height:48))
        let b = Recorder("b",NSRect(x:40,y:20,width:72,height:48))
        w.contentView = root
        root.addSubview(group)
        group.addSubview(a)
        group.addSubview(b)
        if mode == "scaled" {
            group.bounds = NSRect(x:4,y:6,width:64,height:44)
        }
        if mode == "hidden" { b.isHidden = true }
        if mode == "reordered" { group.addSubview(a,positioned:.above,relativeTo:b) }
        if mode == "disabled" {
            let button = NSButton(frame:NSRect(x:40,y:20,width:72,height:48))
            button.identifier = NSUserInterfaceItemIdentifier("disabled-button")
            button.isEnabled = false
            group.addSubview(button)
        }
        if mode.hasPrefix("glass") {
            let glass = NSGlassEffectView(frame:NSRect(x:40,y:20,width:72,height:48))
            glass.identifier = NSUserInterfaceItemIdentifier("glass")
            glass.cornerRadius = 18
            glass.style = mode=="glass-clear" ? .clear : .regular
            let content = Recorder("glass-content",NSRect(x:0,y:0,width:72,height:48))
            glass.contentView = content
            if mode == "glass-container" {
                let container = NSGlassEffectContainerView(frame:NSRect(x:0,y:0,width:128,height:88))
                container.identifier = NSUserInterfaceItemIdentifier("glass-container")
                let carrier = Recorder("carrier",NSRect(x:0,y:0,width:128,height:88))
                carrier.addSubview(glass)
                container.contentView = carrier
                group.addSubview(container)
            } else {
                group.addSubview(glass)
            }
        }
        root.layoutSubtreeIfNeeded()
        precondition(!w.isKeyWindow && !app.isActive && !w.isVisible)
        func nodes(_ view:NSView) -> [[String:Any]] {
            let p0 = view.convert(NSPoint.zero,to:nil), px = view.convert(NSPoint(x:1,y:0),to:nil),
                py = view.convert(NSPoint(x:0,y:1),to:nil)
            return [["id":label(view),"parent":label(view.superview),"frame":rect(view.frame),
                     "bounds":rect(view.bounds),"flipped":view.isFlipped,"hidden":view.isHidden,
                     "alpha":view.alphaValue,"basis":[point(p0),point(px),point(py)],
                     "children":view.subviews.map{label($0)}]] + view.subviews.flatMap(nodes)
        }
        Log.emit(["kind":"scene","mode":mode,"held":held,"state":state(w),"nodes":nodes(root)])
        // Integer + fractional interior grid and declared exact boundary points.
        var points = [NSPoint]()
        for y in stride(from: 0.25, through: 159.25, by: held ? 7 : 9) {
            for x in stride(from: 0.25, through: 239.25, by: held ? 11 : 13) {
                points.append(NSPoint(x:x,y:y))
            }
        }
        for x in [0,24+offset,32+offset,64+offset,96+offset,136+offset,152+offset,240] {
            for y:CGFloat in [0,24,32,44,72,92,112,160] { points.append(NSPoint(x:x,y:y)) }
        }
        for (index,p) in points.enumerated() {
            let input = root.superview?.convert(p,from:nil) ?? p
            let hit = root.hitTest(input)
            Log.emit(["kind":"hit","mode":mode,"index":index,"point":point(p),
                      "target":label(hit),"local":hit.map{point($0.convert(p,from:nil))} as Any? ?? NSNull()])
        }
        // Direct synthetic window delivery, not a physical WindowServer input.
        // Only simple recorder targets; native button tracking may enter a blocking
        // loop, so no synthetic dispatch to controls or the private Glass subgraph.
        if ["plain","scaled","reordered","hidden"].contains(mode) {
            let seq: [(NSEvent.EventType,NSPoint,NSEvent.ModifierFlags,Int)] = [
                (.mouseMoved,NSPoint(x:42+offset,y:42),[],0),
                (.leftMouseDown,NSPoint(x:42+offset,y:42),[.shift],1),
                (.leftMouseDragged,NSPoint(x:190,y:130),[.shift],1),
                (.leftMouseDragged,NSPoint(x:78+offset,y:62),[],1),
                (.leftMouseUp,NSPoint(x:78+offset,y:62),[],1),
                (.leftMouseDown,NSPoint(x:78+offset,y:62),[.option],2),
                (.leftMouseUp,NSPoint(x:190,y:130),[.option],2),
                (.rightMouseDown,NSPoint(x:42+offset,y:42),[.control],1),
                (.rightMouseDragged,NSPoint(x:190,y:130),[.control],1),
                (.rightMouseUp,NSPoint(x:190,y:130),[.control],1)]
            w.acceptsMouseMovedEvents = true
            for (index,s) in seq.enumerated() {
                Log.callbacks = []
                let number = 1000 + index
                guard let ev = NSEvent.mouseEvent(with:s.0,location:s.1,modifierFlags:s.2,
                        timestamp:100+Double(index)/8,windowNumber:w.windowNumber,context:nil,
                        eventNumber:number,clickCount:s.3,pressure:s.0 == .leftMouseDown ? 1:0) else {
                    fatalError("event construction")
                }
                w.sendEvent(ev)
                Log.emit(["kind":"event","mode":mode,"number":ev.eventNumber,"type":ev.type.rawValue,
                          "timestamp":ev.timestamp,"point":point(ev.locationInWindow),
                          "flags":ev.modifierFlags.rawValue,"clickCount":ev.clickCount,
                          "callbacks":Log.callbacks,"state":state(w)])
                precondition(!w.isKeyWindow && !app.isActive && !w.isVisible)
            }
        }
    }
}
MainActor.assumeIsolated { main() }

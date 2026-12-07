// Owned public AppKit diagnostic. No global event posting or access changes.
import AppKit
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

@MainActor final class Rec: NSView {
    let label: String
    static var records: [[String:Any]] = []
    init(_ label:String,_ frame:NSRect){ self.label=label; super.init(frame:frame); identifier=NSUserInterfaceItemIdentifier(label) }
    required init?(coder:NSCoder){fatalError("owned fixture")}
    override var acceptsFirstResponder:Bool {true}
    override func acceptsFirstMouse(for event:NSEvent?)->Bool {true}
    private func record(_ e:NSEvent,_ phase:String) {
        let p=convert(e.locationInWindow,from:nil)
        Rec.records.append(["target":label,"phase":phase,"id":e.eventNumber,"type":e.type.rawValue,"point":[p.x,p.y],"flags":e.modifierFlags.rawValue,"active":NSApp.isActive,"key":window?.isKeyWindow ?? false,"focus":window?.firstResponder === self,"caDisableActions":CATransaction.disableActions(),"caDuration":CATransaction.animationDuration()])
    }
    override func mouseDown(with e:NSEvent){record(e,"down")}
    override func mouseDragged(with e:NSEvent){record(e,"drag")}
    override func mouseUp(with e:NSEvent){record(e,"up")}
    override func mouseMoved(with e:NSEvent){record(e,"move")}
    override func rightMouseDown(with e:NSEvent){record(e,"rightDown")}
    override func rightMouseDragged(with e:NSEvent){record(e,"rightDrag")}
    override func rightMouseUp(with e:NSEvent){record(e,"rightUp")}
}
@MainActor func emit(_ row:[String:Any]) {
    print(String(decoding:try! JSONSerialization.data(withJSONObject:row,options:[.sortedKeys]),as:UTF8.self)); fflush(stdout)
}
@MainActor func run() {
    let app=NSApplication.shared
    let previous=NSWorkspace.shared.frontmostApplication
    let args=CommandLine.arguments
    let active = args.contains("--active"), held=args.contains("--held"), focused = !args.contains("--unfocused")
    let offset:CGFloat=held ? 5.25 : 0
    app.setActivationPolicy(active ? .regular : .accessory)
    let w=NSWindow(contentRect:NSRect(x:0,y:0,width:300,height:200),styleMask:[.titled,.closable],backing:.buffered,defer:false)
    w.isReleasedWhenClosed=false; w.title="LP26 owned interaction qualification"; w.center()
    w.appearance=NSAppearance(named:held ? .aqua : .darkAqua)
    let root=Rec("root",NSRect(x:0,y:0,width:300,height:200))
    let a=Rec("a",NSRect(x:24+offset,y:30,width:110,height:80))
    let b=Rec("b",NSRect(x:85+offset,y:65,width:110,height:90))
    w.contentView=root; root.addSubview(a); root.addSubview(b)
    w.acceptsMouseMovedEvents=true
    w.makeKeyAndOrderFront(nil)
    if active { app.activate() }
    defer {w.orderOut(nil);w.close(); if app.isActive, let previous=previous, previous.processIdentifier != ProcessInfo.processInfo.processIdentifier { _=previous.activate(options:[]) }}
    func settle(_ seconds:Double){CATransaction.flush();RunLoop.current.run(until:Date().addingTimeInterval(seconds))}
    settle(0.6)
    if active { _=w.makeFirstResponder(focused ? a : w); settle(0.2) }
    func state()->[String:Any] {
        let front=NSWorkspace.shared.frontmostApplication?.processIdentifier == ProcessInfo.processInfo.processIdentifier
        return ["active":app.isActive,"frontmost":front,"key":w.isKeyWindow,"main":w.isMainWindow,"visible":w.isVisible,"occlusionVisible":w.occlusionState.contains(.visible),"scale":w.backingScaleFactor,"firstResponder":(w.firstResponder as? Rec)?.label ?? "other","coverage":windowCoverage(w),"pointer":[w.mouseLocationOutsideOfEventStream.x,w.mouseLocationOutsideOfEventStream.y],"appearance":w.effectiveAppearance.bestMatch(from:[.aqua,.darkAqua])?.rawValue ?? "unknown"]
    }
    let initial=state()
    emit(["kind":"setup","target":MTLCreateSystemDefaultDevice()?.name ?? "none","activeRequested":active,"held":held,"focusedRequested":focused,"state":initial])
    guard !active || (app.isActive && w.isKeyWindow && w.isMainWindow && w.firstResponder === (focused ? a : w) && w.occlusionState.contains(.visible) && initial["frontmost"] as? Bool == true) else {emit(["kind":"rejected","reason":"active preconditions not established"]);return}
    let events:[(NSEvent.EventType,CGFloat,CGFloat,NSEvent.ModifierFlags,Int)]=[
        (.mouseMoved,40+offset,45,[],0),(.leftMouseDown,40+offset,45,[.shift],1),
        (.leftMouseDragged,245,170,[.shift],1),(.leftMouseDragged,110+offset,80,[],1),
        (.leftMouseUp,110+offset,80,[],1),(.leftMouseDown,110+offset,80,[.option],2),
        (.leftMouseUp,245,170,[.option],2),(.rightMouseDown,40+offset,45,[.control],1),
        (.rightMouseDragged,245,170,[.control],1),(.rightMouseUp,245,170,[.control],1),(.leftMouseDown,180+offset,100,[],1),(.leftMouseUp,180+offset,100,[],1),(.leftMouseDown,40+offset,45,[],1),(.leftMouseUp,40+offset,45,[],1)
    ]
    for (i,s) in events.enumerated(){
        let before=state()
        let pt=NSPoint(x:s.1,y:s.2)
        let h=root.hitTest(root.superview?.convert(pt,from:nil) ?? pt)
        let e=NSEvent.mouseEvent(with:s.0,location:NSPoint(x:s.1,y:s.2),modifierFlags:s.3,timestamp:ProcessInfo.processInfo.systemUptime,windowNumber:w.windowNumber,context:nil,eventNumber:1000+i,clickCount:s.4,pressure:s.0 == .leftMouseDown ? 1:0)!
        Rec.records=[]
        w.sendEvent(e)
        settle(0.015)
        emit(["kind":"event","id":e.eventNumber,"type":e.type.rawValue,"point":[e.locationInWindow.x,e.locationInWindow.y],"flags":e.modifierFlags.rawValue,"timestamp":e.timestamp,"clickCount":e.clickCount,"geometricHit":(h as? Rec)?.label ?? "other","before":before,"after":state(),"callbacks":Rec.records])
    }
    for mode in ["rotated","glass"] {
        let r=Rec("root",NSRect(x:0,y:0,width:300,height:200))
        w.contentView=r
        let x=Rec("a",NSRect(x:30+offset,y:35,width:100,height:70))
        r.addSubview(x)
        var nodes:[NSView]=[r,x]
        if mode=="rotated" {
            x.frameRotation=held ? -35:30
            let y=Rec("b",NSRect(x:80+offset,y:65,width:100,height:60))
            y.boundsRotation=held ? 25:-20
            r.addSubview(y);nodes.append(y)
        } else {
            let glass=NSGlassEffectView(frame:NSRect(x:80+offset,y:65,width:100,height:60))
            glass.identifier=NSUserInterfaceItemIdentifier("glass")
            glass.cornerRadius=30
            let content=Rec("glass-content",NSRect(x:0,y:0,width:100,height:60))
            glass.contentView=content;r.addSubview(glass);nodes += [glass,content]
        }
        r.layoutSubtreeIfNeeded()
        func describe(_ v:NSView)->[String:Any] {
            let o=v.convert(NSPoint.zero,to:nil),u=v.convert(NSPoint(x:1,y:0),to:nil),z=v.convert(NSPoint(x:0,y:1),to:nil)
            let b=v.bounds
            return ["id":v.identifier?.rawValue ?? "other","parent":v.superview?.identifier?.rawValue ?? "other","bounds":[b.origin.x,b.origin.y,b.width,b.height],"basis":[[o.x,o.y],[u.x,u.y],[z.x,z.y]],"frameRotation":v.frameRotation,"boundsRotation":v.boundsRotation]
        }
        emit(["kind":"hitScene","mode":mode,"state":state(),"nodes":nodes.map(describe)])
        for py in stride(from:CGFloat(12.25),to:200,by:held ? 13:11) {
            for px in stride(from:CGFloat(10.25),to:300,by:held ? 17:19) {
                let pt=NSPoint(x:px,y:py)
                let h=r.hitTest(r.superview?.convert(pt,from:nil) ?? pt)
                let local=h?.convert(pt,from:nil)
                emit(["kind":"hit","mode":mode,"point":[px,py],"target":h?.identifier?.rawValue ?? "other","local":local.map{[$0.x,$0.y]} as Any? ?? NSNull()])
            }
        }
    }
}
MainActor.assumeIsolated {
    if let i=CommandLine.arguments.firstIndex(of:"--output"), i+1<CommandLine.arguments.count {
        guard freopen(CommandLine.arguments[i+1],"w",stdout) != nil else { fatalError("output") }
    }
    let app=NSApplication.shared
    app.setActivationPolicy(.regular)
    DispatchQueue.main.async { run(); app.terminate(nil) }
    app.run()
}

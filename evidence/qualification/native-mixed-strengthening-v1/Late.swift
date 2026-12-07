import AppKit
import SwiftUI
import QuartzCore
import Metal
import CoreGraphics

@inline(never) @_cdecl("lp23_marker")
public func lp23_marker(_ i: Int32) { print("MATERIAL_MARKER", i); fflush(stdout) }

@MainActor final class Model: ObservableObject { @Published var phase = 0 }
struct Spec {
    let clear: Bool
    let dark: Bool
    let interactive: Bool
    let enabled: Bool
    let tint: [Double]?
    let space: Color.RGBColorSpace
    let headroom: Double
    let width: Double
    let x: Double
}
let discovery: [Spec] = [
    .init(clear:false,dark:false,interactive:true,enabled:true,tint:[0.65,0.15,0.28,0.2],space:.sRGB,headroom:1,width:94,x:-12),
    .init(clear:true,dark:true,interactive:true,enabled:true,tint:[0.2,0.8,0.6,0.7],space:.displayP3,headroom:3,width:144,x:20),
    .init(clear:true,dark:true,interactive:true,enabled:true,tint:[0.9,0.05,0.2,0.35],space:.sRGB,headroom:4,width:144,x:20),
    .init(clear:false,dark:true,interactive:false,enabled:false,tint:nil,space:.sRGBLinear,headroom:1,width:108,x:-6),
    .init(clear:true,dark:false,interactive:true,enabled:true,tint:[1.4,0.4,0.8,0.6],space:.sRGBLinear,headroom:5,width:126,x:0),
    .init(clear:false,dark:false,interactive:true,enabled:true,tint:[0.65,0.15,0.28,0.2],space:.sRGB,headroom:1,width:94,x:-12)
]
let held: [Spec] = [
    .init(clear:true,dark:true,interactive:true,enabled:true,tint:[0.12,0.76,0.4,0.45],space:.displayP3,headroom:2,width:136,x:14),
    .init(clear:false,dark:false,interactive:true,enabled:true,tint:[1.2,0.25,0.6,0.85],space:.sRGBLinear,headroom:4,width:84,x:-20),
    .init(clear:false,dark:false,interactive:true,enabled:true,tint:[0.09,0.7,0.32,0.55],space:.displayP3,headroom:2,width:84,x:-20),
    .init(clear:true,dark:false,interactive:false,enabled:false,tint:nil,space:.sRGB,headroom:1,width:116,x:8),
    .init(clear:false,dark:true,interactive:true,enabled:true,tint:[0.18,0.6,0.93,0.35],space:.sRGB,headroom:3,width:150,x:-10),
    .init(clear:true,dark:true,interactive:true,enabled:true,tint:[0.12,0.76,0.4,0.45],space:.displayP3,headroom:2,width:136,x:14)
]
struct Probe: View {
    @ObservedObject var m: Model
    let specs: [Spec]
    @Namespace private var group
    @FocusState private var focus: Int?
    var body: some View {
        let s=specs[m.phase]
        let color=s.tint.map { Color(s.space,red:$0[0],green:$0[1],blue:$0[2],opacity:$0[3]).headroom(s.headroom) }
        let base=s.clear ? Glass.clear : Glass.regular
        let glass=base.tint(color).interactive(s.interactive)
        return ZStack {
            Color.gray
            GlassEffectContainer(spacing:16) {
                ForEach(0..<4) { index in
                    let tint2 = Color(.sRGBLinear,red:0.12+Double(m.phase)*0.12,green:0.20+Double(index)*0.16,blue:0.31,opacity:0.45).headroom(Double((m.phase+index)%5+1))
                    Text(index == 0 ? "Material A" : "Material B")
                        .frame(width:s.width*0.68,height:48)
                        .focusable().focused($focus,equals:index)
                        .glassEffect(index == 0 ? glass : (s.clear ? Glass.regular : Glass.clear).tint(tint2).interactive(),in:.rect(cornerRadius:12))
                        .glassEffectUnion(id:m.phase%2==0 ? 0 : index,namespace:group)
                        .offset(x:s.x+Double(2*index-3)*(m.phase%2==0 ? 22:42))
                        .disabled(!s.enabled)
                }
                .onChange(of:m.phase){ _,v in focus=v%2 }
            }
        }.frame(width:340,height:200).environment(\.colorScheme,s.dark ? .dark:.light)
    }
}
@MainActor func run() {
    let specs=CommandLine.arguments.contains("held") ? held : discovery
    precondition(MTLCreateSystemDefaultDevice()?.name=="Apple M2")
    let app=NSApplication.shared; app.setActivationPolicy(.regular)
    let w=NSWindow(contentRect:NSRect(x:0,y:0,width:340,height:200),styleMask:[.titled],backing:.buffered,defer:false)
    w.isReleasedWhenClosed=false;w.center()
    w.level = .floating
    w.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary]
    let m=Model();w.contentView=NSHostingView(rootView:Probe(m:m,specs:specs));w.makeKeyAndOrderFront(nil);app.activate(ignoringOtherApps:true);w.orderFrontRegardless()
    defer {w.orderOut(nil)}
    func settle(_ t: Double) { CATransaction.flush(); RunLoop.current.run(until:Date().addingTimeInterval(t)) }
    func mark(_ i:Int32) {
        let front=NSWorkspace.shared.frontmostApplication?.processIdentifier == ProcessInfo.processInfo.processIdentifier
        let own=CGWindowListCopyWindowInfo([.optionOnScreenOnly,.excludeDesktopElements],kCGNullWindowID) as? [[String:Any]] ?? []
        let index=own.firstIndex { ($0[kCGWindowNumber as String] as? Int)==w.windowNumber }
        var overlapping=0
        if let index, let bounds=own[index][kCGWindowBounds as String] as? [String:Any], let rect=CGRect(dictionaryRepresentation:bounds as CFDictionary) {
            for entry in own.prefix(index) {
                if let b=entry[kCGWindowBounds as String] as? [String:Any], let r=CGRect(dictionaryRepresentation:b as CFDictionary), r.intersects(rect), (entry[kCGWindowAlpha as String] as? Double ?? 1)>0 { overlapping += 1 }
            }
        }
        print("WINDOW_STATE",i,front,w.isKeyWindow,w.occlusionState.contains(.visible),index != nil,overlapping);fflush(stdout)
        lp23_marker(i)
    }
    func event(_ type: NSEvent.EventType, _ x: Double, _ y: Double) {
        guard let e=NSEvent.mouseEvent(with:type,location:NSPoint(x:x,y:y),modifierFlags:[],timestamp:ProcessInfo.processInfo.systemUptime,windowNumber:w.windowNumber,context:nil,eventNumber:0,clickCount:1,pressure:type == .leftMouseDown ? 1:0) else {return}
        w.sendEvent(e)
    }
    settle(0.4); app.activate(ignoringOtherApps:true); w.makeKeyAndOrderFront(nil); w.orderFrontRegardless(); settle(1.1); mark(0)
    for i in 1..<specs.count {
        mark(Int32(i*10))
        if i==1 || i==3 {event(.mouseMoved,163,100);event(.leftMouseDown,163,100)}
        withAnimation(.spring(response:i%2==0 ? 0.36:0.5,dampingFraction:1,blendDuration:0.1)){m.phase=i}
        settle(i==specs.count-1 ? Double(CommandLine.arguments.last ?? "0.8") ?? 0.8 : 0.09)
        mark(Int32(i*10+1))
        if i==1 || i==3 {event(.leftMouseDragged,188,109);event(.leftMouseUp,188,109)}
        settle(i==specs.count-1 ? 0.3:0.08)
        mark(Int32(i*10+2))
    }
    mark(99)
}
MainActor.assumeIsolated { run() }


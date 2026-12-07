// Owned programmatic public control actions are distinct from hardware
// input and from NSWindow.sendEvent. This fixture does not activate the app
// or make a window key; its one window is ordered behind other applications.
import AppKit
import SwiftUI
import QuartzCore
import Metal

let implicitAnimation = Animation.linear(duration:0.125)
let explicitAnimation = Animation.easeInOut(duration:0.25)

@MainActor enum Trace {
    static var current: Int? = nil
    static var records: [[String: Any]] = []
    static func add(_ stage: String, _ t: Transaction? = nil) {
        guard let id = current else { return }
        var r: [String:Any] = ["id":id,"ordinal":records.count,"stage":stage]
        if let t {
            let a = t.animation
            r["animation"] = a == nil ? "nil" : a == implicitAnimation ? "implicit" :
                a == explicitAnimation ? "explicit" : "other"
            r["disabled"] = t.disablesAnimations
        }
        records.append(r)
    }
}
@MainActor final class Model: ObservableObject {
    @Published var phase = 0
    @Published var selected = 0
    @Published var on = false
    @Published var slider = 0.25
    @Published var clicks = 0
    @Published var controlsDisabled = false
    var state: [Double] { [Double(phase),slider,Double(selected),on ? 1:0,Double(clicks)] }
}
struct Probe: View {
    @ObservedObject var m: Model
    var body: some View {
        VStack(spacing: 8) {
            Text("\(m.phase)").frame(width:m.phase%2==0 ? 90:140,height:36)
                .glassEffect(m.phase%2==0 ? .regular:.clear)
                .transaction { Trace.add("leaf",$0) }
                .transaction { t in
                    // Explicit authored override is independent of the public
                    // binding's transaction. Odd phase is a discriminating case.
                    if m.phase%2==1 { t.animation = explicitAnimation }
                    Trace.add("override",t)
                }
                .animation(implicitAnimation,value:m.phase)
                .transaction { Trace.add("root",$0) }
            VStack {
                Toggle("Toggle",isOn:Binding(get:{m.on},set:{v,tx in
                    Trace.add("switch-binding",tx)
                    withTransaction(tx){m.on=v;m.phase+=1}
                })).toggleStyle(.switch)
                Slider(value:Binding(get:{m.slider},set:{v,tx in
                    Trace.add("slider-binding",tx)
                    withTransaction(tx){m.slider=v;m.phase+=1}
                }))
                Picker("Picker",selection:Binding(get:{m.selected},set:{v,tx in
                    Trace.add("picker-binding",tx)
                    withTransaction(tx){m.selected=v;m.phase+=1}
                })){Text("A").tag(0);Text("B").tag(1);Text("C").tag(2)}.pickerStyle(.segmented)
                Button("Button"){Trace.add("button-action");m.clicks+=1;m.phase+=1}
                    .buttonStyle(.glass)
            }.disabled(m.controlsDisabled).frame(width:220)
        }.padding(20)
    }
}
@MainActor func emit(_ o:[String:Any]) {
    print(String(decoding:try! JSONSerialization.data(withJSONObject:o,options:[.sortedKeys]),as:UTF8.self))
    fflush(stdout)
}
@MainActor func main() {
    precondition(MTLCreateSystemDefaultDevice()?.name=="Apple M2")
    let held=CommandLine.arguments.contains("held")
    let app=NSApplication.shared;app.setActivationPolicy(.accessory)
    let w=NSWindow(contentRect:NSRect(x:0,y:0,width:340,height:280),styleMask:[.titled],backing:.buffered,defer:false)
    w.isReleasedWhenClosed=false
    let m=Model()
    w.contentView=NSHostingView(rootView:Probe(m:m))
    w.orderBack(nil)
    defer { w.orderOut(nil);w.close() }
    func settle(_ t:Double=0.10) {
        CATransaction.flush()
        RunLoop.current.run(until:Date().addingTimeInterval(t))
        w.contentView?.layoutSubtreeIfNeeded()
        precondition(!w.isKeyWindow && !app.isActive)
    }
    func views(_ v:NSView)->[NSView] { [v]+v.subviews.flatMap(views) }
    func control(_ kind:String)->NSControl? {
        let cs=views(w.contentView!).compactMap{$0 as? NSControl}
        switch kind {
        case "switch": return cs.first{$0 is NSSwitch}
        case "slider": return cs.first{$0 is NSSlider}
        case "picker": return cs.first{$0 is NSSegmentedControl}
        case "button": return cs.first{$0 is NSButton}
        default:return nil
        }
    }
    settle(0.3)
    let s1=held ? 0.625:0.75, s2=held ? 0.125:0.5, p1=held ? 2:1
    let sequence:[(String,Double,Bool)]=[
        ("switch",1,false),("slider",s1,false),("picker",Double(p1),false),
        ("button",1,false),("switch",0,false),("slider",s2,false),
        ("picker",0,false),("button",1,false),
        ("slider",s2,false),("picker",0,false),("switch",0,false),
        ("button",1,true),("button",1,false)]
    for (id,step) in sequence.enumerated() {
        m.controlsDisabled=step.2
        settle(0.12)
        let before=m.state
        Trace.records=[];Trace.current=id
        var sent=false
        var kind="missing"
        var enabled:Bool?=nil
        if let c=control(step.0) {
            kind=String(describing:type(of:c));enabled=c.isEnabled
            if let s=c as? NSSlider {
                s.doubleValue=step.1
                sent=s.sendAction(s.action,to:s.target)
            } else if let s=c as? NSSwitch {
                s.state=step.1==1 ? .on:.off
                sent=s.sendAction(s.action,to:s.target)
            } else if let s=c as? NSSegmentedControl {
                s.selectedSegment=Int(step.1)
                sent=s.sendAction(s.action,to:s.target)
            } else if let b=c as? NSButton {
                b.performClick(nil)
                // A performClick invocation is not proof of action delivery.
                sent=true
            }
        }
        settle(0.15);Trace.current=nil
        emit(["kind":"programmatic-control-action","id":id,"held":held,"control":step.0,
              "requested":step.1,"disabled":step.2,"nativeClass":kind,"nativeEnabled":enabled as Any? ?? NSNull(),
              "sent":sent,"before":before,"after":m.state,"records":Trace.records,
              "key":w.isKeyWindow,"active":app.isActive,"visible":w.isVisible,
              "firstResponder":(w.firstResponder as? NSView).map{String(describing:type(of:$0))} ?? "not-view"])
    }
}
MainActor.assumeIsolated{main()}

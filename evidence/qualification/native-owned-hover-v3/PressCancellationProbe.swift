import AppKit
import SwiftUI
import QuartzCore
import Metal

@MainActor func emit(_ row:[String:Any]) {
    print(String(decoding:try! JSONSerialization.data(withJSONObject:row,options:[.sortedKeys]),as:UTF8.self))
    fflush(stdout)
}
func pt(_ p:CGPoint)->[Double] {[p.x,p.y]}
func rect(_ r:CGRect)->[Double] {[r.origin.x,r.origin.y,r.width,r.height]}
func word(_ v:Double)->String {String(format:"%016llx",v.bitPattern)}
func matrix(_ l:CALayer)->[String] {
    (l.filters ?? []).compactMap { f in
        guard let o=f as? NSObject,(o.value(forKey:"type") as? String)=="vibrantColorMatrix",
              let v=o.value(forKey:"inputColorMatrix") as? NSValue,
              String(cString:v.objCType)=="{CAColorMatrix=ffffffffffffffffffff}" else {return nil}
        var d=[UInt8](repeating:0,count:80)
        d.withUnsafeMutableBytes{v.getValue($0.baseAddress!,size:80)}
        return d.map{String(format:"%02x",$0)}.joined()
    }
}
func layers(_ l:CALayer,_ path:String="0")->[[String:Any]] {
    let type=NSStringFromClass(Swift.type(of:l))
    var q:[String:Any]=["path":path,"type":type,"bounds":rect(l.bounds),"position":pt(l.position),"opacity":l.opacity,"hidden":l.isHidden,"matrix":matrix(l),"animations":l.animationKeys() ?? []]
    if let p=l.presentation(){q["presentation"]=["bounds":rect(p.bounds),"position":pt(p.position),"opacity":p.opacity,"matrix":matrix(p)]}
    if type=="CABackdropLayer" {
        var filters:[[String:Any]]=[]
        for f in l.filters ?? [] {
            guard let o=f as? NSObject else {continue}
            var words:[String:String]=[:],other:[String:String]=[:]
            for k in (o.value(forKey:"inputKeys") as? [String] ?? []).sorted() {
                if let v=o.value(forKey:k) as? NSNumber {words[k]=word(v.doubleValue)}
                else if k.lowercased().contains("focus") || k.lowercased().contains("hover") || k.lowercased().contains("press") || k.lowercased().contains("refraction") {other[k]=String(describing:o.value(forKey:k))}
            }
            filters.append(["type":o.value(forKey:"type") as? String ?? "unknown","words":words,"other":other])
        }
        q["filters"]=filters
    }
    return [q]+(l.sublayers ?? []).enumerated().flatMap{layers($0.element,path+"."+String($0.offset))}
}
@MainActor final class Model:ObservableObject {
    @Published var dx:CGFloat=0
    @Published var enabled=true
    @Published var wantsFocus=true
    let interactive:Bool
    let held:Bool
    var stage=0
    var eventID=0
    var callbacks:[[String:Any]]=[]
    var clicks=0
    let button=CommandLine.arguments.contains("button")
    let plain=CommandLine.arguments.contains("plain")
    let noEvents=CommandLine.arguments.contains("no-events")
    let light=CommandLine.arguments.contains("light")
    let clear=CommandLine.arguments.contains("clear")
    init(interactive:Bool,held:Bool){self.interactive=interactive;self.held=held}
    func hover(_ name:String,_ phase:String,_ p:CGPoint?=nil){
        let row:[String:Any]=["kind":"hover","name":name,"phase":phase,"point":p.map(pt) as Any? ?? NSNull(),"stage":stage,"event":eventID,"time":ProcessInfo.processInfo.systemUptime]
        callbacks.append(row);emit(row)
    }
}
struct Probe: View {
    @ObservedObject var m:Model
    @FocusState var focused:Bool
    @ViewBuilder var control: some View {
        if m.button && !m.plain {
            Button{m.clicks+=1;emit(["kind":"action","stage":m.stage,"event":m.eventID,"clicks":m.clicks])} label:{Text("Owned glass").frame(width:m.held ? 110:136,height:m.held ? 44:52)}.buttonStyle(.glass(m.clear ? .clear:.regular))
        } else if m.button {
            Button{m.clicks+=1;emit(["kind":"action","stage":m.stage,"event":m.eventID,"clicks":m.clicks])} label:{Text("Owned glass").frame(width:m.held ? 110:136,height:m.held ? 44:52)}.buttonStyle(.plain)
            .glassEffect(m.interactive ? .regular.interactive():.regular,in:Capsule())
        } else {
            Text("Owned glass").frame(width:m.held ? 110:136,height:m.held ? 44:52)
                .glassEffect(m.interactive ? .regular.interactive():.regular,in:Capsule())
                .onTapGesture{m.clicks+=1;emit(["kind":"action","stage":m.stage,"event":m.eventID,"clicks":m.clicks])}
        }
    }
    var body:some View {
        ZStack {
            Color(white:0.5)
            control.disabled(!m.enabled).focusable().focused($focused).onChange(of:m.wantsFocus,initial:true){_,v in focused=v}.onHover{m.hover("discrete",$0 ? "enter":"exit")}
                .onContinuousHover{phase in
                    switch phase{
                    case .active(let p):m.hover("continuous","active",p)
                    case .ended:m.hover("continuous","ended")
                    }
                }
        }.frame(width:360,height:220).environment(\.colorScheme,m.light ? .light:.dark)
    }

}
@MainActor final class Win:NSWindow {
    var hook:((NSEvent)->Void)?
    override func sendEvent(_ e:NSEvent){
        if [.mouseEntered,.mouseExited,.mouseMoved,.leftMouseDown,.leftMouseDragged,.leftMouseUp].contains(e.type){hook?(e)}
        super.sendEvent(e)
    }
}
@MainActor final class Tracker:NSView {
    var track:NSTrackingArea?
    var record:((String,NSEvent)->Void)?
    override func updateTrackingAreas(){
        if let t=track {removeTrackingArea(t)}
        let t=NSTrackingArea(rect:bounds,options:[.mouseEnteredAndExited,.mouseMoved,.activeInKeyWindow,.inVisibleRect,.enabledDuringMouseDrag],owner:self,userInfo:nil)
        addTrackingArea(t);track=t
        super.updateTrackingAreas()
    }
    override func mouseEntered(with e:NSEvent){record?("enter",e)}
    override func mouseExited(with e:NSEvent){record?("exit",e)}
    override func mouseMoved(with e:NSEvent){record?("move",e)}
}
@MainActor func run(){
    let args=CommandLine.arguments,held=args.contains("held"),interactive = !args.contains("control"),app=NSApplication.shared
    let previous=NSWorkspace.shared.frontmostApplication
    let m=Model(interactive:interactive,held:held)
    let pointer=NSEvent.mouseLocation
    let screen=NSScreen.screens.first{$0.frame.contains(pointer)} ?? NSScreen.main!
    let f=screen.visibleFrame
    let pos=CGPoint(x:max(f.minX,min(pointer.x-180,f.maxX-360)),y:max(f.minY,min(pointer.y-110,f.maxY-250)))
    let win=Win(contentRect:CGRect(origin:pos,size:CGSize(width:360,height:220)),styleMask:[.titled,.closable],backing:.buffered,defer:false)
    win.isReleasedWhenClosed=false;win.title="LP26 | Owned hover diagnostic"
    let host=NSHostingView(rootView:Probe(m:m))
    let root=NSView(frame:CGRect(x:0,y:0,width:360,height:220))
    root.wantsLayer=true;host.frame=root.bounds;root.addSubview(host)
    // Separate AppKit tracking witness outside glass. Never intercept glass region.
    let tracker=Tracker(frame:CGRect(x:12,y:12,width:50,height:40))
    tracker.record={phase,e in emit(["kind":"tracking","phase":phase,"stage":m.stage,"event":e.eventNumber,"point":pt(tracker.convert(e.locationInWindow,from:nil)),"area":e.trackingArea === tracker.track])}
    root.addSubview(tracker)
    win.contentView=root;win.acceptsMouseMovedEvents=true
    win.hook={e in
        m.eventID=e.eventNumber
        emit(["kind":"delivery","stage":m.stage,"id":e.eventNumber,"type":e.type.rawValue,"point":pt(e.locationInWindow),"time":e.timestamp,"current":NSApp.currentEvent?.timestamp==e.timestamp && NSApp.currentEvent?.type==e.type,"constructed":e.eventNumber>=10000 && e.eventNumber<20000])
    }
    func settle(_ t:Double){CATransaction.flush();RunLoop.current.run(until:Date().addingTimeInterval(t))}
    func state()->[String:Any]{
        ["active":app.isActive,"key":win.isKeyWindow,"main":win.isMainWindow,"frontmost":NSWorkspace.shared.frontmostApplication?.processIdentifier==ProcessInfo.processInfo.processIdentifier,"visible":win.isVisible,"occlusionVisible":win.occlusionState.contains(.visible),"pointer":pt(win.mouseLocationOutsideOfEventStream),"dx":m.dx,"scale":win.backingScaleFactor]
    }
    func snapshot(_ phase:String){
        emit(["kind":"snapshot","phase":phase,"stage":m.stage,"time":ProcessInfo.processInfo.systemUptime,"state":state(),"layers":layers(host.layer!),"hoverCount":m.callbacks.count,"clicks":m.clicks,"enabled":m.enabled])
    }
    win.makeKeyAndOrderFront(nil);app.activate()
    defer {win.orderOut(nil);win.close();if let p=previous,p.processIdentifier != ProcessInfo.processInfo.processIdentifier {_=p.activate(options:[])}}
    settle(0.7);_=win.makeFirstResponder(host);settle(0.35)
    emit(["kind":"setup","state":state(),"interactive":interactive,"held":held,"button":m.button,"plain":m.plain,"noEvents":m.noEvents,"scheme":m.light ? "light":"dark","style":m.clear ? "clear":"regular","device":MTLCreateSystemDefaultDevice()?.name ?? "none"])
    guard app.isActive,win.isKeyWindow,win.isMainWindow else {emit(["kind":"rejected"]);return}
    snapshot("baseline")
    let inside=CGPoint(x:180,y:110)
    let outside=CGPoint(x:300,y:110)
    var serial=10000
    func sample(_ name:String,_ action:()->Void){
        m.stage+=1
        emit(["kind":"intervention","stage":m.stage,"name":name])
        action();snapshot("immediate");settle(0.025);snapshot("early");settle(0.15);snapshot("late")
    }
    func mouse(_ type:NSEvent.EventType,_ point:CGPoint){
        serial+=1
        win.sendEvent(NSEvent.mouseEvent(with:type,location:point,modifierFlags:[],timestamp:ProcessInfo.processInfo.systemUptime,windowNumber:win.windowNumber,context:nil,eventNumber:serial,clickCount:type == .mouseMoved ? 0:1,pressure:type == .leftMouseDown ? 1:0)!)
    }
    func key(_ type:NSEvent.EventType,_ code:UInt16,_ ch:String){
        serial+=1;m.eventID=serial
        emit(["kind":"keyDelivery","stage":m.stage,"id":serial,"type":type.rawValue,"code":code])
        win.sendEvent(NSEvent.keyEvent(with:type,location:inside,modifierFlags:[],timestamp:ProcessInfo.processInfo.systemUptime,windowNumber:win.windowNumber,context:nil,characters:ch,charactersIgnoringModifiers:ch,isARepeat:false,keyCode:code)!)
    }
    sample("down-disable"){mouse(.leftMouseDown,inside)}
    sample("disable"){m.enabled=false}
    sample("up-disabled"){mouse(.leftMouseUp,inside)}
    sample("enable"){m.enabled=true}
    sample("down-escape"){mouse(.leftMouseDown,inside)}
    sample("escape-down"){key(.keyDown,53,"\u{1b}")}
    sample("escape-up"){key(.keyUp,53,"\u{1b}")}
    sample("up-escape"){mouse(.leftMouseUp,inside)}
    sample("down-resign"){mouse(.leftMouseDown,inside)}
    let other=NSWindow(contentRect:NSRect(x:0,y:0,width:80,height:60),styleMask:[.titled],backing:.buffered,defer:false)
    other.isReleasedWhenClosed=false
    other.title="LP26 owned focus control"
    other.setFrameOrigin(NSPoint(x:pos.x,y:pos.y))
    sample("resign-key"){other.makeKeyAndOrderFront(nil)}
    sample("restore-key"){other.orderOut(nil);win.makeKeyAndOrderFront(nil);_=win.makeFirstResponder(host)}
    sample("up-after-resign"){mouse(.leftMouseUp,inside)}
    other.close()
    sample("focus-off"){m.wantsFocus=false}
    sample("focus-on"){m.wantsFocus=true}
    sample("space-down"){key(.keyDown,49," ")}
    sample("space-up"){key(.keyUp,49," ")}
    sample("return-down"){key(.keyDown,36,"\r")}
    sample("return-up"){key(.keyUp,36,"\r")}
    sample("normal-down"){mouse(.leftMouseDown,inside)}
    sample("normal-up"){mouse(.leftMouseUp,inside)}
    sample("outside-down"){mouse(.leftMouseDown,outside)}
    sample("outside-up"){mouse(.leftMouseUp,inside)}
    emit(["kind":"done","state":state(),"callbacks":m.callbacks.count])
}
MainActor.assumeIsolated {
    let args=CommandLine.arguments
    if let i=args.firstIndex(of:"output"),i+1<args.count {guard freopen(args[i+1],"w",stdout) != nil else {fatalError("output")}}
    let app=NSApplication.shared;app.setActivationPolicy(.regular)
    DispatchQueue.main.async {run();app.terminate(nil)}
    app.run()
}

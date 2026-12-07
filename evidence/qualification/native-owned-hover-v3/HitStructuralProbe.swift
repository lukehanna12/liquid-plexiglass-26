import AppKit
import SwiftUI
import ObjectiveC
import Darwin
@inline(never) func inspect(_ view:NSView,_ p:NSPoint) {
    let sel=#selector(NSView.hitTest(_:))
    let cls:AnyClass=type(of:view)
    let imp=class_getMethodImplementation(cls,sel)!
    var d=Dl_info()
    let ptr=unsafeBitCast(imp,to:UnsafeRawPointer.self)
    dladdr(ptr,&d)
    let image=d.dli_fname.map{String(cString:$0)} ?? "unknown"
    let sym=d.dli_sname.map{String(cString:$0)} ?? "unknown"
    let offset=UInt(bitPattern:ptr)-UInt(bitPattern:d.dli_fbase)
    print("METHOD",NSStringFromClass(cls),image,sym,String(offset,radix:16))
    let hit=view.hitTest(p)
    print("HIT",hit.map{NSStringFromClass(type(of:$0))} ?? "nil")
}
MainActor.assumeIsolated{
    let app=NSApplication.shared
    app.setActivationPolicy(.prohibited)
    let w=NSWindow(contentRect:NSRect(x:0,y:0,width:300,height:200),styleMask:[.titled],backing:.buffered,defer:false)
    let root=NSView(frame:w.contentView!.bounds)
    w.contentView=root
    let child=NSView(frame:NSRect(x:20,y:20,width:100,height:70));root.addSubview(child)
    let glass=NSGlassEffectView(frame:NSRect(x:130,y:60,width:100,height:70))
    glass.contentView=NSView(frame:NSRect(x:0,y:0,width:100,height:70));root.addSubview(glass)
    root.layoutSubtreeIfNeeded()
    inspect(root,NSPoint(x:40,y:40));inspect(root,NSPoint(x:150,y:80));inspect(glass,NSPoint(x:150,y:80))
    let host=NSHostingView(rootView:Text("owned").frame(width:100,height:60).glassEffect(.regular.interactive()))
    host.frame=NSRect(x:0,y:0,width:100,height:60)
    w.contentView=host;host.layoutSubtreeIfNeeded()
    inspect(host,NSPoint(x:50,y:30))
}

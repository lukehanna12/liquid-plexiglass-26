import AppKit
import SwiftUI
import Metal
import QuartzCore
@inline(never) @_cdecl("lp24_face_marker")
public func lp24_face_marker(_ i:Int32){ print("MARKER",i);fflush(stdout) }
struct Face:View {
 let gray:Double
 let scheme:ColorScheme
 var body:some View {
  ZStack { Color(.sRGB,white:gray,opacity:1); Button(action:{}){Text("Control").frame(width:100,height:30)}.buttonStyle(.glass) }
    .frame(width:300,height:200).environment(\.colorScheme,scheme)
 }
}
@MainActor func main(){
 precondition(MTLCreateSystemDefaultDevice()?.name=="Apple M2")
 let dark=CommandLine.arguments[1]=="dark",gray=Double(CommandLine.arguments[2])!
 lp24_face_marker(0)
 let app=NSApplication.shared;app.setActivationPolicy(.accessory)
 let w=NSWindow(contentRect:NSRect(x:0,y:0,width:300,height:200),styleMask:[.titled],backing:.buffered,defer:false)
 w.isReleasedWhenClosed=false;w.center();w.appearance=NSAppearance(named:dark ? .darkAqua:.aqua)
 w.contentView=NSHostingView(rootView:Face(gray:gray,scheme:dark ? .dark:.light));w.makeKeyAndOrderFront(nil)
 CATransaction.flush();RunLoop.current.run(until:Date().addingTimeInterval(3.0))
 lp24_face_marker(99);w.orderOut(nil)
}
MainActor.assumeIsolated { main() }

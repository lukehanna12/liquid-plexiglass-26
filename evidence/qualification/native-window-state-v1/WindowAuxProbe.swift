import AppKit
MainActor.assumeIsolated {
 let app=NSApplication.shared;app.setActivationPolicy(.regular)
 DispatchQueue.main.async {
  let s=NSScreen.main!.visibleFrame
  let w=NSWindow(contentRect:NSRect(x:s.maxX-180,y:s.maxY-180,width:120,height:80),styleMask:[.titled],backing:.buffered,defer:false)
  w.isReleasedWhenClosed=false;w.title="LP26 | Owned app control"
  w.makeKeyAndOrderFront(nil);app.activate()
  DispatchQueue.main.asyncAfter(deadline:.now()+1.4){w.orderOut(nil);w.close();app.terminate(nil)}
 }
 app.run()
}

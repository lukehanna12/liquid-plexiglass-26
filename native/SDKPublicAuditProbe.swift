import SwiftUI
import AppKit
@MainActor func audit() {
 let _ = NSApplication.shared
 let v = NSGlassEffectView(frame: CGRect(x:0,y:0,width:120,height:40))
 let c = NSGlassEffectContainerView(frame: .zero)
 let item = NSToolbarItem(itemIdentifier: .init("probe"))
 let b = NSButton(title:"Probe",target:nil,action:nil)
 print("VIEW",v.style.rawValue,v.cornerRadius,v.tintColor == nil,v.contentView == nil)
 print("CONTAINER",c.spacing,c.contentView == nil)
 v.style = .clear;v.cornerRadius = 7.25;v.tintColor = .red
 let content = NSView();v.contentView = content;c.contentView = v;c.spacing = 12.5
 print("SET",v.style.rawValue,v.cornerRadius,v.tintColor == NSColor.red,v.contentView === content,c.contentView === v,c.spacing)
 print("TOOLBAR",item.style.rawValue,item.backgroundTintColor == nil,item.isBordered)
 item.style = .prominent;item.backgroundTintColor = .blue;item.isBordered = true
 print("TOOLBAR_SET",item.style.rawValue,item.backgroundTintColor == NSColor.blue,item.isBordered)
 b.bezelStyle = .glass
 print("BEZEL",b.bezelStyle.rawValue)
 print("INTERACTIVE_SELECTOR",v.responds(to:NSSelectorFromString("effectIsInteractive")))
}
MainActor.assumeIsolated { audit() }
struct CustomizableCoverage: View {
 var body: some View {
  Text("a").toolbar(id:"lp26-probe") {
   ToolbarItem(id:"a") { Text("a") }.sharedBackgroundVisibility(.automatic)
   ToolbarItem(id:"b") { Text("b") }.sharedBackgroundVisibility(.hidden)
  }
 }
}
@available(macOS 26.1, *)
struct Coverage: View {
 @Namespace var n
 var body: some View {
  GlassEffectContainer(spacing:nil) {
   Button("a") {}.buttonStyle(.glass(.clear)).glassEffect(.regular.tint(nil).interactive(), in: Circle()).glassEffectID("a",in:n).glassEffectUnion(id:"u",namespace:n).glassEffectTransition(.matchedGeometry)
   Button("b") {}.buttonStyle(.glassProminent)
   Button("c") {}.buttonStyle(GlassButtonStyle())
   Button("d") {}.buttonStyle(GlassButtonStyle(.clear))
   Button("e") {}.buttonStyle(GlassProminentButtonStyle())
   Button("f") {}.buttonStyle(.glass)
   Text("m").glassEffect(.identity).glassEffectTransition(.materialize)
   Text("i").glassEffect(.clear).glassEffectTransition(.identity)
   Text("default").glassEffect()

  }.toolbar {
   ToolbarItem { Text("a") }.sharedBackgroundVisibility(.hidden)
   ToolbarSpacer(.fixed)
   ToolbarItem { Text("b") }.sharedBackgroundVisibility(.visible)
  }
 }
}

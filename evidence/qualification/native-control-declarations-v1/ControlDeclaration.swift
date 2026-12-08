import AppKit
import Foundation

final class Receiver: NSObject {
    var actions = 0
    @objc func receive(_ sender: Any?) { actions += 1 }
}
func out(_ record: [String: Any]) {
    let data = try! JSONSerialization.data(withJSONObject: record, options: [.sortedKeys])
    print(String(decoding: data, as: UTF8.self))
}
let app = NSApplication.shared
app.setActivationPolicy(.accessory)
let window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 520, height: 340), styleMask: [.titled], backing: .buffered, defer: false)
window.isReleasedWhenClosed = false
let host = NSView(frame: NSRect(x: 0, y: 0, width: 520, height: 340))
window.contentView = host
let receiver = Receiver()
let held = CommandLine.arguments.contains("--held")
let dark = CommandLine.arguments.contains("--dark")
window.appearance = NSAppearance(named: dark ? .darkAqua : .aqua)
let sizes: [NSControl.ControlSize] = held ? [.mini, .large] : [.small, .regular]
let names = held ? ["Longer item", "B", "Another label", "D"] : ["A", "Second label", "C"]
out(["kind":"header","os":ProcessInfo.processInfo.operatingSystemVersionString,"scale":window.backingScaleFactor,"held":held,"dark":dark])
func mount(_ c: NSControl) {
    c.frame = NSRect(x: 20, y: 20, width: 300, height: 30)
    host.addSubview(c)
    c.target = receiver
    c.action = #selector(Receiver.receive(_:))
    c.layoutSubtreeIfNeeded()
}
func size(_ c: NSControl) -> [Double] { [c.fittingSize.width, c.fittingSize.height] }
for cs in sizes {
    for rtl in [false,true] {
        let seg = NSSegmentedControl(labels:names, trackingMode:.selectOne, target:receiver, action:#selector(Receiver.receive(_:)))
        seg.controlSize = cs
        seg.userInterfaceLayoutDirection = rtl ? .rightToLeft : .leftToRight
        mount(seg)
        seg.setEnabled(false, forSegment: 1)
        for enabled in [true,false] {
            seg.isEnabled = enabled
            for index in [0,1,names.count-1,0] {
                let previous = seg.selectedSegment, a = receiver.actions
                seg.selectedSegment = index
                out(["kind":"segment","size":cs.rawValue,"rtl":rtl,"enabled":enabled,"itemEnabled":seg.isEnabled(forSegment:index),"input":index,"previous":previous,"selected":seg.selectedSegment,"actions":receiver.actions-a,"fitting":size(seg),"count":names.count,"mounted":seg.window === window])
            }
        }
        seg.removeFromSuperview()
        let menu = NSPopUpButton(frame:.zero,pullsDown:false)
        menu.addItems(withTitles:names)
        menu.menu?.autoenablesItems = false
        menu.item(at:1)?.isEnabled = false
        menu.controlSize = cs
        menu.userInterfaceLayoutDirection = rtl ? .rightToLeft : .leftToRight
        mount(menu)
        for enabled in [true,false] {
            menu.isEnabled = enabled
            for index in [0,1,names.count-1,0] {
                let previous = menu.indexOfSelectedItem, a = receiver.actions
                menu.selectItem(at:index)
                out(["kind":"menu","size":cs.rawValue,"rtl":rtl,"enabled":enabled,"itemEnabled":menu.item(at:index)!.isEnabled,"input":index,"previous":previous,"selected":menu.indexOfSelectedItem,"actions":receiver.actions-a,"fitting":size(menu),"count":names.count,"mounted":menu.window === window])
            }
        }
        menu.removeFromSuperview()
    }
}
window.close()
out(["kind":"done"])

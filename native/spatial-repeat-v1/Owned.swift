// Pass 20C: public owned CARenderer controls, no instrumentation or external capture.
import AppKit
import SwiftUI
import Metal
import QuartzCore
import Foundation
struct TestCase:Codable {
    let name:String
    let a:Int // -1 absent, 0 clear, 1 regular, 2 identity
    let b:Int
    let geometry:Int
    let shift:Int
    let reset:Bool
    let fixed:Bool
    let warmup:Double
    let palette:Int
}
let W=160,H=112
struct Scene:View {
    let c:TestCase
    @Namespace var ns
    func glass(_ code:Int,_ i:Int)->Glass {
        let g:Glass = code == 0 ? .clear : code == 1 ? .regular : .identity
        return g.tint(i == 0 ? Color(.sRGB,red:0.75,green:0.125,blue:0.25,opacity:0.375) : Color(.sRGB,red:0.125,green:0.375,blue:0.875,opacity:0.375))
    }
    @ViewBuilder func item(_ i:Int,_ style:Int)->some View {
        if style >= 0 {
            let w:CGFloat = i == 0 ? 90 : 84
            let h:CGFloat = i == 0 ? 54 : 62
            let shape = c.geometry == 0 ? AnyShape(Capsule()) : AnyShape(RoundedRectangle(cornerRadius: i == 0 ? 8 : 17))
            Color.clear.frame(width:w,height:h).glassEffect(glass(style,i),in:shape)
                .glassEffectID(i,in:ns).offset(x:i == 0 ? 14:CGFloat(62+c.shift),y:i == 0 ? 14:40)
        }
    }
    var body:some View {
        ZStack(alignment:.topLeading) {
            HStack(spacing:0) {
                ForEach(0..<4,id:\.self) { i in
                    let rgb:[[Double]] = c.palette == 0 ? [[0.25,0.5,0.75],[0.9,0.2,0.1],[0.17,0.39,0.93],[0.72,0.11,0.46]] : [[0.62,0.12,0.3],[0.08,0.7,0.5],[0.52,0.61,0.27],[0.14,0.35,0.86]]
                    Color(.sRGB,red:rgb[i][0],green:rgb[i][1],blue:rgb[i][2]).frame(width:40,height:112)
                }
            }
            item(0,c.a)
            item(1,c.b)
        }.frame(width:160,height:112,alignment:.topLeading).clipped().environment(\.colorScheme,.dark)
    }
}
@MainActor func run() throws {
    let args=CommandLine.arguments
    let cases=try JSONDecoder().decode([TestCase].self,from:Data(contentsOf:URL(fileURLWithPath:args[1])))
    let dir=URL(fileURLWithPath:args[2],isDirectory:true)
    let device=MTLCreateSystemDefaultDevice()!
    precondition(device.name=="Apple M2")
    let queue=device.makeCommandQueue()!
    let app=NSApplication.shared;app.setActivationPolicy(.prohibited)
    let bounds=CGRect(x:0,y:0,width:W,height:H)
    let initial=Data(repeating:0,count:W*H*8)
    for c in cases {
        let out=dir.appendingPathComponent(c.name,isDirectory:true)
        try FileManager.default.createDirectory(at:out,withIntermediateDirectories:true)
        let vf=NSScreen.main!.visibleFrame
        let placement=CGRect(x:vf.midX-80,y:vf.midY-56,width:160,height:112)
        let win=NSWindow(contentRect:placement,styleMask:[.borderless],backing:.buffered,defer:false)
        precondition(vf.contains(win.frame))
        win.isReleasedWhenClosed=false;win.hasShadow=false;win.isOpaque=true;win.backgroundColor = .black;win.colorSpace = .sRGB;win.appearance=NSAppearance(named:.darkAqua)
        let host=NSHostingView(rootView:Scene(c:c));host.frame=bounds;host.wantsLayer=true
        win.contentView=host;win.orderFront(nil)
        host.needsLayout=true;host.layoutSubtreeIfNeeded();host.displayIfNeeded();CATransaction.flush()
        RunLoop.current.run(until:Date().addingTimeInterval(c.warmup))
        let td=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba16Float,width:W,height:H,mipmapped:false)
        td.storageMode = .shared;td.usage=[.renderTarget,.shaderRead]
        let target=device.makeTexture(descriptor:td)!
        func clear(){initial.withUnsafeBytes{target.replace(region:MTLRegionMake2D(0,0,W,H),mipmapLevel:0,withBytes:$0.baseAddress!,bytesPerRow:W*8)}}
        clear()
        let renderer=CARenderer(mtlTexture:target,options:[kCARendererColorSpace:CGColorSpace(name:CGColorSpace.extendedLinearSRGB)!,kCARendererMetalCommandQueue:queue])
        renderer.layer=host.layer!;renderer.bounds=bounds
        let t=CACurrentMediaTime()
        for frame in 0..<5 {
            precondition(!win.isKeyWindow && !win.isMainWindow && !app.isActive && win.isVisible)
            if c.reset {clear()}
            let timestamp=c.fixed ? t : t+Double(frame)/60
            renderer.beginFrame(atTime:timestamp,timeStamp:nil);renderer.addUpdate(bounds);renderer.render();renderer.endFrame()
            let sync=queue.makeCommandBuffer()!;sync.commit();sync.waitUntilCompleted();precondition(sync.status == .completed)
            var raw=Data(count:W*H*8)
            raw.withUnsafeMutableBytes{target.getBytes($0.baseAddress!,bytesPerRow:W*8,from:MTLRegionMake2D(0,0,W,H),mipmapLevel:0)}
            try raw.write(to:out.appendingPathComponent("frame-\(frame).bin"))
            RunLoop.current.run(until:Date().addingTimeInterval(0.04))
        }
        renderer.layer=nil;win.orderOut(nil);win.contentView=nil
    }
}
try MainActor.assumeIsolated{try run()}

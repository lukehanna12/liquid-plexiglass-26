// Owned public multi-glass CARenderer scenes. Never read desktop/display pixels.
import AppKit
import SwiftUI
import QuartzCore
import Metal
import Foundation
import CryptoKit

struct Case: Codable {
    let name:String
    let seed:Int
    let style:Int
    let order:Int
    let grouping:Int
    let alpha:Double
    let occlusion:Int
    let geometry:Int
    let density:Int
    let clock:String
    let wait:Double
    let warmup:Double
    let mutate:Bool
}
let W=160,H=112
func image(_ seed:Int)->NSImage {
    var raw=[UInt8]()
    for y in 0..<H {for x in 0..<W {
        let a=255
        raw += [UInt8((x*3+y*7+seed*31)%256),UInt8((x*11+y*5+seed*17)%256),UInt8((x*13+y*19+seed*47)%256),UInt8(a)]
    }}
    let provider=CGDataProvider(data:Data(raw) as CFData)!
    let cg=CGImage(width:W,height:H,bitsPerComponent:8,bitsPerPixel:32,bytesPerRow:W*4,space:CGColorSpace(name:CGColorSpace.sRGB)!,bitmapInfo:CGBitmapInfo(rawValue:CGImageAlphaInfo.premultipliedLast.rawValue),provider:provider,decode:nil,shouldInterpolate:false,intent:.defaultIntent)!
    return NSImage(cgImage:cg,size:NSSize(width:W,height:H))
}
struct Scene:View {
    let c:Case
    let source:NSImage
    @Namespace var ns
    func material(_ i:Int)->Glass {
        let base:Glass = c.style==2 ? .identity : ((c.style+i)%2==0 ? .clear:.regular)
        if i==0{return base.tint(Color(.sRGB,red:0.75,green:0.125,blue:0.25,opacity:c.alpha))}
        return base.tint(Color(.sRGB,red:0.125,green:0.375,blue:0.875,opacity:c.alpha))
    }
    @ViewBuilder func item(_ i:Int)->some View {
        let w:CGFloat=i==0 ? 90:84
        let h:CGFloat=i==0 ? 54:62
        let shape=AnyShape(c.geometry==0 ? AnyShape(Capsule()):AnyShape(RoundedRectangle(cornerRadius:i==0 ? 8:17)))
        Color.clear.frame(width:w,height:h).glassEffect(material(i),in:shape)
            .glassEffectID(i,in:ns)
            .rotationEffect(.degrees(c.geometry==2 ? (i==0 ? 9:-7):0))
            .offset(x:i==0 ? 14:62,y:i==0 ? 14:40)
    }
    var occluder:some View {
        Rectangle().fill(Color(.sRGB,red:0.125,green:0.75,blue:0.25,opacity:0.625)).frame(width:36,height:57).offset(x:57,y:23)
    }
    @ViewBuilder var items:some View {
        let first=c.order==0 ? 0:1
        item(first)
        if c.occlusion==1 {occluder}
        item(1-first)
    }
    @ViewBuilder var lenses:some View {
        if c.grouping==3 {
            item(0)
        }else if c.grouping==0 {
            items
        }else if c.grouping==1 {
            GlassEffectContainer(spacing:8){ZStack(alignment:.topLeading){items}.frame(width:CGFloat(W),height:CGFloat(H),alignment:.topLeading)}
        }else{
            GlassEffectContainer(spacing:8){ZStack(alignment:.topLeading){
                item(c.order==0 ? 0:1)
                if c.occlusion==1 {occluder}
                GlassEffectContainer(spacing:4){item(c.order==0 ? 1:0)}
            }.frame(width:CGFloat(W),height:CGFloat(H),alignment:.topLeading)}
        }
    }
    var body:some View {
        ZStack(alignment:.topLeading){
            Image(nsImage:source).resizable().interpolation(.none).frame(width:CGFloat(W),height:CGFloat(H))
            lenses
            if c.occlusion==2{occluder}
        }.frame(width:CGFloat(W),height:CGFloat(H),alignment:.topLeading).clipped().environment(\.colorScheme,.dark)
    }
}
func graph(_ root:CALayer)->[[String:Any]]{
    var result=[[String:Any]]()
    func visit(_ l:CALayer,_ path:String){
        let filterCount=(l.filters ?? []).count
        let r=l.bounds
        result.append(["path":path,"class":NSStringFromClass(type(of:l)),"filterCount":filterCount,"name":l.name ?? "","bounds":[r.minX,r.minY,r.width,r.height],"position":[l.position.x,l.position.y],"opacity":l.opacity,"masksToBounds":l.masksToBounds])
        for (i,child) in (l.sublayers ?? []).enumerated(){visit(child,path+"/"+String(i))}
    }
    visit(root,"0");return result
}
@MainActor func run() throws {
    let args=CommandLine.arguments
    precondition(args.count==4)
    let mode=args[3]
    precondition(["baseline","trace","snapshot"].contains(mode))
    let cases=try JSONDecoder().decode([Case].self,from:Data(contentsOf:URL(fileURLWithPath:args[1])))
    let dir=URL(fileURLWithPath:args[2],isDirectory:true)
    let device=MTLCreateSystemDefaultDevice()!;precondition(device.name=="Apple M2")
    let queue=device.makeCommandQueue()!
    if mode != "baseline"{LPTraceInstall(device,queue)}
    let app=NSApplication.shared;app.setActivationPolicy(.prohibited)
    let bounds=CGRect(x:0,y:0,width:W,height:H)
    for c in cases {
        let out=dir.appendingPathComponent(c.name,isDirectory:true);try FileManager.default.createDirectory(at:out,withIntermediateDirectories:true)
        let win=NSWindow(contentRect:bounds,styleMask:[.borderless],backing:.buffered,defer:false)
        win.isReleasedWhenClosed=false;win.hasShadow=false;win.isOpaque=true;win.backgroundColor = .black;win.colorSpace = .sRGB;win.appearance=NSAppearance(named:.darkAqua)
        let host=NSHostingView(rootView:Scene(c:c,source:image(c.seed)));host.frame=bounds;host.wantsLayer=true;win.contentView=host;win.orderFront(nil)
        host.needsLayout=true;host.layoutSubtreeIfNeeded();host.displayIfNeeded();CATransaction.flush()
        RunLoop.current.run(until:Date().addingTimeInterval(c.warmup))
        let layer=host.layer!
        let windowState:[String:Any]=["key":win.isKeyWindow,"main":win.isMainWindow,"appActive":app.isActive,"visible":win.isVisible,"occlusion":win.occlusionState.rawValue,"backingScale":win.backingScaleFactor,"effectiveAppearance":win.effectiveAppearance.name.rawValue]
        try JSONSerialization.data(withJSONObject:windowState,options:[.sortedKeys]).write(to:out.appendingPathComponent("window.json"))
        try JSONSerialization.data(withJSONObject:graph(layer),options:[.sortedKeys]).write(to:out.appendingPathComponent("graph.json"))
        let w=W*c.density,h=H*c.density
        let td=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba16Float,width:w,height:h,mipmapped:false)
        td.storageMode = .shared;td.usage=[.renderTarget,.shaderRead]
        let target=device.makeTexture(descriptor:td)!
        target.label="LP26-owned-final"
        // A sentinel, not a target prediction. All cases must render nonzero,
        // input-sensitive bytes and overwrite the sentinel.
        let initial=[UInt16](repeating:0x3555,count:w*h*4)
        initial.withUnsafeBytes{target.replace(region:MTLRegionMake2D(0,0,w,h),mipmapLevel:0,withBytes:$0.baseAddress!,bytesPerRow:w*8)}
        if mode != "baseline"{LPTraceStart(target,mode=="snapshot")}
        let renderer=CARenderer(mtlTexture:target,options:[kCARendererColorSpace:CGColorSpace(name:CGColorSpace.extendedLinearSRGB)!,kCARendererMetalCommandQueue:queue])
        renderer.layer=layer;renderer.bounds=bounds
        let baseTime=CACurrentMediaTime()
        var times=[Double]()
        for frame in 0..<5 {
            if c.mutate && (frame==2 || frame==4){
                host.rootView=Scene(c:c,source:image(c.seed+(frame==2 ? 9:0)))
                host.needsLayout=true;host.layoutSubtreeIfNeeded();host.displayIfNeeded();CATransaction.flush()
            }
            let state:[String:Any]=["key":win.isKeyWindow,"main":win.isMainWindow,"appActive":app.isActive,"visible":win.isVisible,"occlusion":win.occlusionState.rawValue]
            try JSONSerialization.data(withJSONObject:state,options:[.sortedKeys]).write(to:out.appendingPathComponent("state-\(frame).json"))
            precondition(!win.isKeyWindow && !win.isMainWindow && !app.isActive && win.isVisible)
            if mode != "baseline"{LPTraceFrame(frame)}
            let t=c.clock=="fixed" ? baseTime : c.clock=="step" ? baseTime+Double(frame)/60 : CACurrentMediaTime()
            times.append(t-baseTime)
            renderer.beginFrame(atTime:t,timeStamp:nil);renderer.addUpdate(bounds);renderer.render();renderer.endFrame()
            let frameSync=queue.makeCommandBuffer()!;frameSync.commit();frameSync.waitUntilCompleted();precondition(frameSync.status == .completed)
            var frameRaw=Data(count:w*h*8)
            frameRaw.withUnsafeMutableBytes{target.getBytes($0.baseAddress!,bytesPerRow:w*8,from:MTLRegionMake2D(0,0,w,h),mipmapLevel:0)}
            try frameRaw.write(to:out.appendingPathComponent("frame-\(frame).bin"))
            RunLoop.current.run(until:Date().addingTimeInterval(c.wait))
        }
        try JSONSerialization.data(withJSONObject:times,options:[.sortedKeys]).write(to:out.appendingPathComponent("times.json"))
        let sync=queue.makeCommandBuffer()!;sync.commit();sync.waitUntilCompleted()
        precondition(sync.status == .completed)
        if mode != "baseline"{LPTraceFinish(out.path)}
        var raw=Data(count:w*h*8)
        raw.withUnsafeMutableBytes{target.getBytes($0.baseAddress!,bytesPerRow:w*8,from:MTLRegionMake2D(0,0,w,h),mipmapLevel:0)}
        precondition(raw != initial.withUnsafeBytes{Data($0)}, "sentinel unchanged")
        try raw.write(to:out.appendingPathComponent("final.bin"))
        print(c.name,mode,w,h,SHA256.hash(data:raw).map{String(format:"%02x",$0)}.joined());fflush(stdout)
        renderer.layer=nil;win.orderOut(nil);win.contentView=nil
    }
}
try MainActor.assumeIsolated{try run()}

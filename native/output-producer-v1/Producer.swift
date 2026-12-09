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
    let sourceSpace:Int
    let destination:Int
    let windowSpace:Int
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
    var space:Color.RGBColorSpace { [Color.RGBColorSpace.sRGB,.sRGBLinear,.displayP3][c.sourceSpace] }
    func sourceColor(_ i:Int)->Color {
        let a:[[Double]] = c.seed==1 ? [[0.25,0.5,0.75,1],[0.9,0.2,0.1,0.625],[0.17,0.39,0.93,0.125],[0.72,0.11,0.46,1]] : [[0.95,0.04,0.7,0.5],[0.05,0.85,0.2,1],[0.2,0.8,0.15,0.875],[0.42,0.17,0.63,0.25]]
        let v=a[i]
        return Color(space,red:v[0],green:v[1],blue:v[2],opacity:v[3])
    }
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
        if c.grouping==0 {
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
            HStack(spacing:0) {
                ForEach(0..<4,id:\.self) { j in
                    sourceColor(j).frame(width:CGFloat(W)/4,height:CGFloat(H))
                }
            }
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
        var entry:[String:Any] = ["path":path,"class":NSStringFromClass(type(of:l)),"filterCount":filterCount,"name":l.name ?? "","bounds":[r.minX,r.minY,r.width,r.height],"position":[l.position.x,l.position.y],"opacity":l.opacity,"masksToBounds":l.masksToBounds]
        if let bg=l.backgroundColor {entry["backgroundColor"]=["space":bg.colorSpace?.name.map{$0 as String} ?? "unnamed","components":bg.components ?? []]}
        if let contents=l.contents, CFGetTypeID(contents as CFTypeRef)==CGImage.typeID {
            let im=contents as! CGImage
            entry["image"]=["space":im.colorSpace?.name.map{$0 as String} ?? "unnamed","bits":im.bitsPerComponent,"bitmap":im.bitmapInfo.rawValue,"alpha":im.alphaInfo.rawValue]
        }
        result.append(entry)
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
    let boundary=try OutputBoundary(device,queue)
    if mode != "baseline"{LPTraceInstall(device,queue)}
    let app=NSApplication.shared;app.setActivationPolicy(.prohibited)
    let bounds=CGRect(x:0,y:0,width:W,height:H)
    for c in cases {
        let out=dir.appendingPathComponent(c.name,isDirectory:true);try FileManager.default.createDirectory(at:out,withIntermediateDirectories:true)
        let win=NSWindow(contentRect:bounds,styleMask:[.borderless],backing:.buffered,defer:false)
        win.isReleasedWhenClosed=false;win.hasShadow=false;win.isOpaque=true;win.backgroundColor = .black;win.colorSpace = [NSColorSpace.sRGB,.displayP3][c.windowSpace];win.appearance=NSAppearance(named:.darkAqua)
        let host=NSHostingView(rootView:Scene(c:c,source:image(c.seed)));host.frame=bounds;host.wantsLayer=true;win.contentView=host;win.orderFront(nil)
        host.needsLayout=true;host.layoutSubtreeIfNeeded();host.displayIfNeeded();CATransaction.flush()
        RunLoop.current.run(until:Date().addingTimeInterval(0.22))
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
        let initial=[UInt16](repeating:0,count:w*h*4)
        initial.withUnsafeBytes{target.replace(region:MTLRegionMake2D(0,0,w,h),mipmapLevel:0,withBytes:$0.baseAddress!,bytesPerRow:w*8)}
        if mode != "baseline"{LPTraceStart(target,mode=="snapshot")}
        var options:[AnyHashable:Any] = [kCARendererMetalCommandQueue:queue]
        if c.destination==1 {options[kCARendererColorSpace]=CGColorSpace(name:CGColorSpace.extendedLinearSRGB)!}
        if c.destination==2 {options[kCARendererColorSpace]=CGColorSpace(name:CGColorSpace.extendedLinearDisplayP3)!}
        let renderer=CARenderer(mtlTexture:target,options:options)
        renderer.layer=layer;renderer.bounds=bounds
        for frame in 0..<3 {
            let state:[String:Any]=["key":win.isKeyWindow,"main":win.isMainWindow,"appActive":app.isActive,"visible":win.isVisible,"occlusion":win.occlusionState.rawValue]
            try JSONSerialization.data(withJSONObject:state,options:[.sortedKeys]).write(to:out.appendingPathComponent("state-\(frame).json"))
            precondition(!win.isKeyWindow && !win.isMainWindow && !app.isActive && win.isVisible)
            if mode != "baseline"{LPTraceFrame(frame)}
            renderer.beginFrame(atTime:CACurrentMediaTime(),timeStamp:nil);renderer.addUpdate(bounds);renderer.render();renderer.endFrame()
            let frameSync=queue.makeCommandBuffer()!;frameSync.commit();frameSync.waitUntilCompleted();precondition(frameSync.status == .completed)
            var frameRaw=Data(count:w*h*8)
            frameRaw.withUnsafeMutableBytes{target.getBytes($0.baseAddress!,bytesPerRow:w*8,from:MTLRegionMake2D(0,0,w,h),mipmapLevel:0)}
            try frameRaw.write(to:out.appendingPathComponent("frame-\(frame).bin"))
            RunLoop.current.run(until:Date().addingTimeInterval(0.04))
        }
        let sync=queue.makeCommandBuffer()!;sync.commit();sync.waitUntilCompleted()
        precondition(sync.status == .completed)
        if mode != "baseline"{LPTraceFinish(out.path)}
        var raw=Data(count:w*h*8)
        raw.withUnsafeMutableBytes{target.getBytes($0.baseAddress!,bytesPerRow:w*8,from:MTLRegionMake2D(0,0,w,h),mipmapLevel:0)}
        precondition(raw != initial.withUnsafeBytes{Data($0)}, "sentinel unchanged")
        try raw.write(to:out.appendingPathComponent("final.bin"))
        // No explicit fixed-format recapture in this producer-only control.
        let view=Scene(c:c,source:image(c.seed))
        let env=EnvironmentValues()
        let colors=(0..<4).map {j -> [UInt32] in
            let r=view.sourceColor(j).resolveHDR(in:env)
            return [r.linearRed,r.linearGreen,r.linearBlue,r.opacity].map(\.bitPattern)
        }
        try JSONSerialization.data(withJSONObject:colors,options:[.sortedKeys]).write(to:out.appendingPathComponent("public-resolved.json"))
        print(c.name,mode,w,h,SHA256.hash(data:raw).map{String(format:"%02x",$0)}.joined());fflush(stdout)
        renderer.layer=nil;win.orderOut(nil);win.contentView=nil
    }
}
try MainActor.assumeIsolated{try run()}

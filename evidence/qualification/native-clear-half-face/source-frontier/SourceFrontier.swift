import AppKit
import SwiftUI
import QuartzCore
import Metal
import Foundation
struct Grid:View {
 let values:[[Double]]
 var body:some View {
  VStack(spacing:0) {
   ForEach(0..<values.count,id:\.self){i in
    Color(.sRGB,red:values[i][0],green:values[i][1],blue:values[i][2],opacity:1).frame(width:32,height:4)
   }
  }
 }
}
@MainActor func run() throws {
 let values=try String(contentsOfFile:CommandLine.arguments[1],encoding:.utf8).split(separator:"\n").map{$0.split(whereSeparator:\.isWhitespace).map{Double($0)!}}
 let app=NSApplication.shared;app.setActivationPolicy(.prohibited)
 guard let device=MTLCreateSystemDefaultDevice(),device.name=="Apple M2",let queue=device.makeCommandQueue() else {fatalError("Exact target required")}
 let height=values.count*4
 let bounds=CGRect(x:0,y:0,width:32,height:height)
 let window=NSWindow(contentRect:bounds,styleMask:[.borderless],backing:.buffered,defer:false)
 window.isReleasedWhenClosed=false;window.isOpaque=true;window.colorSpace = .sRGB
 let host=NSHostingView(rootView:Grid(values:values));host.frame=bounds;host.wantsLayer=true
 window.contentView=host;window.orderFront(nil)
 defer {window.orderOut(nil)}
 host.layoutSubtreeIfNeeded();host.displayIfNeeded();CATransaction.flush()
 RunLoop.current.run(until:Date().addingTimeInterval(0.7))
 let desc=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.bgra8Unorm,width:32,height:height,mipmapped:false)
 desc.storageMode = .shared;desc.usage=[.renderTarget,.shaderRead]
 let texture=device.makeTexture(descriptor:desc)!
 let renderer=CARenderer(mtlTexture:texture,options:[kCARendererColorSpace:CGColorSpace(name:CGColorSpace.sRGB)!,kCARendererMetalCommandQueue:queue])
 renderer.layer=host.layer!;renderer.bounds=bounds
 for _ in 0..<3 {
  renderer.beginFrame(atTime:CACurrentMediaTime(),timeStamp:nil);renderer.addUpdate(bounds);renderer.render();renderer.endFrame()
  let sync=queue.makeCommandBuffer()!;sync.commit();sync.waitUntilCompleted()
  guard sync.status == .completed else {fatalError("GPU sync failed")}
  RunLoop.current.run(until:Date().addingTimeInterval(0.04))
 }
 var raw=[UInt8](repeating:0,count:32*height*4)
 raw.withUnsafeMutableBytes{texture.getBytes($0.baseAddress!,bytesPerRow:32*4,from:MTLRegionMake2D(0,0,32,height),mipmapLevel:0)}
 for (i,v) in values.enumerated(){
  let y=height-1-(i*4+2),o=(y*32+16)*4
  print(v[0],v[1],v[2],raw[o+2],raw[o+1],raw[o],raw[o+3])
 }
}
try MainActor.assumeIsolated{try run()}

// Same-live-optical-attachment successor to a public owned drawable.
#import <AppKit/AppKit.h>
#import <Foundation/Foundation.h>
#import <QuartzCore/QuartzCore.h>
#import <Metal/Metal.h>
static void spin(double seconds){[[NSRunLoop currentRunLoop] runUntilDate:[NSDate dateWithTimeIntervalSinceNow:seconds]];}
void LP34Present(id<MTLDevice> d,id<MTLCommandQueue> q,id<MTLTexture> source,NSUInteger formatIndex,NSString* dir) {
 @autoreleasepool {
  NSCAssert(source.pixelFormat==MTLPixelFormatRGBA16Float&&formatIndex<5,@"source descriptor");
  NSApplication* app=NSApplication.sharedApplication;[app setActivationPolicy:NSApplicationActivationPolicyProhibited];
  const MTLPixelFormat formats[]={MTLPixelFormatRGBA16Float,MTLPixelFormatBGRA8Unorm,MTLPixelFormatBGRA8Unorm_sRGB,MTLPixelFormatBGRA10_XR,MTLPixelFormatBGRA10_XR_sRGB};
  NSString* shader=@"#include <metal_stdlib>\nusing namespace metal;\nvertex float4 v(uint i [[vertex_id]]) {const float2 p[3]={float2(-1,-1),float2(3,-1),float2(-1,3)};return float4(p[i],0,1);}\nfragment float4 f(float4 p [[position]],texture2d<float,access::read> src [[texture(0)]]) {return src.read(uint2(p.xy));}";
  NSError*error=nil;id<MTLLibrary>lib=[d newLibraryWithSource:shader options:nil error:&error];NSCAssert(lib,@"%@",error);
  MTLRenderPipelineDescriptor*pd=[MTLRenderPipelineDescriptor new];pd.vertexFunction=[lib newFunctionWithName:@"v"];pd.fragmentFunction=[lib newFunctionWithName:@"f"];pd.colorAttachments[0].pixelFormat=formats[formatIndex];
  id<MTLRenderPipelineState>p=[d newRenderPipelineStateWithDescriptor:pd error:&error];NSCAssert(p,@"%@",error);
  CAMetalLayer*l=[CAMetalLayer layer];l.device=d;l.pixelFormat=formats[formatIndex];l.framebufferOnly=NO;l.maximumDrawableCount=3;l.displaySyncEnabled=YES;l.presentsWithTransaction=NO;l.opaque=NO;
  l.wantsExtendedDynamicRangeContent=(formatIndex==0||formatIndex>=3);l.preferredDynamicRange=l.wantsExtendedDynamicRangeContent?CADynamicRangeHigh:CADynamicRangeStandard;l.toneMapMode=CAToneMapModeNever;l.contentsHeadroom=l.wantsExtendedDynamicRangeContent?4:0;
  CGColorSpaceRef cs=CGColorSpaceCreateWithName(formatIndex==2||formatIndex==4?kCGColorSpaceExtendedSRGB:kCGColorSpaceExtendedLinearSRGB);l.colorspace=cs;CGColorSpaceRelease(cs);
  NSScreen*s=NSScreen.mainScreen;NSCAssert(s,@"display unavailable");
  NSRect vf=s.visibleFrame;NSWindow*w=[[NSWindow alloc]initWithContentRect:NSMakeRect(NSMidX(vf)-128,NSMidY(vf)-48,256,96) styleMask:NSWindowStyleMaskBorderless backing:NSBackingStoreBuffered defer:NO];w.releasedWhenClosed=NO;w.hasShadow=NO;w.opaque=NO;w.backgroundColor=NSColor.clearColor;
  NSView*view=[[NSView alloc]initWithFrame:NSMakeRect(0,0,256,96)];view.wantsLayer=YES;view.layer=l;w.contentView=view;[w orderFront:nil];[CATransaction flush];spin(.12);
  NSUInteger W=source.width,H=source.height,stride=(formatIndex==1||formatIndex==2)?4:8;l.drawableSize=CGSizeMake(W,H);
  NSCAssert(w.isVisible&&NSContainsRect(w.screen.visibleFrame,w.frame)&&!w.isKeyWindow&&!w.isMainWindow&&!NSApp.isActive,@"owned inactive visible-frame placement");
  double acquiredStart=CACurrentMediaTime();id<CAMetalDrawable>drawable=[l nextDrawable];double acquired=CACurrentMediaTime();NSCAssert(drawable,@"drawable unavailable");id<MTLTexture>t=drawable.texture;
  NSCAssert(t.width==W&&t.height==H&&t.pixelFormat==formats[formatIndex]&&t!=source,@"drawable descriptor");
  id<MTLBuffer>read=[d newBufferWithLength:W*H*stride options:MTLResourceStorageModeShared];id<MTLCommandBuffer>cb=[q commandBuffer];
  MTLRenderPassDescriptor*rp=[MTLRenderPassDescriptor renderPassDescriptor];rp.colorAttachments[0].texture=t;rp.colorAttachments[0].loadAction=MTLLoadActionDontCare;rp.colorAttachments[0].storeAction=MTLStoreActionStore;
  id<MTLRenderCommandEncoder>e=[cb renderCommandEncoderWithDescriptor:rp];[e setRenderPipelineState:p];[e setFragmentTexture:source atIndex:0];[e drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:3];[e endEncoding];
  id<MTLBlitCommandEncoder>b=[cb blitCommandEncoder];[b copyFromTexture:t sourceSlice:0 sourceLevel:0 sourceOrigin:MTLOriginMake(0,0,0) sourceSize:MTLSizeMake(W,H,1) toBuffer:read destinationOffset:0 destinationBytesPerRow:W*stride destinationBytesPerImage:W*H*stride];[b endEncoding];
  NSObject*lock=[NSObject new];NSMutableArray*callbacks=[NSMutableArray array];NSUInteger did=drawable.drawableID;BOOL same=rp.colorAttachments[0].texture==t&&drawable.texture==t;
  [drawable addPresentedHandler:^(id<MTLDrawable>v){@synchronized(lock){[callbacks addObject:@{@"id":@(v.drawableID),@"time":@(v.presentedTime),@"callbackTime":@(CACurrentMediaTime())}];}}];
  double submit=CACurrentMediaTime();[cb presentDrawable:drawable];[cb commit];[cb waitUntilCompleted];double complete=CACurrentMediaTime();NSCAssert(cb.status==MTLCommandBufferStatusCompleted,@"%@",cb.error);
  NSData*raw=[NSData dataWithBytes:read.contents length:W*H*stride];NSCAssert([raw writeToFile:[dir stringByAppendingPathComponent:@"drawable.bin"] atomically:YES],@"write");
  spin(.35);NSArray*cbs;@synchronized(lock){cbs=[callbacks copy];}
  NSDictionary*row=@{@"formatIndex":@(formatIndex),@"sourceFormat":@(source.pixelFormat),@"format":@(t.pixelFormat),@"width":@(W),@"height":@(H),@"textureSame":@(same),@"drawableID":@(did),@"acquireStart":@(acquiredStart),@"acquired":@(acquired),@"submit":@(submit),@"complete":@(complete),@"gpuStart":@(cb.GPUStartTime),@"gpuEnd":@(cb.GPUEndTime),@"callbacks":cbs,@"currentHeadroom":@(w.screen.maximumExtendedDynamicRangeColorComponentValue),@"potentialHeadroom":@(w.screen.maximumPotentialExtendedDynamicRangeColorComponentValue),@"opaque":@(l.opaque)};
  NSData*j=[NSJSONSerialization dataWithJSONObject:row options:NSJSONWritingSortedKeys error:nil];NSCAssert([j writeToFile:[dir stringByAppendingPathComponent:@"drawable.json"] atomically:YES],@"json");
  [w orderOut:nil];w.contentView=nil;spin(.025);
 }
}

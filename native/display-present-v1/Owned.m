// Owned public drawable boundary; no system surface capture or private instrumentation.
#import <AppKit/AppKit.h>
#import <Metal/Metal.h>
#import <QuartzCore/QuartzCore.h>
#import <Foundation/Foundation.h>
#import <sys/sysctl.h>
static const NSUInteger W=64,H=8;
static void spin(double s){[[NSRunLoop currentRunLoop] runUntilDate:[NSDate dateWithTimeIntervalSinceNow:s]];}
static void emit(NSDictionary *r){NSData*d=[NSJSONSerialization dataWithJSONObject:r options:NSJSONWritingSortedKeys error:nil];NSCAssert(d,@"json");puts([[NSString alloc]initWithData:d encoding:NSUTF8StringEncoding].UTF8String);fflush(stdout);}
static NSDictionary* state(NSWindow*w,CAMetalLayer*l){
 NSScreen*s=w.screen;NSCAssert(s,@"screen unavailable");
 return @{@"visible":@(w.isVisible),@"key":@(w.isKeyWindow),@"main":@(w.isMainWindow),@"active":@(NSApp.isActive),@"insideVisibleFrame":@(NSContainsRect(s.visibleFrame,w.frame)),@"occlusion":@(w.occlusionState),@"current":@(s.maximumExtendedDynamicRangeColorComponentValue),@"potential":@(s.maximumPotentialExtendedDynamicRangeColorComponentValue),@"reference":@(s.maximumReferenceExtendedDynamicRangeColorComponentValue),@"edr":@(l.wantsExtendedDynamicRangeContent),@"range":l.preferredDynamicRange,@"tone":l.toneMapMode,@"displaySync":@(l.displaySyncEnabled),@"maxDrawables":@(l.maximumDrawableCount)};
}
static void writeBytes(NSData*d,NSString*p){NSCAssert([d writeToFile:p atomically:YES],@"write failed");}
int main(int argc,char**argv){@autoreleasepool{
 NSCAssert(argc==4,@"input output seed");NSString*input=@(argv[1]),*out=@(argv[2]);int seed=atoi(argv[3]);
 char build[32]={0};size_t n=sizeof(build);sysctlbyname("kern.osversion",build,&n,NULL,0);NSCAssert(strcmp(build,"25F80")==0,@"build");
 NSApplication*app=NSApplication.sharedApplication;[app setActivationPolicy:NSApplicationActivationPolicyProhibited];
 id<MTLDevice>d=MTLCreateSystemDefaultDevice();NSCAssert([d.name isEqualToString:@"Apple M2"],@"device");
 id<MTLCommandQueue>q=[d newCommandQueue];NSError*error=nil;
 NSString*shader=@"#include <metal_stdlib>\nusing namespace metal;\nvertex float4 v(uint i [[vertex_id]]) {const float2 p[3]={float2(-1,-1),float2(3,-1),float2(-1,3)};return float4(p[i],0,1);}\nfragment float4 f(float4 p [[position]],texture2d<float,access::read> src [[texture(0)]]) {return src.read(uint2(p.xy));}";
 id<MTLLibrary>lib=[d newLibraryWithSource:shader options:nil error:&error];NSCAssert(lib,@"%@",error);
 NSArray*names=@[@"rgba16Float",@"bgra8Unorm",@"bgra8Unorm_sRGB",@"bgra10XR",@"bgra10XR_sRGB"];
 MTLPixelFormat formats[]={MTLPixelFormatRGBA16Float,MTLPixelFormatBGRA8Unorm,MTLPixelFormatBGRA8Unorm_sRGB,MTLPixelFormatBGRA10_XR,MTLPixelFormatBGRA10_XR_sRGB};
 id<MTLTexture>sources[2];
 for(int phase=0;phase<2;phase++){
   NSData*b=[NSData dataWithContentsOfFile:[input stringByAppendingPathComponent:[NSString stringWithFormat:@"source-%d-%d.bin",seed,phase]]];NSCAssert(b.length==W*H*16,@"input");
   MTLTextureDescriptor*td=[MTLTextureDescriptor texture2DDescriptorWithPixelFormat:MTLPixelFormatRGBA32Float width:W height:H mipmapped:NO];td.storageMode=MTLStorageModeShared;td.usage=MTLTextureUsageShaderRead;
   sources[phase]=[d newTextureWithDescriptor:td];NSCAssert(sources[phase],@"source");
   [sources[phase] replaceRegion:MTLRegionMake2D(0,0,W,H) mipmapLevel:0 withBytes:b.bytes bytesPerRow:W*16];
   NSMutableData*check=[NSMutableData dataWithLength:b.length];[sources[phase] getBytes:check.mutableBytes bytesPerRow:W*16 fromRegion:MTLRegionMake2D(0,0,W,H) mipmapLevel:0];NSCAssert([check isEqualToData:b],@"source transport");
 }
 for(int fi=0;fi<5;fi++)for(int cadence=0;cadence<2;cadence++){@autoreleasepool{
   NSString*name=names[fi];CAMetalLayer*l=[CAMetalLayer layer];l.device=d;
   @try{l.pixelFormat=formats[fi];}@catch(NSException*e){emit(@{@"kind":@"unsupportedFormat",@"seed":@(seed),@"format":name,@"cadence":@(cadence),@"reason":e.name});break;}
   if(l.pixelFormat!=formats[fi]){emit(@{@"kind":@"unsupportedFormat",@"seed":@(seed),@"format":name,@"cadence":@(cadence),@"actualFormat":@(l.pixelFormat)});break;}
   l.framebufferOnly=NO;l.drawableSize=CGSizeMake(W,H);l.opaque=YES;l.maximumDrawableCount=3;l.displaySyncEnabled=YES;l.presentsWithTransaction=NO;l.allowsNextDrawableTimeout=YES;
   l.wantsExtendedDynamicRangeContent=(fi==0||fi>=3);l.preferredDynamicRange=l.wantsExtendedDynamicRangeContent?CADynamicRangeHigh:CADynamicRangeStandard;l.toneMapMode=CAToneMapModeNever;l.contentsHeadroom=l.wantsExtendedDynamicRangeContent?4:0;
   CGColorSpaceRef cs=CGColorSpaceCreateWithName(fi==2||fi==4?kCGColorSpaceExtendedSRGB:kCGColorSpaceExtendedLinearSRGB);l.colorspace=cs;CGColorSpaceRelease(cs);
   NSRect vf=NSScreen.mainScreen.visibleFrame;NSRect pos=NSMakeRect(NSMidX(vf)-128,NSMidY(vf)-48,256,96);
   NSWindow*w=[[NSWindow alloc]initWithContentRect:pos styleMask:NSWindowStyleMaskBorderless backing:NSBackingStoreBuffered defer:NO];w.releasedWhenClosed=NO;w.hasShadow=NO;w.opaque=YES;w.backgroundColor=NSColor.blackColor;
   NSView*view=[[NSView alloc]initWithFrame:NSMakeRect(0,0,256,96)];view.wantsLayer=YES;view.layer=l;w.contentView=view;[w orderFront:nil];[CATransaction flush];spin(.12);l.drawableSize=CGSizeMake(W,H);
   NSDictionary*s=state(w,l);NSCAssert([s[@"insideVisibleFrame"] boolValue]&&[s[@"visible"] boolValue]&&![s[@"key"] boolValue]&&![s[@"main"] boolValue]&&![s[@"active"] boolValue],@"owned inactive placement");
   MTLRenderPipelineDescriptor*pd=[MTLRenderPipelineDescriptor new];pd.vertexFunction=[lib newFunctionWithName:@"v"];pd.fragmentFunction=[lib newFunctionWithName:@"f"];pd.colorAttachments[0].pixelFormat=formats[fi];
   id<MTLRenderPipelineState>p=[d newRenderPipelineStateWithDescriptor:pd error:&error];NSCAssert(p,@"%@",error);
   NSUInteger stride=(fi==1||fi==2)?4:8;NSMutableArray*rows=[NSMutableArray array];NSMutableDictionary*callbacks=[NSMutableDictionary dictionary];NSObject*lock=[NSObject new];__block NSUInteger serial=0;
   for(int frame=0;frame<6;frame++){@autoreleasepool{
     int phase=frame/3;double acquireStart=CACurrentMediaTime();id<CAMetalDrawable>drawable=[l nextDrawable];double acquired=CACurrentMediaTime();
     if(!drawable){emit(@{@"kind":@"unavailableDrawable",@"seed":@(seed),@"format":name,@"cadence":@(cadence),@"frame":@(frame),@"state":state(w,l)});break;}
     id<MTLTexture>t=drawable.texture;NSCAssert(t.width==W&&t.height==H&&t.pixelFormat==formats[fi],@"drawable actual descriptor");
     NSUInteger did=drawable.drawableID;NSNumber*token=@(frame);
     id<MTLBuffer>read=[d newBufferWithLength:W*H*stride options:MTLResourceStorageModeShared];id<MTLCommandBuffer>cb=[q commandBuffer];
     MTLRenderPassDescriptor*rp=[MTLRenderPassDescriptor renderPassDescriptor];rp.colorAttachments[0].texture=t;rp.colorAttachments[0].loadAction=MTLLoadActionDontCare;rp.colorAttachments[0].storeAction=MTLStoreActionStore;
     id<MTLRenderCommandEncoder>e=[cb renderCommandEncoderWithDescriptor:rp];[e setRenderPipelineState:p];[e setFragmentTexture:sources[phase] atIndex:0];[e drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:3];[e endEncoding];
     id<MTLBlitCommandEncoder>b=[cb blitCommandEncoder];[b copyFromTexture:t sourceSlice:0 sourceLevel:0 sourceOrigin:MTLOriginMake(0,0,0) sourceSize:MTLSizeMake(W,H,1) toBuffer:read destinationOffset:0 destinationBytesPerRow:W*stride destinationBytesPerImage:W*H*stride];[b endEncoding];
     BOOL same=rp.colorAttachments[0].texture==t&&drawable.texture==t;
     [drawable addPresentedHandler:^(id<MTLDrawable>v){@synchronized(lock){NSMutableArray*a=callbacks[token];if(!a){a=[NSMutableArray array];callbacks[token]=a;}[a addObject:@{@"id":@(v.drawableID),@"time":@(v.presentedTime),@"callbackTime":@(CACurrentMediaTime()),@"serial":@(serial++)}];}}];
     double submit=CACurrentMediaTime(),requested=cadence?submit+.045:0;
     if(cadence)[cb presentDrawable:drawable atTime:requested];else [cb presentDrawable:drawable];
     [cb commit];[cb waitUntilCompleted];double complete=CACurrentMediaTime();NSCAssert(cb.status==MTLCommandBufferStatusCompleted,@"%@",cb.error);
     NSString*file=[NSString stringWithFormat:@"%@-%d-%d.bin",name,cadence,frame];
     writeBytes([NSData dataWithBytes:read.contents length:W*H*stride],[out stringByAppendingPathComponent:file]);
     [rows addObject:[@{@"kind":@"frame",@"seed":@(seed),@"format":name,@"metalFormat":@(t.pixelFormat),@"cadence":@(cadence),@"frame":@(frame),@"phase":@(phase),@"width":@(W),@"height":@(H),@"sourceTransportExact":@YES,@"textureSame":@(same),@"drawableID":@(did),@"acquireStart":@(acquireStart),@"acquired":@(acquired),@"submit":@(submit),@"requested":@(requested),@"complete":@(complete),@"gpuStart":@(cb.GPUStartTime),@"gpuEnd":@(cb.GPUEndTime),@"state":state(w,l),@"file":file} mutableCopy]];
     spin(cadence?.07:.003);
   }}
   spin(.65);@synchronized(lock){for(NSMutableDictionary*r in rows){r[@"callbacks"]=callbacks[r[@"frame"]]?:@[];emit(r);}}
   [w orderOut:nil];w.contentView=nil;spin(.03);
 }}
 return 0;
}}

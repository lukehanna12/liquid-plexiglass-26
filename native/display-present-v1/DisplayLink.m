// Public CAMetalDisplayLink owned drawable experiment, not system compositor capture.
#import <AppKit/AppKit.h>
#import <Foundation/Foundation.h>
#import <QuartzCore/QuartzCore.h>
#import <QuartzCore/CAMetalDisplayLink.h>
#import <Metal/Metal.h>
#import <sys/sysctl.h>
static const NSUInteger W=64,H=8;
static void spin(double s){[[NSRunLoop currentRunLoop] runUntilDate:[NSDate dateWithTimeIntervalSinceNow:s]];}
static void emit(NSDictionary*r){NSData*d=[NSJSONSerialization dataWithJSONObject:r options:NSJSONWritingSortedKeys error:nil];NSCAssert(d,@"json");puts([[NSString alloc]initWithData:d encoding:NSUTF8StringEncoding].UTF8String);fflush(stdout);}
@interface Delegate:NSObject<CAMetalDisplayLinkDelegate>
@property(nonatomic,strong) id<MTLDevice> device;
@property(nonatomic,strong) id<MTLCommandQueue> queue;
@property(nonatomic,strong) id<MTLRenderPipelineState> pipeline;
@property(nonatomic,strong) NSArray<id<MTLTexture>>*sources;
@property(nonatomic,strong) CAMetalLayer*layer;
@property(nonatomic,strong) NSWindow*window;
@property(nonatomic,strong) NSString*out;
@property(nonatomic,strong) NSString*format;
@property(nonatomic,strong) NSMutableArray<NSMutableDictionary*>*rows;
@property(nonatomic,strong) NSMutableDictionary*callbacks;
@property(nonatomic,strong) NSObject*lock;
@property(nonatomic) NSUInteger serial,seed,rate,skip,stride;
@end
@implementation Delegate
-(void)metalDisplayLink:(CAMetalDisplayLink*)link needsUpdate:(CAMetalDisplayLinkUpdate*)u {
 @autoreleasepool {
 NSUInteger frame=self.rows.count;if(frame>=9){link.paused=YES;return;}
 double now=CACurrentMediaTime();id<CAMetalDrawable>drawable=u.drawable;id<MTLTexture>t=drawable.texture;
 NSCAssert(t.width==W&&t.height==H&&t.pixelFormat==self.layer.pixelFormat,@"actual drawable descriptor");
 NSUInteger phase=(frame/3)%2,did=drawable.drawableID;NSNumber*token=@(frame);
 NSScreen*s=self.window.screen;NSCAssert(s&&NSContainsRect(s.visibleFrame,self.window.frame)&&self.window.isVisible&&!self.window.isKeyWindow&&!self.window.isMainWindow&&!NSApp.isActive,@"inactive centered window");
 CAFrameRateRange range=link.preferredFrameRateRange;
 NSMutableDictionary*r=[@{@"kind":@"linkUpdate",@"seed":@(self.seed),@"format":self.format,@"metalFormat":@(t.pixelFormat),@"rate":@(self.rate),@"skipMode":@(self.skip),@"frame":@(frame),@"phase":@(phase),@"width":@(W),@"height":@(H),@"drawableID":@(did),@"arrival":@(now),@"target":@(u.targetTimestamp),@"targetPresentation":@(u.targetPresentationTimestamp),@"currentHeadroom":@(s.maximumExtendedDynamicRangeColorComponentValue),@"potentialHeadroom":@(s.maximumPotentialExtendedDynamicRangeColorComponentValue),@"rateRange":@[@(range.minimum),@(range.maximum),@(range.preferred)],@"latency":@(link.preferredFrameLatency)} mutableCopy];
 if(self.skip&&frame%3==2){
   r[@"submitted"]=@NO;[self.rows addObject:r];if(self.rows.count==9)link.paused=YES;return;
 }
 id<MTLBuffer>read=[self.device newBufferWithLength:W*H*self.stride options:MTLResourceStorageModeShared];id<MTLCommandBuffer>cb=[self.queue commandBuffer];
 MTLRenderPassDescriptor*rp=[MTLRenderPassDescriptor renderPassDescriptor];rp.colorAttachments[0].texture=t;rp.colorAttachments[0].loadAction=MTLLoadActionDontCare;rp.colorAttachments[0].storeAction=MTLStoreActionStore;
 id<MTLRenderCommandEncoder>e=[cb renderCommandEncoderWithDescriptor:rp];[e setRenderPipelineState:self.pipeline];[e setFragmentTexture:self.sources[phase] atIndex:0];[e drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:3];[e endEncoding];
 id<MTLBlitCommandEncoder>b=[cb blitCommandEncoder];[b copyFromTexture:t sourceSlice:0 sourceLevel:0 sourceOrigin:MTLOriginMake(0,0,0) sourceSize:MTLSizeMake(W,H,1) toBuffer:read destinationOffset:0 destinationBytesPerRow:W*self.stride destinationBytesPerImage:W*H*self.stride];[b endEncoding];
 BOOL same=rp.colorAttachments[0].texture==t&&u.drawable==drawable&&drawable.texture==t;
 // Capture only the public callback fields of this exact owned drawable.
 [drawable addPresentedHandler:^(id<MTLDrawable>v){@synchronized(self.lock){NSMutableArray*a=self.callbacks[token];if(!a){a=[NSMutableArray array];self.callbacks[token]=a;}[a addObject:@{@"id":@(v.drawableID),@"time":@(v.presentedTime),@"callbackTime":@(CACurrentMediaTime()),@"serial":@(self.serial++)}];}}];
 // Display-link drawables use the link-selected presentation schedule; explicit presentAtTime is invalid here.
 double submit=CACurrentMediaTime();[cb presentDrawable:drawable];[cb commit];[cb waitUntilCompleted];double complete=CACurrentMediaTime();NSCAssert(cb.status==MTLCommandBufferStatusCompleted,@"%@",cb.error);
 NSString*file=[NSString stringWithFormat:@"%@-%lu-%lu-%lu.bin",self.format,(unsigned long)self.rate,(unsigned long)self.skip,(unsigned long)frame];
 NSData*bytes=[NSData dataWithBytes:read.contents length:W*H*self.stride];NSCAssert([bytes writeToFile:[self.out stringByAppendingPathComponent:file] atomically:YES],@"write");
 [r addEntriesFromDictionary:@{@"submitted":@YES,@"textureSame":@(same),@"submit":@(submit),@"complete":@(complete),@"gpuStart":@(cb.GPUStartTime),@"gpuEnd":@(cb.GPUEndTime),@"file":file}];[self.rows addObject:r];
 if(self.rows.count==9)link.paused=YES;
 }}
@end
int main(int argc,char**argv){@autoreleasepool{
 NSCAssert(argc==4,@"input output seed");NSString*input=@(argv[1]),*out=@(argv[2]);int seed=atoi(argv[3]);
 char build[32]={0};size_t n=sizeof(build);sysctlbyname("kern.osversion",build,&n,NULL,0);NSCAssert(strcmp(build,"25F80")==0,@"build");
 NSApplication*app=NSApplication.sharedApplication;[app setActivationPolicy:NSApplicationActivationPolicyProhibited];
 id<MTLDevice>d=MTLCreateSystemDefaultDevice();NSCAssert([d.name isEqualToString:@"Apple M2"],@"device");id<MTLCommandQueue>q=[d newCommandQueue];NSError*error=nil;
 NSString*shader=@"#include <metal_stdlib>\nusing namespace metal;\nvertex float4 v(uint i [[vertex_id]]) {const float2 p[3]={float2(-1,-1),float2(3,-1),float2(-1,3)};return float4(p[i],0,1);}\nfragment float4 f(float4 p [[position]],texture2d<float,access::read> src [[texture(0)]]) {return src.read(uint2(p.xy));}";
 id<MTLLibrary>lib=[d newLibraryWithSource:shader options:nil error:&error];NSCAssert(lib,@"%@",error);
 NSMutableArray*sources=[NSMutableArray array];
 for(int phase=0;phase<2;phase++){
   NSData*b=[NSData dataWithContentsOfFile:[input stringByAppendingPathComponent:[NSString stringWithFormat:@"source-%d-%d.bin",seed,phase]]];NSCAssert(b.length==W*H*16,@"input");
   MTLTextureDescriptor*td=[MTLTextureDescriptor texture2DDescriptorWithPixelFormat:MTLPixelFormatRGBA32Float width:W height:H mipmapped:NO];td.storageMode=MTLStorageModeShared;td.usage=MTLTextureUsageShaderRead;
   id<MTLTexture>t=[d newTextureWithDescriptor:td];[t replaceRegion:MTLRegionMake2D(0,0,W,H) mipmapLevel:0 withBytes:b.bytes bytesPerRow:W*16];NSMutableData*copy=[NSMutableData dataWithLength:b.length];[t getBytes:copy.mutableBytes bytesPerRow:W*16 fromRegion:MTLRegionMake2D(0,0,W,H) mipmapLevel:0];NSCAssert([copy isEqualToData:b],@"source");[sources addObject:t];
 }
 for(int fi=0;fi<2;fi++)for(int rate=30;rate<=60;rate+=30)for(int skip=0;skip<2;skip++){@autoreleasepool{
   CAMetalLayer*l=[CAMetalLayer layer];l.device=d;l.pixelFormat=fi?MTLPixelFormatBGRA8Unorm_sRGB:MTLPixelFormatRGBA16Float;l.framebufferOnly=NO;l.drawableSize=CGSizeMake(W,H);l.maximumDrawableCount=3;l.displaySyncEnabled=YES;l.presentsWithTransaction=NO;l.opaque=YES;
   l.wantsExtendedDynamicRangeContent=!fi;l.preferredDynamicRange=fi?CADynamicRangeStandard:CADynamicRangeHigh;l.toneMapMode=CAToneMapModeNever;l.contentsHeadroom=fi?0:4;
   CGColorSpaceRef cs=CGColorSpaceCreateWithName(fi?kCGColorSpaceExtendedSRGB:kCGColorSpaceExtendedLinearSRGB);l.colorspace=cs;CGColorSpaceRelease(cs);
   NSRect vf=NSScreen.mainScreen.visibleFrame;NSWindow*w=[[NSWindow alloc]initWithContentRect:NSMakeRect(NSMidX(vf)-128,NSMidY(vf)-48,256,96) styleMask:NSWindowStyleMaskBorderless backing:NSBackingStoreBuffered defer:NO];w.releasedWhenClosed=NO;w.hasShadow=NO;w.opaque=YES;w.backgroundColor=NSColor.blackColor;
   NSView*view=[[NSView alloc]initWithFrame:NSMakeRect(0,0,256,96)];view.wantsLayer=YES;view.layer=l;w.contentView=view;[w orderFront:nil];[CATransaction flush];spin(.12);l.drawableSize=CGSizeMake(W,H);
   MTLRenderPipelineDescriptor*pd=[MTLRenderPipelineDescriptor new];pd.vertexFunction=[lib newFunctionWithName:@"v"];pd.fragmentFunction=[lib newFunctionWithName:@"f"];pd.colorAttachments[0].pixelFormat=l.pixelFormat;
   Delegate*delegate=[Delegate new];delegate.device=d;delegate.queue=q;delegate.pipeline=[d newRenderPipelineStateWithDescriptor:pd error:&error];NSCAssert(delegate.pipeline,@"%@",error);delegate.sources=sources;delegate.layer=l;delegate.window=w;delegate.out=out;delegate.format=fi?@"bgra8Unorm_sRGB":@"rgba16Float";delegate.rows=[NSMutableArray array];delegate.callbacks=[NSMutableDictionary dictionary];delegate.lock=[NSObject new];delegate.seed=seed;delegate.rate=rate;delegate.skip=skip;delegate.stride=fi?4:8;
   CAMetalDisplayLink*link=[[CAMetalDisplayLink alloc]initWithMetalLayer:l];link.delegate=delegate;link.preferredFrameLatency=1;link.preferredFrameRateRange=CAFrameRateRangeMake(rate,rate,rate);[link addToRunLoop:NSRunLoop.currentRunLoop forMode:NSDefaultRunLoopMode];
   double end=CACurrentMediaTime()+2.0;while(delegate.rows.count<9&&CACurrentMediaTime()<end)spin(.015);
   link.paused=YES;[link invalidate];spin(.55);
   @synchronized(delegate.lock){for(NSMutableDictionary*r in delegate.rows){r[@"callbacks"]=delegate.callbacks[r[@"frame"]]?:@[];emit(r);}}
   emit(@{@"kind":@"linkCase",@"seed":@(seed),@"format":delegate.format,@"rate":@(rate),@"skipMode":@(skip),@"observedUpdates":@(delegate.rows.count)});
   [w orderOut:nil];w.contentView=nil;spin(.03);
 }}
 return 0;
}}

#import <AppKit/AppKit.h>
#import <QuartzCore/QuartzCore.h>
#import <Metal/Metal.h>
#import <CoreGraphics/CoreGraphics.h>
#import <Foundation/Foundation.h>
#import <simd/simd.h>
#import <stdatomic.h>
#import <sys/sysctl.h>

static void emit(NSDictionary *row) {
    NSData *data=[NSJSONSerialization dataWithJSONObject:row options:NSJSONWritingSortedKeys error:nil];
    NSCAssert(data!=nil,@"JSON failure");
    puts([[NSString alloc]initWithData:data encoding:NSUTF8StringEncoding].UTF8String);
    fflush(stdout);
}
static void spin(double s) { [[NSRunLoop currentRunLoop] runUntilDate:[NSDate dateWithTimeIntervalSinceNow:s]]; }
static NSDictionary *screen(NSWindow *win) {
    NSScreen *s=win.screen;
    if(!s)return @{@"available":@NO};
    return @{@"available":@YES,@"display":s.deviceDescription[@"NSScreenNumber"]?:@0,
       @"current":@(s.maximumExtendedDynamicRangeColorComponentValue),
       @"potential":@(s.maximumPotentialExtendedDynamicRangeColorComponentValue),
       @"reference":@(s.maximumReferenceExtendedDynamicRangeColorComponentValue),
       @"space":s.colorSpace.localizedName?:@"unknown",@"scale":@(s.backingScaleFactor),
       @"visible":@(win.isVisible),@"key":@(win.isKeyWindow),@"main":@(win.isMainWindow),
       @"appActive":@(NSApp.isActive),@"occlusion":@(win.occlusionState)};
}
static NSDictionary *layerState(CALayer *l) {
    return @{@"wants":@(l.wantsExtendedDynamicRangeContent),
       @"range":l.preferredDynamicRange,@"tone":l.toneMapMode,@"contentsHeadroom":@(l.contentsHeadroom)};
}
static NSArray *words(const uint16_t *p, int count) {
    NSMutableArray *a=[NSMutableArray arrayWithCapacity:count];
    for(int i=0;i<count;i++)[a addObject:@(p[i])];
    return a;
}
static const simd_float4 palette[8]={
    {0.125,0.5,1,1},{1,1.5,2,1},{2,3,4,1},{-0.25,0.5,2,1},
    {0.125,0.75,1.5,0.5},{0.5,1,2,0.5},{0.25,0.5,1,0.25},{0,0,0,0}
};
static const simd_float4 heldout[8]={
    {0.0625,0.625,1.25,1},{0.75,2.5,3.5,1},{0.125,4,1.5,1},{-0.5,1.25,0.125,1},
    {0.25,0.625,2.75,0.75},{1.25,2.25,3.25,0.25},{0.5,0.125,1.5,0.125},{0,0,0,0}
};
static NSWindow *window(NSView *view) {
    NSWindow *win=[[NSWindow alloc]initWithContentRect:NSMakeRect(0,0,96,48) styleMask:NSWindowStyleMaskBorderless backing:NSBackingStoreBuffered defer:NO];
    win.releasedWhenClosed=NO;win.hasShadow=NO;win.opaque=NO;win.backgroundColor=NSColor.clearColor;
    win.contentView=view;
    [win center];
    return win;
}
static id<MTLRenderPipelineState> pipeline(id<MTLDevice> d) {
    NSError *err=nil;
    NSString *src=@"#include <metal_stdlib>\nusing namespace metal;\nvertex float4 v(uint i [[vertex_id]]) { const float2 p[3]={float2(-1,-1),float2(3,-1),float2(-1,3)};return float4(p[i],0,1); }\nfragment float4 f(float4 p [[position]],constant float4 *c [[buffer(0)]]) {return c[min(uint(p.x)/8,7u)];}";
    id<MTLLibrary> lib=[d newLibraryWithSource:src options:nil error:&err];
    NSCAssert(lib,@"%@",err);
    MTLRenderPipelineDescriptor *pd=[MTLRenderPipelineDescriptor new];pd.vertexFunction=[lib newFunctionWithName:@"v"];pd.fragmentFunction=[lib newFunctionWithName:@"f"];pd.colorAttachments[0].pixelFormat=MTLPixelFormatRGBA16Float;
    id<MTLRenderPipelineState> p=[d newRenderPipelineStateWithDescriptor:pd error:&err];NSCAssert(p,@"%@",err);return p;
}
static void drawableProbe(id<MTLDevice>d,id<MTLCommandQueue>q,int seed) {
    id<MTLRenderPipelineState> p=pipeline(d);
    CAMetalLayer *l=[CAMetalLayer layer]; l.device=d;l.pixelFormat=MTLPixelFormatRGBA16Float;
    l.framebufferOnly=NO;l.drawableSize=CGSizeMake(64,16);l.opaque=NO;
    CGColorSpaceRef cs=CGColorSpaceCreateWithName(kCGColorSpaceExtendedLinearSRGB);l.colorspace=cs;CGColorSpaceRelease(cs);
    NSView *view=[[NSView alloc]initWithFrame:NSMakeRect(0,0,96,48)];view.wantsLayer=YES;view.layer=l;
    NSWindow *win=window(view);win.appearance=[NSAppearance appearanceNamed:seed==0?NSAppearanceNameAqua:NSAppearanceNameDarkAqua];[win orderFront:nil];spin(.15);
    __block NSUInteger notices=0;
    id obs=[[NSNotificationCenter defaultCenter]addObserverForName:NSApplicationDidChangeScreenParametersNotification object:nil queue:nil usingBlock:^(NSNotification *n){notices++;}];
    // Owned, public state only. No display preferences are changed.
    NSArray *ranges=@[CADynamicRangeStandard,CADynamicRangeHigh,CADynamicRangeConstrainedHigh,CADynamicRangeStandard];
    NSArray *tones=@[CAToneMapModeNever,CAToneMapModeNever,CAToneMapModeIfSupported,CAToneMapModeAutomatic];
    for(int phase=0;phase<4;phase++){
      @autoreleasepool {
        NSDictionary *before=screen(win);
        [CATransaction begin];[CATransaction setDisableActions:YES];
        l.wantsExtendedDynamicRangeContent=phase==1||phase==2;
        l.preferredDynamicRange=ranges[phase];l.toneMapMode=tones[phase];l.contentsHeadroom=phase==0||phase==3?0:4;
        [CATransaction commit];[CATransaction flush];
        double request=CACurrentMediaTime();
        NSDictionary *immediate=screen(win);
        spin(.18);
        const simd_float4 *source=seed==0?palette:heldout;
        simd_float4 premul[8];
        NSDictionary *sampled=screen(win);
        float actualTarget=[sampled[@"current"] floatValue];
        NSCAssert(actualTarget>=1,@"missing current headroom");
        CGColorSpaceRef mapSpace=CGColorSpaceCreateWithName(kCGColorSpaceExtendedLinearSRGB);
        NSMutableArray *mappedWords=[NSMutableArray array];
        float requestedTarget=(phase==0||phase==3)?1:actualTarget;
        for(int i=0;i<8;i++){
          float vals[4]={0};
          CGContextRef c=CGBitmapContextCreate(vals,1,1,32,16,mapSpace,kCGBitmapFloatComponents|kCGImageAlphaPremultipliedLast|kCGBitmapByteOrder32Host);
          NSCAssert(c,@"bitmap");
          NSCAssert(CGContextSetEDRTargetHeadroom(c,requestedTarget),@"target");
          NSCAssert(CGContextGetEDRTargetHeadroom(c)==requestedTarget,@"target readback");
          CGColorRef color=CGColorCreateWithContentHeadroom(4,mapSpace,source[i][0],source[i][1],source[i][2],source[i][3]);
          CGContextSetBlendMode(c,kCGBlendModeCopy);CGContextSetFillColorWithColor(c,color);CGContextFillRect(c,CGRectMake(0,0,1,1));CGContextFlush(c);
          memcpy(&premul[i],vals,16);
          uint32_t w[4];memcpy(w,vals,16);
          [mappedWords addObject:@[@(w[0]),@(w[1]),@(w[2]),@(w[3])]];
          CGColorRelease(color);CGContextRelease(c);
        }
        CGColorSpaceRelease(mapSpace);
        id<CAMetalDrawable> drawable=[l nextDrawable];
        if(!drawable){emit(@{@"kind":@"drawableUnavailable",@"seed":@(seed),@"phase":@(phase),@"screen":screen(win),@"layer":layerState(l)});break;}
        id<MTLTexture> t=drawable.texture;NSUInteger w=t.width,h=t.height;
        NSCAssert(w==64&&h==16,@"unexpected drawable size %lu %lu",(unsigned long)w,(unsigned long)h);
        id<MTLBuffer> read=[d newBufferWithLength:w*h*8 options:MTLResourceStorageModeShared];
        id<MTLCommandBuffer> cb=[q commandBuffer];
        MTLRenderPassDescriptor *rp=[MTLRenderPassDescriptor renderPassDescriptor];rp.colorAttachments[0].texture=t;rp.colorAttachments[0].loadAction=MTLLoadActionDontCare;rp.colorAttachments[0].storeAction=MTLStoreActionStore;
        id<MTLRenderCommandEncoder> e=[cb renderCommandEncoderWithDescriptor:rp];[e setRenderPipelineState:p];[e setFragmentBytes:premul length:sizeof(premul) atIndex:0];[e drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:3];[e endEncoding];
        id<MTLBlitCommandEncoder>b=[cb blitCommandEncoder];[b copyFromTexture:t sourceSlice:0 sourceLevel:0 sourceOrigin:MTLOriginMake(0,0,0) sourceSize:MTLSizeMake(w,h,1) toBuffer:read destinationOffset:0 destinationBytesPerRow:w*8 destinationBytesPerImage:w*h*8];[b endEncoding];
        // This buffer contains pre-presentation drawable bytes, NOT display pixels.
        __block double presented=0;__block NSUInteger callbackID=0;
        [drawable addPresentedHandler:^(id<MTLDrawable> v){ @synchronized(l){presented=v.presentedTime;callbackID=v.drawableID;} }];
        double submit=CACurrentMediaTime();[cb presentDrawable:drawable];[cb commit];[cb waitUntilCompleted];NSCAssert(cb.status==MTLCommandBufferStatusCompleted,@"%@",cb.error);
        double complete=CACurrentMediaTime();NSDictionary *completion=screen(win);
        spin(.55);
        double observedPresented;NSUInteger observedID;@synchronized(l){observedPresented=presented;observedID=callbackID;}
        const uint16_t *raw=read.contents; NSMutableArray *samples=[NSMutableArray array];
        for(int j=0;j<8;j++){const uint16_t *s=raw+(8*j+4)*4;[samples addObject:words(s,4)];for(NSUInteger y=0;y<h;y++)for(int x=0;x<8;x++)NSCAssert(memcmp(s,raw+(y*w+8*j+x)*4,8)==0,@"stripe mismatch");}
        emit(@{@"kind":@"drawable",@"seed":@(seed),@"phase":@(phase),@"before":before,@"immediate":immediate,@"completeState":completion,@"after":screen(win),@"layer":layerState(l),@"format":@(t.pixelFormat),@"width":@(w),@"height":@(h),@"drawableID":@(drawable.drawableID),@"callbackID":@(observedID),@"request":@(request),@"submit":@(submit),@"completed":@(complete),@"presented":@(observedPresented),@"notifications":@(notices),@"words":samples,@"textureSame":@(rp.colorAttachments[0].texture==t&&drawable.texture==t),@"metadataNil":@(l.EDRMetadata==nil),@"sampled":sampled,@"requestedTarget":@(requestedTarget),@"mappedWords":mappedWords,@"appearance":seed==0?@"Aqua":@"DarkAqua"});
      }
    }
    [[NSNotificationCenter defaultCenter]removeObserver:obs];
    [win orderOut:nil];win.contentView=nil;spin(.1);
}
static void colorProbe(id<MTLDevice>d,id<MTLCommandQueue>q,int seed) {
    CGRect bounds=CGRectMake(0,0,64,8);
    CGColorSpaceRef sourceSpace=CGColorSpaceCreateWithName(kCGColorSpaceExtendedLinearSRGB);
    const simd_float4 *src=seed==0?palette:heldout;
    NSArray *ranges=@[CADynamicRangeStandard,CADynamicRangeAutomatic,CADynamicRangeHigh,CADynamicRangeConstrainedHigh];
    NSArray *tones=@[CAToneMapModeNever,CAToneMapModeAutomatic,CAToneMapModeIfSupported];
    for(int dest=0;dest<2;dest++)for(int tag=0;tag<3;tag++)for(int range=0;range<4;range++)for(int tone=0;tone<3;tone++) {
      @autoreleasepool {
        float hr=tag==0?0:tag==1?2:4;
        CALayer *root=[CALayer layer];root.frame=bounds;root.opaque=NO;
        NSMutableArray *states=[NSMutableArray array];
        for(int i=0;i<8;i++){
            CALayer *child=[CALayer layer];child.frame=CGRectMake(8*i,0,8,8);
            child.preferredDynamicRange=ranges[range];child.toneMapMode=tones[tone];
            CGColorRef c=CGColorCreateWithContentHeadroom(hr,sourceSpace,src[i][0],src[i][1],src[i][2],src[i][3]);NSCAssert(c,@"CGColor unavailable");
            child.backgroundColor=c;CGColorRelease(c);[root addSublayer:child];
            const CGFloat *v=CGColorGetComponents(child.backgroundColor);
            [states addObject:@{@"tag":@(CGColorGetContentHeadroom(child.backgroundColor)),@"rgba":@[@(v[0]),@(v[1]),@(v[2]),@(v[3])],@"state":layerState(child)}];
        }
        MTLTextureDescriptor *td=[MTLTextureDescriptor texture2DDescriptorWithPixelFormat:MTLPixelFormatRGBA16Float width:64 height:8 mipmapped:NO];td.storageMode=MTLStorageModeShared;td.usage=MTLTextureUsageRenderTarget|MTLTextureUsageShaderRead;
        id<MTLTexture> t=[d newTextureWithDescriptor:td];uint16_t zero[64*8*4]={0};[t replaceRegion:MTLRegionMake2D(0,0,64,8) mipmapLevel:0 withBytes:zero bytesPerRow:64*8];
        CGColorSpaceRef dst=CGColorSpaceCreateWithName(dest==0?kCGColorSpaceExtendedLinearSRGB:kCGColorSpaceExtendedLinearDisplayP3);
        CARenderer *renderer=[CARenderer rendererWithMTLTexture:t options:@{kCARendererColorSpace:(__bridge id)dst,kCARendererMetalCommandQueue:q}];renderer.layer=root;renderer.bounds=bounds;
        [renderer beginFrameAtTime:CACurrentMediaTime() timeStamp:NULL];[renderer addUpdateRect:bounds];[renderer render];[renderer endFrame];
        id<MTLCommandBuffer> cb=[q commandBuffer];[cb commit];[cb waitUntilCompleted];NSCAssert(cb.status==MTLCommandBufferStatusCompleted,@"sync");
        uint16_t raw[64*8*4];[t getBytes:raw bytesPerRow:64*8 fromRegion:MTLRegionMake2D(0,0,64,8) mipmapLevel:0];
        NSMutableArray *samples=[NSMutableArray array];NSMutableArray *converted=[NSMutableArray array];
        for(int j=0;j<8;j++){
            const uint16_t *s=raw+(8*j+4)*4;[samples addObject:words(s,4)];
            for(int y=0;y<8;y++)for(int x=0;x<8;x++)NSCAssert(memcmp(s,raw+(y*64+8*j+x)*4,8)==0,@"stripe mismatch");
            CGColorRef c=CGColorCreateCopyByMatchingToColorSpace(dst,kCGRenderingIntentDefault,root.sublayers[j].backgroundColor,NULL);NSCAssert(c,@"conversion failed");
            const CGFloat *v=CGColorGetComponents(c);[converted addObject:@[@(v[0]),@(v[1]),@(v[2]),@(v[3])]];CGColorRelease(c);
        }
        emit(@{@"kind":@"offscreen",@"seed":@(seed),@"dest":@(dest),@"tag":@(hr),@"range":@(range),@"tone":@(tone),@"states":states,@"converted":converted,@"words":samples});
        renderer.layer=nil;CGColorSpaceRelease(dst);
      }
    }
    CGColorSpaceRelease(sourceSpace);
}
int main(int argc,char **argv) {
 @autoreleasepool {
  NSCAssert(argc==3,@"mode seed");int seed=atoi(argv[2]);NSCAssert(seed==0||seed==1,@"seed");
  NSApplication *app=NSApplication.sharedApplication;[app setActivationPolicy:NSApplicationActivationPolicyProhibited];
  id<MTLDevice>d=MTLCreateSystemDefaultDevice();NSCAssert([d.name isEqualToString:@"Apple M2"],@"target");
  id<MTLCommandQueue>q=[d newCommandQueue];
  char build[32]={0};size_t n=sizeof(build);sysctlbyname("kern.osversion",build,&n,NULL,0);NSCAssert(strcmp(build,"25F80")==0,@"build");
  if(strcmp(argv[1],"drawable")==0)drawableProbe(d,q,seed);else if(strcmp(argv[1],"offscreen")==0)colorProbe(d,q,seed);else return 2;
 }
 return 0;
}

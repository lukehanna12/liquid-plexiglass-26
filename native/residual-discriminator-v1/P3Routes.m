// Owned public CARenderer color-route discriminator. No system surfaces.
#import <AppKit/AppKit.h>
#import <QuartzCore/QuartzCore.h>
#import <Metal/Metal.h>
#import <CoreGraphics/CoreGraphics.h>
#import <Foundation/Foundation.h>
#import <simd/simd.h>
#import <sys/sysctl.h>
static const simd_float4 palette[4][8]={
 {{.125,.5,1,1},{1,1.5,2,1},{2,3,4,1},{-.25,.5,2,1},{.125,.75,1.5,.5},{.5,1,2,.5},{.25,.5,1,.25},{0,0,0,0}},
 {{.0625,.625,1.25,1},{.75,2.5,3.5,1},{.125,4,1.5,1},{-.5,1.25,.125,1},{.25,.625,2.75,.75},{1.25,2.25,3.25,.25},{.5,.125,1.5,.125},{0,0,0,0}},
 {{.1875,.875,2.125,1},{.1875,.875,2.125,.75},{.1875,.875,2.125,.5},{.1875,.875,2.125,.25},{-.125,1.375,.25,1},{-.125,1.375,.25,.625},{-.125,1.375,.25,.375},{-.125,1.375,.25,.125}},
 {{.25,3.125,.875,1},{.25,3.125,.875,.875},{.25,3.125,.875,.375},{.25,3.125,.875,.0625},{1.375,.0625,2.875,1},{1.375,.0625,2.875,.75},{1.375,.0625,2.875,.25},{1.375,.0625,2.875,.125}}
};
static void spin(double s){[[NSRunLoop currentRunLoop]runUntilDate:[NSDate dateWithTimeIntervalSinceNow:s]];}
static NSArray* halfWords(const uint16_t*p){return @[@(p[0]),@(p[1]),@(p[2]),@(p[3])];}
static NSArray* floatWords(const float*p){uint32_t w[4];memcpy(w,p,16);return @[@(w[0]),@(w[1]),@(w[2]),@(w[3])];}
static void bitmap(CGColorRef c,CGColorSpaceRef dst,float*v){CGContextRef ctx=CGBitmapContextCreate(v,1,1,32,16,dst,kCGBitmapFloatComponents|kCGImageAlphaPremultipliedLast|kCGBitmapByteOrder32Host);NSCAssert(ctx,@"bitmap");NSCAssert(CGContextSetEDRTargetHeadroom(ctx,1),@"target");CGContextSetBlendMode(ctx,kCGBlendModeCopy);CGContextSetFillColorWithColor(ctx,c);CGContextFillRect(ctx,CGRectMake(0,0,1,1));CGContextFlush(ctx);CGContextRelease(ctx);}
int main(){@autoreleasepool{
 char build[32]={0};size_t n=sizeof(build);sysctlbyname("kern.osversion",build,&n,NULL,0);NSCAssert(strcmp(build,"25F80")==0,@"build");
 [NSApplication.sharedApplication setActivationPolicy:NSApplicationActivationPolicyProhibited];id<MTLDevice>d=MTLCreateSystemDefaultDevice();NSCAssert([d.name isEqualToString:@"Apple M2"],@"device");id<MTLCommandQueue>q=[d newCommandQueue];
 CGColorSpaceRef sr=CGColorSpaceCreateWithName(kCGColorSpaceExtendedLinearSRGB),p3=CGColorSpaceCreateWithName(kCGColorSpaceExtendedLinearDisplayP3);
 for(int seed=0;seed<4;seed++)for(int tag=2;tag<=4;tag+=2)for(int mode=0;mode<6;mode++){@autoreleasepool{
   CGRect bounds=CGRectMake(0,0,64,8);CALayer*root=[CALayer layer];root.frame=bounds;root.opaque=NO;
   NSView*view=[[NSView alloc]initWithFrame:bounds];view.wantsLayer=YES;view.layer=root;
   NSRect vf=NSScreen.mainScreen.visibleFrame;NSWindow*w=[[NSWindow alloc]initWithContentRect:NSMakeRect(NSMidX(vf)-32,NSMidY(vf)-4,64,8) styleMask:NSWindowStyleMaskBorderless backing:NSBackingStoreBuffered defer:NO];w.releasedWhenClosed=NO;w.hasShadow=NO;w.opaque=NO;w.backgroundColor=NSColor.clearColor;w.contentView=view;[w orderFront:nil];
   NSCAssert(NSContainsRect(w.screen.visibleFrame,w.frame)&&!NSApp.isActive&&!w.isKeyWindow,@"placement");
   NSMutableArray*metadata=[NSMutableArray array];CGColorSpaceRef dst=mode==4||mode==5?sr:p3;
   for(int i=0;i<8;i++){
    simd_float4 v=palette[seed][i];CGColorRef source=CGColorCreateWithContentHeadroom(tag,sr,v[0],v[1],v[2],v[3]);CGColorRef conv=CGColorCreateCopyByMatchingToColorSpace(p3,kCGRenderingIntentDefault,source,NULL);NSCAssert(conv,@"conversion");const CGFloat*c=CGColorGetComponents(conv);
    CGColorRef retag=CGColorCreateWithContentHeadroom(tag,p3,c[0],c[1],c[2],c[3]);float sb[4]={0},pb[4]={0},rb[4]={0};bitmap(source,sr,sb);bitmap(source,p3,pb);bitmap(retag,p3,rb);
    CGColorRef chosen=NULL;
    if(mode==0||mode==4)chosen=CGColorRetain(source);
    else if(mode==1||mode==5)chosen=CGColorRetain(retag);
    else {float*b=mode==2?sb:pb;float a=b[3];chosen=CGColorCreateWithContentHeadroom(0,mode==2?sr:p3,a?b[0]/a:0,a?b[1]/a:0,a?b[2]/a:0,a);}
    CALayer*child=[CALayer layer];child.frame=CGRectMake(i*8,0,8,8);child.preferredDynamicRange=CADynamicRangeStandard;child.toneMapMode=mode==2||mode==3?CAToneMapModeNever:CAToneMapModeAutomatic;child.backgroundColor=chosen;[root addSublayer:child];
    const CGFloat*k=CGColorGetComponents(chosen);
    [metadata addObject:@{@"rgba":@[@(v[0]),@(v[1]),@(v[2]),@(v[3])],@"converted":@[@(c[0]),@(c[1]),@(c[2]),@(c[3])],@"convertedTag":@(CGColorGetContentHeadroom(conv)),@"chosen":@[@(k[0]),@(k[1]),@(k[2]),@(k[3])],@"chosenTag":@(CGColorGetContentHeadroom(chosen)),@"srgbBitmap":floatWords(sb),@"p3Bitmap":floatWords(pb),@"retagBitmap":floatWords(rb)}];
    CGColorRelease(source);CGColorRelease(conv);CGColorRelease(retag);CGColorRelease(chosen);
   }
   MTLTextureDescriptor*td=[MTLTextureDescriptor texture2DDescriptorWithPixelFormat:MTLPixelFormatRGBA16Float width:64 height:8 mipmapped:NO];td.storageMode=MTLStorageModeShared;td.usage=MTLTextureUsageRenderTarget|MTLTextureUsageShaderRead;
   id<MTLTexture>t=[d newTextureWithDescriptor:td];uint16_t raw[64*8*4]={0};[t replaceRegion:MTLRegionMake2D(0,0,64,8) mipmapLevel:0 withBytes:raw bytesPerRow:64*8];
   [CATransaction flush];spin(.04);CARenderer*r=[CARenderer rendererWithMTLTexture:t options:@{kCARendererColorSpace:(__bridge id)dst,kCARendererMetalCommandQueue:q}];r.layer=root;r.bounds=bounds;
   NSMutableArray*frames=[NSMutableArray array];
   for(int j=0;j<3;j++){[r beginFrameAtTime:CACurrentMediaTime() timeStamp:NULL];[r addUpdateRect:bounds];[r render];[r endFrame];id<MTLCommandBuffer>b=[q commandBuffer];[b commit];[b waitUntilCompleted];NSCAssert(b.status==MTLCommandBufferStatusCompleted,@"sync");[t getBytes:raw bytesPerRow:64*8 fromRegion:MTLRegionMake2D(0,0,64,8) mipmapLevel:0];
    NSMutableArray*samples=[NSMutableArray array];for(int i=0;i<8;i++){const uint16_t*p=raw+(i*8+4)*4;[samples addObject:halfWords(p)];for(int y=0;y<8;y++)for(int x=0;x<8;x++)NSCAssert(memcmp(p,raw+(y*64+i*8+x)*4,8)==0,@"stripe");}[frames addObject:samples];spin(.012);
   }
   NSDictionary*row=@{@"seed":@(seed),@"tag":@(tag),@"mode":@(mode),@"metadata":metadata,@"frames":frames};
   NSData*b=[NSJSONSerialization dataWithJSONObject:row options:NSJSONWritingSortedKeys error:nil];puts([[NSString alloc]initWithData:b encoding:NSUTF8StringEncoding].UTF8String);fflush(stdout);
   r.layer=nil;[w orderOut:nil];w.contentView=nil;
 }}
 CGColorSpaceRelease(sr);CGColorSpaceRelease(p3);return 0;
}}

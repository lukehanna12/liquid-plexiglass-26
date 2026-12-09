#import <AppKit/AppKit.h>
#import <Metal/Metal.h>
#import <QuartzCore/QuartzCore.h>
#import <CoreGraphics/CoreGraphics.h>
#import <simd/simd.h>
#import <sys/sysctl.h>
static const simd_float4 palettes[4][8]={
 {{.125,.5,1,1},{1,1.5,2,1},{2,3,4,1},{-.25,.5,2,1},{.125,.75,1.5,.5},{.5,1,2,.5},{.25,.5,1,.25},{0,0,0,0}},
 {{.0625,.625,1.25,1},{.75,2.5,3.5,1},{.125,4,1.5,1},{-.5,1.25,.125,1},{.25,.625,2.75,.75},{1.25,2.25,3.25,.25},{.5,.125,1.5,.125},{0,0,0,0}},
 {{.375,1.125,1.75,1},{2.125,.3125,3.25,.625},{-.375,.875,1.125,.375},{1.375,2.125,.25,1},{.25,1.25,2.375,.5},{.75,.5,1.625,.125},{3,2,1,.75},{0,0,0,0}},
 {{.1875,.875,1.375,.875},{1.625,2.125,3.125,.375},{3.25,1.75,.875,1},{-.125,1.625,.375,.625},{1.875,.125,2.625,.25},{.0625,1.25,.625,.5},{.5,.875,2.5,1},{0,0,0,0}}
};
static void spin(double s){[[NSRunLoop currentRunLoop]runUntilDate:[NSDate dateWithTimeIntervalSinceNow:s]];}
static NSArray*floatWords(float *v){uint32_t w[4];memcpy(w,v,16);return @[@(w[0]),@(w[1]),@(w[2]),@(w[3])];}
static NSArray*halfWords(uint16_t *w){return @[@(w[0]),@(w[1]),@(w[2]),@(w[3])];}
static void bitmap(CGColorRef c,CGColorSpaceRef cs,float target,float v[4]){
 memset(v,0,16);CGContextRef ctx=CGBitmapContextCreate(v,1,1,32,16,cs,kCGBitmapFloatComponents|kCGImageAlphaPremultipliedLast|kCGBitmapByteOrder32Host);
 NSCAssert(ctx,@"context");NSCAssert(CGContextSetEDRTargetHeadroom(ctx,target),@"headroom");
 CGContextSetBlendMode(ctx,kCGBlendModeCopy);CGContextSetFillColorWithColor(ctx,c);CGContextFillRect(ctx,CGRectMake(0,0,1,1));CGContextFlush(ctx);CGContextRelease(ctx);
}
static CGColorRef fromPM(CGColorSpaceRef cs,float *v,BOOL half,BOOL opaque){
 float a=v[3];float q[3]={0};
 for(int j=0;j<3;j++){float p=half?(float)(_Float16)v[j]:v[j];q[j]=a?p/a:0;}
 return CGColorCreateWithContentHeadroom(0,cs,q[0],q[1],q[2],opaque?1:a);
}
int main(int argc,char**argv){@autoreleasepool{
 NSCAssert(argc==2,@"seed");int seed=atoi(argv[1]);NSCAssert(seed>=0&&seed<4,@"seed");
 char build[32]={0};size_t n=sizeof(build);sysctlbyname("kern.osversion",build,&n,NULL,0);NSCAssert(strcmp(build,"25F80")==0,@"build");
 id<MTLDevice>d=MTLCreateSystemDefaultDevice();NSCAssert([d.name isEqualToString:@"Apple M2"],@"device");id<MTLCommandQueue>q=[d newCommandQueue];
 [NSApplication.sharedApplication setActivationPolicy:NSApplicationActivationPolicyProhibited];
 CGColorSpaceRef sr=CGColorSpaceCreateWithName(kCGColorSpaceExtendedLinearSRGB),p3=CGColorSpaceCreateWithName(kCGColorSpaceExtendedLinearDisplayP3);
 CGRect bounds=CGRectMake(0,0,64,8);
 for(int tag=2;tag<=4;tag+=2)for(int mode=0;mode<9;mode++){@autoreleasepool{
   CALayer*root=[CALayer layer];root.frame=bounds;root.opaque=NO;
   NSRect vf=NSScreen.mainScreen.visibleFrame;NSRect pos=NSMakeRect(NSMidX(vf)-32,NSMidY(vf)-4,64,8);
   NSWindow*w=[[NSWindow alloc]initWithContentRect:pos styleMask:NSWindowStyleMaskBorderless backing:NSBackingStoreBuffered defer:NO];w.releasedWhenClosed=NO;w.hasShadow=NO;w.opaque=NO;w.backgroundColor=NSColor.clearColor;
   NSView*view=[[NSView alloc]initWithFrame:bounds];view.wantsLayer=YES;view.layer=root;w.contentView=view;
   NSMutableArray*operands=[NSMutableArray array];
   for(int i=0;i<8;i++){
    simd_float4 v=palettes[seed][i];CGColorRef c=CGColorCreateWithContentHeadroom(tag,sr,v[0],v[1],v[2],v[3]);
    float sm[4],pm[4];bitmap(c,sr,1,sm);bitmap(c,p3,1,pm);
    CGColorRef pre=fromPM(sr,sm,NO,NO),used=NULL;
    switch(mode){
    case 0:used=CGColorRetain(c);break;
    case 1:used=CGColorRetain(pre);break;
    case 2:used=fromPM(sr,sm,YES,NO);break;
    case 3:used=fromPM(p3,pm,NO,NO);break;
    case 4:used=CGColorCreateCopyByMatchingToColorSpace(p3,kCGRenderingIntentDefault,pre,NULL);break;
    case 5: {CGColorRef x=CGColorCreateCopyByMatchingToColorSpace(p3,kCGRenderingIntentDefault,c,NULL);const CGFloat *a=CGColorGetComponents(x);used=CGColorCreateWithContentHeadroom(tag,p3,a[0],a[1],a[2],a[3]);CGColorRelease(x);break;}
    case 6:used=CGColorRetain(c);break;
    case 7:used=fromPM(sr,sm,NO,YES);break;
    case 8:used=fromPM(p3,pm,NO,YES);break;
    }
    NSCAssert(used,@"color");CALayer*l=[CALayer layer];l.frame=CGRectMake(i*8,0,8,8);l.preferredDynamicRange=CADynamicRangeStandard;l.toneMapMode=mode==0||mode==5?CAToneMapModeAutomatic:CAToneMapModeNever;l.backgroundColor=used;[root addSublayer:l];
    const CGFloat*x=CGColorGetComponents(used);float sent[4]={(float)x[0],(float)x[1],(float)x[2],(float)x[3]};
    [operands addObject:@{@"srgbBitmap":floatWords(sm),@"p3Bitmap":floatWords(pm),@"sent":floatWords(sent),@"tag":@(CGColorGetContentHeadroom(used))}];
    CGColorRelease(c);CGColorRelease(pre);CGColorRelease(used);
   }
   [w orderFront:nil];[CATransaction flush];spin(.045);
   NSCAssert(w.screen&&NSContainsRect(w.screen.visibleFrame,w.frame)&&w.isVisible&&!w.isKeyWindow&&!w.isMainWindow&&!NSApp.isActive,@"inactive placement");
   MTLTextureDescriptor*td=[MTLTextureDescriptor texture2DDescriptorWithPixelFormat:MTLPixelFormatRGBA16Float width:64 height:8 mipmapped:NO];td.storageMode=MTLStorageModeShared;td.usage=MTLTextureUsageRenderTarget|MTLTextureUsageShaderRead;
   id<MTLTexture>t=[d newTextureWithDescriptor:td];uint16_t z[64*8*4]={0};[t replaceRegion:MTLRegionMake2D(0,0,64,8) mipmapLevel:0 withBytes:z bytesPerRow:64*8];
   CARenderer*r=[CARenderer rendererWithMTLTexture:t options:@{kCARendererColorSpace:(__bridge id)p3,kCARendererMetalCommandQueue:q}];r.layer=root;r.bounds=bounds;
   NSMutableArray*frames=[NSMutableArray array];
   for(int f=0;f<3;f++){
    [r beginFrameAtTime:CACurrentMediaTime() timeStamp:NULL];[r addUpdateRect:bounds];[r render];[r endFrame];id<MTLCommandBuffer>cb=[q commandBuffer];[cb commit];[cb waitUntilCompleted];NSCAssert(cb.status==MTLCommandBufferStatusCompleted,@"sync");
    uint16_t raw[64*8*4];[t getBytes:raw bytesPerRow:64*8 fromRegion:MTLRegionMake2D(0,0,64,8) mipmapLevel:0];NSMutableArray*samples=[NSMutableArray array];
    for(int j=0;j<8;j++){uint16_t*p=raw+(8*j+4)*4;[samples addObject:halfWords(p)];for(int y=0;y<8;y++)for(int x=0;x<8;x++)NSCAssert(memcmp(p,raw+(y*64+8*j+x)*4,8)==0,@"uniform");}
    [frames addObject:samples];spin(.012);
   }
   NSDictionary*row=@{@"seed":@(seed),@"tag":@(tag),@"mode":@(mode),@"operands":operands,@"frames":frames};
   NSData*b=[NSJSONSerialization dataWithJSONObject:row options:NSJSONWritingSortedKeys error:nil];puts([[NSString alloc]initWithData:b encoding:NSUTF8StringEncoding].UTF8String);fflush(stdout);
   r.layer=nil;[w orderOut:nil];w.contentView=nil;
 }}
 CGColorSpaceRelease(sr);CGColorSpaceRelease(p3);return 0;
}}

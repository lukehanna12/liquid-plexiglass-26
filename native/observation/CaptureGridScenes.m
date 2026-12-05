// Public owned offscreen renderer with a persistent glass view and an
// explicit command queue. No native internal texture access or GPU capture.
#import <AppKit/AppKit.h>
#import <QuartzCore/QuartzCore.h>
#import <Metal/Metal.h>
#import <CommonCrypto/CommonDigest.h>
#include <math.h>
static NSString *digest(const void *bytes, size_t count) {
 unsigned char out[CC_SHA256_DIGEST_LENGTH];
 CC_SHA256(bytes,(CC_LONG)count,out);
 NSMutableString *s=[NSMutableString string];
 for(int i=0;i<CC_SHA256_DIGEST_LENGTH;i++)[s appendFormat:@"%02x",out[i]];
 return s;
}
static NSArray *affine(CGAffineTransform t){
 return @[@(t.a),@(t.b),@(t.c),@(t.d),@(t.tx),@(t.ty)];
}
static CGAffineTransform pose(int k){
 switch(k){
  case 0:return CGAffineTransformIdentity;
  case 1:return CGAffineTransformMakeScale(1.35,.8);
  case 2:return CGAffineTransformMakeRotation(.37);
  case 3:return CGAffineTransformMake(1,.23,.41,1,0,0);
  case 4:return CGAffineTransformMake(-1,0,0,1,0,0);
  default:return CGAffineTransformMake(.91,.19,-.26,1.16,5,-3);
 }
}
static CGImageRef ownedImage(int w,int h,int seed,NSString **hash){
 NSMutableData *data=[NSMutableData dataWithLength:w*h*4];
 unsigned char *p=data.mutableBytes;
 for(int y=0;y<h;y++)for(int x=0;x<w;x++){
  size_t i=4*(y*w+x);
  p[i]=(13*x+7*y+71*seed)&255;
  p[i+1]=(41*(x/7)+19*(y/5)+113*seed)&255;
  p[i+2]=(17*(x^y)+37*seed)&255;
  p[i+3]=255;
 }
 *hash=digest(data.bytes,data.length);
 CGColorSpaceRef cs=CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
 CGDataProviderRef provider=CGDataProviderCreateWithCFData((__bridge CFDataRef)data);
 CGImageRef image=CGImageCreate(w,h,8,32,w*4,cs,(CGBitmapInfo)kCGImageAlphaLast,provider,NULL,false,kCGRenderingIntentDefault);
 CGDataProviderRelease(provider);CGColorSpaceRelease(cs);
 return image;
}
static double render(CARenderer *r, CGRect bounds){
 double requested=CACurrentMediaTime();
 [r beginFrameAtTime:requested timeStamp:NULL];
 [r addUpdateRect:bounds];[r render];[r endFrame];
 return requested;
}
static NSArray *rectangle(CGRect r){
 return @[@(r.origin.x),@(r.origin.y),@(r.size.width),@(r.size.height)];
}
static void modelLayers(CALayer *layer,NSMutableArray *rows){
 if([NSStringFromClass(layer.class)isEqualToString:@"CABackdropLayer"]){
  [rows addObject:@{@"bounds":rectangle(layer.bounds),@"frame":rectangle(layer.frame),
   @"contentsScale":@(layer.contentsScale),@"affine":affine(layer.affineTransform)}];
 }
 for(CALayer *child in layer.sublayers)modelLayers(child,rows);
}
int main(void){ @autoreleasepool {
 NSApplication *app=[NSApplication sharedApplication];
 [app setActivationPolicy:NSApplicationActivationPolicyProhibited];
 id<MTLDevice> dev=MTLCreateSystemDefaultDevice(); if(!dev)return 2;
 id<MTLCommandQueue> queue=[dev newCommandQueue]; if(!queue)return 3;
 const int W=192,H=128;
 CGRect bounds=CGRectMake(0,0,W,H);
 const char *modes[]={"single","overlap","nested","clip"};
 for(int mode=0;mode<4;mode++) @autoreleasepool {
 NSView *base=[[NSView alloc]initWithFrame:bounds];base.wantsLayer=YES;
 NSWindow *window=[[NSWindow alloc]initWithContentRect:bounds styleMask:NSWindowStyleMaskBorderless backing:NSBackingStoreBuffered defer:NO];
 window.releasedWhenClosed=NO;window.contentView=base;
 CALayer *source=[CALayer layer];source.frame=bounds;
 [base.layer addSublayer:source];
 NSGlassEffectView *glass=[[NSGlassEffectView alloc]initWithFrame:CGRectMake(mode==3?-17:31,28,107,66)];
 glass.wantsLayer=YES;glass.cornerRadius=12;
 [base addSubview:glass];
 NSGlassEffectView *secondary=nil;
 if(mode==1||mode==2){
  secondary=[[NSGlassEffectView alloc]initWithFrame:mode==1?CGRectMake(64,42,99,66):CGRectMake(15,11,60,34)];
  secondary.wantsLayer=YES;secondary.cornerRadius=8;secondary.style=NSGlassEffectViewStyleClear;
  [(mode==1?base:glass) addSubview:secondary];
 }
 if(mode==3)base.layer.masksToBounds=YES;
 [CATransaction flush];
 [[NSRunLoop currentRunLoop]runUntilDate:[NSDate dateWithTimeIntervalSinceNow:.05]];
 for(int src=1;src<=2;src++)for(int dst=1;dst<=2;dst++)for(int half=0;half<=1;half++)for(int clear=0;clear<=1;clear++) @autoreleasepool {
  MTLPixelFormat fmt=half?MTLPixelFormatRGBA16Float:MTLPixelFormatBGRA8Unorm;
  MTLTextureDescriptor *desc=[MTLTextureDescriptor texture2DDescriptorWithPixelFormat:fmt width:W*dst height:H*dst mipmapped:NO];
  desc.usage=MTLTextureUsageRenderTarget|MTLTextureUsageShaderRead;desc.storageMode=MTLStorageModeShared;
  id<MTLTexture> target=[dev newTextureWithDescriptor:desc];if(!target)return 4;
  target.label=[NSString stringWithFormat:@"owned-grid-destination-%d-%d-%d-%d-%d",mode,src,dst,half,clear];
  CGColorSpaceRef working=CGColorSpaceCreateWithName(half?kCGColorSpaceExtendedLinearSRGB:kCGColorSpaceSRGB);
  CARenderer *renderer=[CARenderer rendererWithMTLTexture:target options:@{kCARendererMetalCommandQueue:queue,kCARendererColorSpace:(__bridge id)working}];
  CGColorSpaceRelease(working);
  if(!renderer)return 5;
  renderer.bounds=bounds;renderer.layer=base.layer;
  size_t stride=W*dst*(half?8:4), bytes=stride*H*dst;
  id<MTLBuffer> readback=[dev newBufferWithLength:bytes options:MTLResourceStorageModeShared];if(!readback)return 6;
  NSString *warmHash=nil;
  CGImageRef warm=ownedImage(W*src,H*src,0,&warmHash);
  [CATransaction begin];[CATransaction setDisableActions:YES];
  source.contentsScale=src;source.contents=(__bridge id)warm;
  glass.style=clear?NSGlassEffectViewStyleClear:NSGlassEffectViewStyleRegular;
  glass.layer.affineTransform=CGAffineTransformIdentity;
  [CATransaction commit];[CATransaction flush];CGImageRelease(warm);
  render(renderer,bounds);
  [[NSRunLoop currentRunLoop]runUntilDate:[NSDate dateWithTimeIntervalSinceNow:.03]];
  for(int k=0;k<6;k++)for(int seed=0;seed<2;seed++) @autoreleasepool{
   NSString *hash=nil;CGImageRef input=ownedImage(W*src,H*src,seed,&hash);
   CGAffineTransform requested=pose(k);
   [CATransaction begin];[CATransaction setDisableActions:YES];
   source.contents=(__bridge id)input;glass.layer.affineTransform=requested;
   [CATransaction commit];[CATransaction flush];CGImageRelease(input);
   [[NSRunLoop currentRunLoop]runUntilDate:[NSDate dateWithTimeIntervalSinceNow:.025]];
   CGAffineTransform before=glass.layer.affineTransform;
   double requestedTime=render(renderer,bounds);
   // This is an owned destination readback on the supplied queue, not the
   // time or identity of the renderer's private capture resource.
   id<MTLCommandBuffer> cb=[queue commandBuffer];if(!cb)return 7;
   cb.label=@"owned-destination-readback";
   id<MTLBlitCommandEncoder> blit=[cb blitCommandEncoder];if(!blit)return 8;
   [blit copyFromTexture:target sourceSlice:0 sourceLevel:0 sourceOrigin:MTLOriginMake(0,0,0) sourceSize:MTLSizeMake(W*dst,H*dst,1) toBuffer:readback destinationOffset:0 destinationBytesPerRow:stride destinationBytesPerImage:bytes];
   [blit endEncoding];[cb commit];[cb waitUntilCompleted];
   if(cb.status!=MTLCommandBufferStatusCompleted)return 9;
   CGAffineTransform after=glass.layer.affineTransform;
   const unsigned char *p=readback.contents;size_t nonzero=0;for(size_t i=0;i<bytes;i++)nonzero+=p[i]!=0;
   NSMutableArray *layers=[NSMutableArray array];modelLayers(base.layer,layers);
   NSDictionary *row=@{@"mode":@(modes[mode]),@"sourceDensity":@(src),@"destinationDensityRequest":@(dst),@"destinationFormat":@(target.pixelFormat),
    @"style":clear?@"clear":@"regular",@"secondaryStyle":secondary?@"clear":(id)NSNull.null,@"case":@(k),@"seed":@(seed),
    @"ownedWorkingColorSpace":half?@"extended-linear-sRGB":@"sRGB",
    @"ownedSourceSize":@[@(W*src),@(H*src)],@"ownedSourceContentsScale":@(source.contentsScale),
    @"ownedDestinationAllocationBytes":@(target.allocatedSize),@"ownedDestinationMipLevels":@(target.mipmapLevelCount),
    @"ownedDestinationStorageMode":@(target.storageMode),@"ownedDestinationUsage":@(target.usage),
    @"ownedReadbackGPUStartTime":@(cb.GPUStartTime),@"ownedReadbackGPUEndTime":@(cb.GPUEndTime),
    @"requestedFrameTime":@(requestedTime),@"backdropModelLayers":layers,
    @"requestedAffine":affine(requested),@"beforeRenderAffine":affine(before),@"afterRenderAffine":affine(after),
    @"ownedSourceSHA256":hash,@"ownedDestinationSHA256":digest(p,bytes),@"ownedDestinationNonzeroBytes":@(nonzero),
    @"ownedDestinationResourceID":[NSString stringWithFormat:@"%016llx",(unsigned long long)target.gpuResourceID._impl],
    @"ownedDestinationLabel":target.label,@"ownedDestinationSize":@[@(target.width),@(target.height)],
    @"ownedReadbackComplete":@YES,@"windowIsKey":@(window.isKeyWindow),
    @"actualNativeSourceResource":NSNull.null,@"actualNativeCaptureTiming":NSNull.null};
   NSData *json=[NSJSONSerialization dataWithJSONObject:row options:NSJSONWritingSortedKeys error:NULL];
   printf("%s\n",[[[NSString alloc]initWithData:json encoding:NSUTF8StringEncoding] UTF8String]);fflush(stdout);
  }
  renderer.layer=nil;
 }
 [window close];
 }
 return 0;
}}

// Owned, offscreen public CARenderer stimuli only. Destination identity is NOT
// the identity of the private backdrop resource. No display or debugger access.
#import <AppKit/AppKit.h>
#import <QuartzCore/QuartzCore.h>
#import <Metal/Metal.h>
#import <CommonCrypto/CommonDigest.h>
static NSString *digest(const void *bytes, size_t count) {
  unsigned char out[CC_SHA256_DIGEST_LENGTH];
  CC_SHA256(bytes, (CC_LONG)count, out);
  NSMutableString *s=[NSMutableString string];
  for (int i=0;i<CC_SHA256_DIGEST_LENGTH;i++) [s appendFormat:@"%02x",out[i]];
  return s;
}
static NSArray *rect(CGRect r) {
  return @[@(r.origin.x),@(r.origin.y),@(r.size.width),@(r.size.height)];
}
static void backdrops(CALayer *layer, NSMutableArray *rows) {
  if ([NSStringFromClass(layer.class) isEqualToString:@"CABackdropLayer"]) {
    [rows addObject:@{@"bounds":rect(layer.bounds),@"frame":rect(layer.frame),
      @"contentsScale":@(layer.contentsScale)}];
  }
  for (CALayer *l in layer.sublayers) backdrops(l,rows);
}
static NSGlassEffectView *glass(NSRect frame, BOOL clear, NSView *parent) {
  NSGlassEffectView *v=[[NSGlassEffectView alloc] initWithFrame:frame];
  v.wantsLayer=YES;
  v.style=clear?NSGlassEffectViewStyleClear:NSGlassEffectViewStyleRegular;
  v.cornerRadius=12;
  [parent addSubview:v];
  return v;
}
int main(void) {
 @autoreleasepool {
  NSApplication *app=[NSApplication sharedApplication];
  [app setActivationPolicy:NSApplicationActivationPolicyProhibited];
  id<MTLDevice> dev=MTLCreateSystemDefaultDevice();
  if (!dev) return 2;
  const int W=160,H=128;
  const char *modes[]={"single","overlap","nested","affine","clip","no-glass"};
  for(int mode=0;mode<6;mode++) for(int srcScale=1;srcScale<=2;srcScale++) for(int outScale=1;outScale<=2;outScale++) for(int seed=0;seed<2;seed++) @autoreleasepool {
    NSRect bounds=NSMakeRect(0,0,W,H);
    NSView *base=[[NSView alloc] initWithFrame:bounds]; base.wantsLayer=YES;
    NSWindow *window=[[NSWindow alloc] initWithContentRect:bounds styleMask:NSWindowStyleMaskBorderless backing:NSBackingStoreBuffered defer:NO];
    window.releasedWhenClosed=NO;
    window.contentView=base;
    CALayer *source=[CALayer layer]; source.frame=bounds;
    source.contentsScale=srcScale;
    int sw=W*srcScale,sh=H*srcScale;
    NSMutableData *input=[NSMutableData dataWithLength:sw*sh*4]; unsigned char *p=input.mutableBytes;
    for(int y=0;y<sh;y++) for(int x=0;x<sw;x++){
      size_t i=4*(y*sw+x);
      p[i]=(x*13+y*7+seed*71)&255;
      p[i+1]=((x/7)*41+(y/5)*19+seed*113)&255;
      p[i+2]=((x^y)*17+seed*37)&255;
      p[i+3]=255;
    }
    NSString *inputHash=digest(input.bytes,input.length);
    CGColorSpaceRef cs=CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
    CGDataProviderRef provider=CGDataProviderCreateWithCFData((__bridge CFDataRef)input);
    CGImageRef image=CGImageCreate(sw,sh,8,32,sw*4,cs,(CGBitmapInfo)kCGImageAlphaLast,provider,NULL,false,kCGRenderingIntentDefault);
    source.contents=(__bridge id)image;
    [base.layer addSublayer:source];
    CGImageRelease(image);CGDataProviderRelease(provider);CGColorSpaceRelease(cs);
    NSGlassEffectView *first=nil;
    if(mode!=5){
      first=glass(NSMakeRect(mode==4?-17:23,19,91,62),NO,base);
      if(mode==1) glass(NSMakeRect(64,38,80,66),YES,base);
      if(mode==2) glass(NSMakeRect(19,13,52,32),YES,first);
      if(mode==3) first.layer.affineTransform=CGAffineTransformMake(0.9,0.2,-0.15,1.1,5,-3);
      if(mode==4) base.layer.masksToBounds=YES;
    }
    [CATransaction flush];
    [[NSRunLoop currentRunLoop] runUntilDate:[NSDate dateWithTimeIntervalSinceNow:0.025]];
    MTLTextureDescriptor *desc=[MTLTextureDescriptor texture2DDescriptorWithPixelFormat:MTLPixelFormatBGRA8Unorm width:W*outScale height:H*outScale mipmapped:NO];
    desc.usage=MTLTextureUsageRenderTarget|MTLTextureUsageShaderRead;desc.storageMode=MTLStorageModeShared;
    id<MTLTexture> target=[dev newTextureWithDescriptor:desc];
    if(!target) return 3;
    target.label=[NSString stringWithFormat:@"owned-destination-%d-%d-%d-%d",mode,srcScale,outScale,seed];
    NSMutableData *pixels=[NSMutableData dataWithLength:target.width*target.height*4];
    [target replaceRegion:MTLRegionMake2D(0,0,target.width,target.height) mipmapLevel:0 withBytes:pixels.bytes bytesPerRow:target.width*4];
    CARenderer *renderer=[CARenderer rendererWithMTLTexture:target options:nil];
    if(!renderer)return 4;
    renderer.bounds=bounds;renderer.layer=base.layer;
    double time=CACurrentMediaTime();
    for(int frame=0;frame<2;frame++){
      [renderer beginFrameAtTime:time+0.018*frame timeStamp:NULL];
      [renderer addUpdateRect:bounds];[renderer render];[renderer endFrame];
      [[NSRunLoop currentRunLoop] runUntilDate:[NSDate dateWithTimeIntervalSinceNow:0.04]];
    }
    [target getBytes:pixels.mutableBytes bytesPerRow:target.width*4 fromRegion:MTLRegionMake2D(0,0,target.width,target.height) mipmapLevel:0];
    NSMutableArray *layers=[NSMutableArray array];backdrops(base.layer,layers);
    const unsigned char *q=pixels.bytes;NSUInteger nonzero=0;
    for(NSUInteger i=0;i<pixels.length;i++) nonzero+=q[i]!=0;
    CGAffineTransform tf=first?first.layer.affineTransform:CGAffineTransformIdentity;
    NSDictionary *row=@{@"mode":@(modes[mode]),@"sourceDensity":@(srcScale),@"destinationDensityRequest":@(outScale),@"seed":@(seed),
      @"ownedSourceSHA256":inputHash,@"ownedSourceSize":@[@(sw),@(sh)],@"ownedDestinationSHA256":digest(pixels.bytes,pixels.length),
      @"ownedDestinationSize":@[@(target.width),@(target.height)],@"ownedDestinationFormat":@(target.pixelFormat),
      @"ownedDestinationLabel":target.label,@"ownedDestinationNonzeroBytes":@(nonzero),@"rendererBounds":rect(renderer.bounds),
      @"requestedFrameTime":@(time),@"windowIsKey":@(window.isKeyWindow),@"backdropModelLayers":layers,
      @"firstReadbackAffine":@[@(tf.a),@(tf.b),@(tf.c),@(tf.d),@(tf.tx),@(tf.ty)],
      @"actualNativeSourceResource":NSNull.null,@"actualNativeCaptureTiming":NSNull.null};
    NSData *json=[NSJSONSerialization dataWithJSONObject:row options:NSJSONWritingSortedKeys error:NULL];
    printf("%s\n",[[[NSString alloc]initWithData:json encoding:NSUTF8StringEncoding] UTF8String]);fflush(stdout);
    renderer.layer=nil;
    [window close];
  }
 }
 return 0;
}

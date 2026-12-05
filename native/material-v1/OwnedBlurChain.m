#import <AppKit/AppKit.h>
#import <QuartzCore/QuartzCore.h>
#import <Metal/Metal.h>
#include <stdio.h>
__attribute__((noinline,visibility("default"))) void lpo_case_marker(int index){
 volatile int marker=index;(void)marker;
}
static CALayer *backdrop(CALayer *l){
 if(!l)return nil;
 if([NSStringFromClass(l.class) isEqualToString:@"CABackdropLayer"])return l;
 for(CALayer *child in l.sublayers){CALayer *result=backdrop(child);if(result)return result;}
 return nil;
}
static NSArray *rect(CGRect r){return @[@(r.origin.x),@(r.origin.y),@(r.size.width),@(r.size.height)];}
static NSArray *affine(CGAffineTransform a){return @[@(a.a),@(a.b),@(a.c),@(a.d),@(a.tx),@(a.ty)];}
int main(int argc,char **argv){@autoreleasepool{
 if(argc!=2)return 2;
 NSData *data=[NSData dataWithContentsOfFile:[NSString stringWithUTF8String:argv[1]]];
 NSArray *cases=[NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
 if(![cases isKindOfClass:NSArray.class])return 3;
 NSApplication *app=NSApplication.sharedApplication;
 [app setActivationPolicy:NSApplicationActivationPolicyProhibited];
 id<MTLDevice> device=MTLCreateSystemDefaultDevice();
 if(![device.name isEqualToString:@"Apple M2"])return 4;
 NSRect bounds=NSMakeRect(0,0,500,500);
 NSView *base=[[NSView alloc] initWithFrame:bounds];base.wantsLayer=YES;
 base.layer.bounds=bounds;base.layer.position=CGPointMake(250,250);
 CGColorRef color=CGColorCreateGenericRGB(.2,.2,.2,1);base.layer.backgroundColor=color;CGColorRelease(color);
 NSWindow *window=[[NSWindow alloc] initWithContentRect:bounds styleMask:NSWindowStyleMaskBorderless backing:NSBackingStoreBuffered defer:NO];
 window.contentView=base;
 NSGlassEffectView *glass=[[NSGlassEffectView alloc] initWithFrame:NSMakeRect(10,10,100,75)];glass.wantsLayer=YES;[base addSubview:glass];
 for(int n=0;n<cases.count;n++){@autoreleasepool{
  NSDictionary *c=cases[n];NSArray *r=c[@"rect"],*a=c[@"affine"];
  lpo_case_marker(n);
  [CATransaction begin];[CATransaction setDisableActions:YES];
  window.appearance=[NSAppearance appearanceNamed:[c[@"dark"] boolValue]?NSAppearanceNameDarkAqua:NSAppearanceNameAqua];
  base.layer.contentsScale=[c[@"rootScale"] doubleValue];
  glass.tintColor=[c[@"tint"] boolValue]?[NSColor colorWithSRGBRed:.8 green:.1 blue:.2 alpha:.4]:nil;
  [glass.layer setAffineTransform:CGAffineTransformMake([a[0] doubleValue],[a[1] doubleValue],[a[2] doubleValue],[a[3] doubleValue],[a[4] doubleValue],[a[5] doubleValue])];
  glass.style=[c[@"style"] isEqualToString:@"clear"]?NSGlassEffectViewStyleClear:NSGlassEffectViewStyleRegular;
  glass.frame=NSMakeRect([r[0] doubleValue],[r[1] doubleValue],[r[2] doubleValue],[r[3] doubleValue]);
  glass.cornerRadius=[c[@"corner"] doubleValue];
  [CATransaction commit];[CATransaction flush];
  [[NSRunLoop currentRunLoop] runUntilDate:[NSDate dateWithTimeIntervalSinceNow:.04]];
  CGAffineTransform effective=glass.layer.affineTransform;
  MTLTextureDescriptor *td=[MTLTextureDescriptor texture2DDescriptorWithPixelFormat:MTLPixelFormatBGRA8Unorm width:500 height:500 mipmapped:NO];
  td.usage=MTLTextureUsageRenderTarget|MTLTextureUsageShaderRead;td.storageMode=MTLStorageModeShared;
  id<MTLTexture> texture=[device newTextureWithDescriptor:td];
  CARenderer *renderer=[CARenderer rendererWithMTLTexture:texture options:nil];
  renderer.bounds=bounds;renderer.layer=base.layer;
  for(int i=0;i<2;i++){
   [renderer beginFrameAtTime:CACurrentMediaTime()+.018*i timeStamp:NULL];
   [renderer addUpdateRect:bounds];[renderer render];[renderer endFrame];
   [[NSRunLoop currentRunLoop] runUntilDate:[NSDate dateWithTimeIntervalSinceNow:.03]];
  }
  CALayer *layer=backdrop(glass.layer);id filter=layer.filters.firstObject;
  NSMutableDictionary *scalars=[NSMutableDictionary dictionary];
  for(NSString *k in [filter valueForKey:@"inputKeys"]){
   id v=[filter valueForKey:k];
   if([v isKindOfClass:NSNumber.class] && isfinite([v doubleValue]))scalars[k]=v;
  }
  id scale=layer&&[layer respondsToSelector:NSSelectorFromString(@"scale")]?[layer valueForKey:@"scale"]:[NSNull null];
  NSDictionary *row=@{@"case":@(n),@"id":c[@"id"],@"frame":rect(glass.frame),@"bounds":rect(glass.bounds),@"affineBefore":affine(effective),@"affineAfter":affine(glass.layer.affineTransform),@"key":@(window.isKeyWindow),@"visible":@(window.isVisible),@"active":@(app.isActive),@"layerScale":scale?:NSNull.null,@"filter":scalars};
  NSData *out=[NSJSONSerialization dataWithJSONObject:row options:NSJSONWritingSortedKeys error:nil];
  printf("MATERIAL_CASE %s\n",[[NSString alloc] initWithData:out encoding:NSUTF8StringEncoding].UTF8String);fflush(stdout);
  renderer.layer=nil;
 }}
 return 0;
}}

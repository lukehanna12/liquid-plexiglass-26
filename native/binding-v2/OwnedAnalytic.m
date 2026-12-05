#import <AppKit/AppKit.h>
#import <QuartzCore/QuartzCore.h>
#import <Metal/Metal.h>
#import <CommonCrypto/CommonDigest.h>
#include <stdio.h>
__attribute__((noinline,visibility("default"))) void lp17b_ready(void){asm volatile("":::"memory");}
__attribute__((noinline,visibility("default"))) void lp17b_frame(int i){asm volatile(""::"r"(i):"memory");}
__attribute__((noinline,visibility("default"))) void lp17b_end(int i){asm volatile(""::"r"(i):"memory");}
static NSArray *rect(CGRect r){return @[@(r.origin.x),@(r.origin.y),@(r.size.width),@(r.size.height)];}
static NSArray *affine(CGAffineTransform a){return @[@(a.a),@(a.b),@(a.c),@(a.d),@(a.tx),@(a.ty)];}
static CALayer *backdrop(CALayer *l){if(!l)return nil;if([NSStringFromClass(l.class) isEqualToString:@"CABackdropLayer"])return l;for(CALayer *c in l.sublayers){CALayer *b=backdrop(c);if(b)return b;}return nil;}
static NSString *digest(NSData *d){unsigned char h[32];CC_SHA256(d.bytes,(CC_LONG)d.length,h);NSMutableString *s=[NSMutableString string];for(int i=0;i<32;i++)[s appendFormat:@"%02x",h[i]];return s;}
static void emit(const char *tag,NSDictionary *d){NSData *b=[NSJSONSerialization dataWithJSONObject:d options:NSJSONWritingSortedKeys error:nil];printf("%s %s\n",tag,[[NSString alloc]initWithData:b encoding:NSUTF8StringEncoding].UTF8String);fflush(stdout);}
int main(int argc,char **argv){@autoreleasepool{
 if(argc!=2)return 2;
 NSArray *cases=[NSJSONSerialization JSONObjectWithData:[NSData dataWithContentsOfFile:[NSString stringWithUTF8String:argv[1]]] options:0 error:nil];
 NSApplication *app=NSApplication.sharedApplication;[app setActivationPolicy:NSApplicationActivationPolicyProhibited];
 id<MTLDevice> device=MTLCreateSystemDefaultDevice();if(![device.name isEqualToString:@"Apple M2"])return 4;
 id<MTLCommandQueue> queue=[device newCommandQueue];NSRect bounds=NSMakeRect(0,0,500,500);
 for(int i=0;i<cases.count;i++){@autoreleasepool{
 NSDictionary *c=cases[i];NSArray *r=c[@"rect"],*a=c[@"affine"];
 NSWindow *win=[[NSWindow alloc]initWithContentRect:bounds styleMask:NSWindowStyleMaskBorderless backing:NSBackingStoreBuffered defer:NO];win.releasedWhenClosed=NO;win.hasShadow=NO;
 win.appearance=[NSAppearance appearanceNamed:[c[@"dark"] boolValue]?NSAppearanceNameDarkAqua:NSAppearanceNameAqua];
 NSView *base=[[NSView alloc]initWithFrame:bounds];base.wantsLayer=YES;win.contentView=base;base.layer.bounds=bounds;base.layer.position=CGPointMake(250,250);CGColorRef bg=CGColorCreateGenericRGB(.2,.2,.2,1);base.layer.backgroundColor=bg;CGColorRelease(bg);
 // Distinct nonuniform opaque source tiles, not an external display capture.
 for(int j=0;j<16;j++){CALayer *tile=[CALayer layer];tile.frame=CGRectMake((j%4)*125,(j/4)*125,125,125);CGColorRef col=CGColorCreateGenericRGB(((j*13+i*7)%31)/31.,((j*23+i*5)%37)/37.,((j*17+i*3)%41)/41.,1);tile.backgroundColor=col;CGColorRelease(col);[base.layer addSublayer:tile];}
 NSGlassEffectView *g=[[NSGlassEffectView alloc]initWithFrame:NSMakeRect([r[0] doubleValue],[r[1] doubleValue],[r[2] doubleValue],[r[3] doubleValue])];g.wantsLayer=YES;g.style=[c[@"style"] isEqualToString:@"clear"]?NSGlassEffectViewStyleClear:NSGlassEffectViewStyleRegular;g.cornerRadius=[c[@"corner"] doubleValue];if([c[@"tint"] boolValue])g.tintColor=[NSColor colorWithSRGBRed:.8 green:.1 blue:.2 alpha:.4];[base addSubview:g];
 [base layoutSubtreeIfNeeded];[base displayIfNeeded];[CATransaction flush];[[NSRunLoop currentRunLoop] runUntilDate:[NSDate dateWithTimeIntervalSinceNow:.2]];
 [CATransaction begin];[CATransaction setDisableActions:YES];[g.layer setAffineTransform:CGAffineTransformMake([a[0] doubleValue],[a[1] doubleValue],[a[2] doubleValue],[a[3] doubleValue],0,0)];[CATransaction commit];[CATransaction flush];
 [[NSRunLoop currentRunLoop] runUntilDate:[NSDate dateWithTimeIntervalSinceNow:.2]];
 if(app.isActive||win.isVisible||win.isKeyWindow)return 5;
 MTLTextureDescriptor *td=[MTLTextureDescriptor texture2DDescriptorWithPixelFormat:MTLPixelFormatBGRA8Unorm width:500 height:500 mipmapped:NO];td.storageMode=MTLStorageModeShared;td.usage=MTLTextureUsageRenderTarget|MTLTextureUsageShaderRead;
 id<MTLTexture> texture=[device newTextureWithDescriptor:td];texture.label=[NSString stringWithFormat:@"LP17B-owned-%d",i];
 CARenderer *renderer=[CARenderer rendererWithMTLTexture:texture options:nil];renderer.bounds=bounds;renderer.layer=base.layer;
 CALayer *l=backdrop(g.layer);id filter=l.filters.firstObject;if(!filter)return 6;
 NSMutableDictionary *f=[NSMutableDictionary dictionary];
 for(NSString *key in [filter valueForKey:@"inputKeys"]){id v=[filter valueForKey:key];if([v isKindOfClass:NSNumber.class]&&isfinite([v doubleValue]))f[key]=v;else if([key hasSuffix:@"FillColor"]&&v){CGColorRef color=(__bridge CGColorRef)v;size_t n=CGColorGetNumberOfComponents(color);const CGFloat *p=CGColorGetComponents(color);NSMutableArray *arr=[NSMutableArray array];for(int k=0;k<n;k++)[arr addObject:@(p[k])];f[key]=arr;}else if([v isKindOfClass:NSValue.class]&&strcmp([v objCType],@encode(CGSize))==0){NSSize z=[v sizeValue];f[key]=@[@(z.width),@(z.height)];}}
 emit("LP17B_MODEL",@{@"case":@(i),@"id":c[@"id"],@"bounds":rect(l.bounds),@"viewBounds":rect(g.bounds),@"affine":affine(g.layer.affineTransform),@"backdropScale":[l valueForKey:@"scale"],@"filter":f,@"active":@(app.isActive),@"key":@(win.isKeyWindow),@"visible":@(win.isVisible)});
 if(i==0)lp17b_ready();lp17b_frame(i);
 for(int n=0;n<2;n++){[renderer beginFrameAtTime:CACurrentMediaTime()+.018*n timeStamp:NULL];[renderer addUpdateRect:bounds];[renderer render];[renderer endFrame];[[NSRunLoop currentRunLoop] runUntilDate:[NSDate dateWithTimeIntervalSinceNow:.05]];}
 id<MTLCommandBuffer> sync=[queue commandBuffer];[sync commit];[sync waitUntilCompleted];lp17b_end(i);
 if(sync.status!=MTLCommandBufferStatusCompleted||app.isActive||win.isVisible||win.isKeyWindow)return 7;
 NSMutableData *bytes=[NSMutableData dataWithLength:500*500*4];[texture getBytes:bytes.mutableBytes bytesPerRow:2000 fromRegion:MTLRegionMake2D(0,0,500,500) mipmapLevel:0];
 unsigned long nonzero=0;const unsigned char *p=bytes.bytes;for(int j=0;j<bytes.length;j++)nonzero+=p[j]!=0;
 emit("LP17B_RESULT",@{@"case":@(i),@"sha256":digest(bytes),@"nonzero":@(nonzero),@"active":@(app.isActive),@"key":@(win.isKeyWindow),@"visible":@(win.isVisible)});renderer.layer=nil;win.contentView=nil;
 }}
 return 0;
}}

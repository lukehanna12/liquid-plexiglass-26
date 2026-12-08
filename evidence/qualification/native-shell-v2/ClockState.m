#import <AppKit/AppKit.h>
#import <QuartzCore/QuartzCore.h>
#import <Foundation/Foundation.h>
#import <dlfcn.h>
#import <objc/runtime.h>
@interface NSView (ClockState)
-(void)setDisplayFont:(NSString *)font size:(double)size weight:(double)weight;
-(void)setDate:(NSDate *)date;
-(void)setShows24HourTime:(BOOL)value;
@end
static id key(id o,NSString *k){
 @try{return [o valueForKey:k];}@catch(NSException *e){return nil;}
}
static NSArray *rect(CGRect r){return @[@(r.origin.x),@(r.origin.y),@(r.size.width),@(r.size.height)];}
static NSArray *size(CGSize s){return @[@(s.width),@(s.height)];}
static void walk(CALayer *l,NSMutableArray *a,int depth){
 if(!l||depth>12)return;
 NSString *n=NSStringFromClass(l.class);
 if([@[@"CABackdropLayer",@"CASDFLayer",@"CASDFElementLayer"] containsObject:n]){
  NSMutableDictionary *v=[@{@"class":n,@"frame":rect(l.frame),@"bounds":rect(l.bounds),@"position":@[@(l.position.x),@(l.position.y)]} mutableCopy];
  for(NSString *k in @[@"scale",@"marginWidth",@"contentsScale",@"contentsOneValueDistance",@"contentsZeroValueDistance"]){
   id x=key(l,k);if([x isKindOfClass:NSNumber.class])v[k]=x;
  }
  [a addObject:v];
 }
 for(CALayer *s in l.sublayers)walk(s,a,depth+1);
}
static NSDictionary *state(NSView *v){
 NSMutableDictionary *o=[NSMutableDictionary dictionary];
 o[@"intrinsic"]=size(v.intrinsicContentSize);o[@"fitting"]=size(v.fittingSize);
 // Only known clock properties on this owned synthetic view. No font assets.
 for(NSString *k in @[@"displayFont",@"displayFontSize",@"displayFontWeight",@"fontSize",@"shows24HourTime",@"text",@"displayText",@"timeString"]){
  id x=key(v,k);
  if([x isKindOfClass:NSString.class]||[x isKindOfClass:NSNumber.class])o[k]=x;
  else if([x isKindOfClass:NSFont.class]){NSFont *f=x;o[k]=@{@"fontName":f.fontName,@"pointSize":@(f.pointSize)};}
 }
 NSMutableArray *g=[NSMutableArray array];walk(v.layer,g,0);o[@"layers"]=g;
 return o;
}
int main(){@autoreleasepool{
 if(![[NSProcessInfo processInfo].operatingSystemVersionString containsString:@"26.5.1"])return 9;
 [NSApplication sharedApplication];
 [NSApp setActivationPolicy:NSApplicationActivationPolicyProhibited];
 if(!dlopen("/System/Library/PrivateFrameworks/LoginUIKit.framework/Versions/A/LoginUIKit",RTLD_LAZY))return 1;
 Class c=NSClassFromString(@"LoginUIKit.LUI2GlassTextView");if(!c)return 2;
 NSMutableArray *rows=[NSMutableArray array];
 // One owned view per font/frame declaration; same-view synthetic hour and
 // 12/24-hour changes. No locking, system preferences or user clock data.
 for(NSNumber *fontSize in @[@0,@63,@96])for(NSNumber *width in @[@400,@800]){
  NSWindow *w=[[NSWindow alloc]initWithContentRect:NSMakeRect(0,0,width.doubleValue,300) styleMask:NSWindowStyleMaskBorderless backing:NSBackingStoreBuffered defer:NO];
  w.releasedWhenClosed=NO;w.appearance=[NSAppearance appearanceNamed:NSAppearanceNameDarkAqua];
  NSView *v=[[c alloc]initWithFrame:w.contentView.bounds];v.wantsLayer=YES;v.appearance=w.appearance;w.contentView=v;
  if(fontSize.doubleValue>0)[v setDisplayFont:@".SFNS" size:fontSize.doubleValue weight:0];
  for(NSArray *control in @[@[@0,@1735722000],@[@1,@1735722000],@[@1,@1735754400],@[@0,@1735754400],@[@0,@1735722000]]){
   [v setShows24HourTime:[control[0] boolValue]];[v setDate:[NSDate dateWithTimeIntervalSince1970:[control[1] doubleValue]]];
   [v layoutSubtreeIfNeeded];[v displayIfNeeded];[CATransaction flush];
   [[NSRunLoop currentRunLoop]runUntilDate:[NSDate dateWithTimeIntervalSinceNow:0.35]];
   [v layoutSubtreeIfNeeded];[v displayIfNeeded];[CATransaction flush];
   [rows addObject:@{@"declaredSize":fontSize,@"width":width,@"hour24":control[0],@"syntheticEpoch":control[1],@"state":state(v)}];
  }
  [w close];
 }
 NSData *d=[NSJSONSerialization dataWithJSONObject:@{@"schema":@1,@"target":@"25F80 arm64",@"scope":@"Owned LoginUIKit view, synthetic dates and explicit or default font declaration; not live lock screen.",@"rows":rows} options:NSJSONWritingSortedKeys error:nil];
 if(!d)return 3;fwrite(d.bytes,1,d.length,stdout);
}return 0;}

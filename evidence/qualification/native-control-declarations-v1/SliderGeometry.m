#import <AppKit/AppKit.h>
#import <Foundation/Foundation.h>
#include <math.h>
static void out(NSDictionary *d){NSData *b=[NSJSONSerialization dataWithJSONObject:d options:NSJSONWritingSortedKeys error:nil];if(!b)abort();printf("%s\n",[[NSString alloc]initWithData:b encoding:NSUTF8StringEncoding].UTF8String);}
static NSArray *rect(NSRect r){return @[@(r.origin.x),@(r.origin.y),@(r.size.width),@(r.size.height)];}
int main(int argc,const char**argv){@autoreleasepool{
 BOOL held=argc>1&&strstr(argv[1],"held");BOOL dark=argc>1&&strstr(argv[1],"dark");
 NSApplication *app=NSApplication.sharedApplication;[app setActivationPolicy:NSApplicationActivationPolicyAccessory];
 NSWindow *w=[[NSWindow alloc]initWithContentRect:NSMakeRect(20,20,640,300) styleMask:NSWindowStyleMaskTitled backing:NSBackingStoreBuffered defer:NO];w.releasedWhenClosed=NO;w.appearance=[NSAppearance appearanceNamed:dark?NSAppearanceNameDarkAqua:NSAppearanceNameAqua];
 NSView *host=[[NSView alloc]initWithFrame:NSMakeRect(0,0,640,300)];w.contentView=host;
 out(@{@"kind":@"header",@"os":NSProcessInfo.processInfo.operatingSystemVersionString,@"held":@(held),@"dark":@(dark),@"scale":@(w.backingScaleFactor)});
 NSArray *sizes=held?@[@(NSControlSizeMini),@(NSControlSizeLarge)]:@[@(NSControlSizeSmall),@(NSControlSizeRegular)];
 NSArray *widths=held?@[@199,@263.5]:@[@237.5,@241];
 for(NSNumber *cs in sizes)for(NSNumber *width in widths)for(NSNumber *direction in @[@NO,@YES]){
  NSSlider *sl=[NSSlider sliderWithValue:0 minValue:0 maxValue:1 target:nil action:nil];sl.controlSize=cs.integerValue;sl.userInterfaceLayoutDirection=direction.boolValue?NSUserInterfaceLayoutDirectionRightToLeft:NSUserInterfaceLayoutDirectionLeftToRight;
  sl.frame=NSMakeRect(22,40,width.doubleValue,sl.fittingSize.height);[host addSubview:sl];[sl layoutSubtreeIfNeeded];
  NSSliderCell *c=(NSSliderCell *)sl.cell;
  sl.doubleValue=0;double travel=sl.bounds.size.width-[c knobRectFlipped:sl.isFlipped].size.width;
  NSMutableArray *values=[NSMutableArray arrayWithArray:@[@0,@0.13,@0.27,@0.51,@0.83,@1]];
  for(NSNumber *offset in @[@0.25,@17.25,@51.75]){
   double q=offset.doubleValue/travel;
   [values addObjectsFromArray:@[@(nextafter(q,0)),@(q),@(nextafter(q,1))]];
  }
  for(NSNumber *q in values){
   sl.doubleValue=q.doubleValue;[sl layoutSubtreeIfNeeded];
   out(@{@"kind":@"slider",@"size":cs,@"rtl":direction,@"input":q,@"value":@(sl.doubleValue),@"rect":rect(sl.bounds),@"knob":rect([c knobRectFlipped:sl.isFlipped]),@"bar":rect([c barRectFlipped:sl.isFlipped]),@"track":rect(c.trackRect),@"mounted":@(sl.window==w)});
  }
  [sl removeFromSuperview];
 }
 [w close];out(@{@"kind":@"done"});
}}

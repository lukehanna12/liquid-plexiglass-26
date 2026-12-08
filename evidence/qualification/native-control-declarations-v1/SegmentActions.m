#import <AppKit/AppKit.h>
#import <Foundation/Foundation.h>
static void out(NSDictionary *d){NSData *b=[NSJSONSerialization dataWithJSONObject:d options:NSJSONWritingSortedKeys error:nil];if(!b)abort();printf("%s\n",[[NSString alloc]initWithData:b encoding:NSUTF8StringEncoding].UTF8String);}
static NSArray *rect(NSRect r){return @[@(r.origin.x),@(r.origin.y),@(r.size.width),@(r.size.height)];}
@interface Receiver:NSObject
@property NSInteger actions;
-(void)action:(id)sender;
@end
@implementation Receiver
-(void)action:(id)sender{self.actions++;}
@end
int main(int argc,const char**argv){@autoreleasepool{
 BOOL held=argc>1&&strstr(argv[1],"held");BOOL dark=argc>1&&strstr(argv[1],"dark");
 NSApplication *app=NSApplication.sharedApplication;[app setActivationPolicy:NSApplicationActivationPolicyAccessory];
 NSWindow *w=[[NSWindow alloc]initWithContentRect:NSMakeRect(20,20,640,300) styleMask:NSWindowStyleMaskTitled backing:NSBackingStoreBuffered defer:NO];w.releasedWhenClosed=NO;w.appearance=[NSAppearance appearanceNamed:dark?NSAppearanceNameDarkAqua:NSAppearanceNameAqua];
 NSView *host=[[NSView alloc]initWithFrame:NSMakeRect(0,0,640,300)];w.contentView=host;
 Receiver *t=[Receiver new];
 out(@{@"kind":@"header",@"os":NSProcessInfo.processInfo.operatingSystemVersionString,@"held":@(held),@"dark":@(dark),@"scale":@(w.backingScaleFactor)});
 NSArray *sets=held?@[@[@37.5,@52.5,@74.5,@48.5,@66.5],@[@120.5]]:@[@[@68.5,@94.5],@[@31,@66,@45]];
 NSArray *sizes=held?@[@(NSControlSizeMini),@(NSControlSizeLarge)]:@[@(NSControlSizeSmall),@(NSControlSizeRegular)];
 for(NSNumber *cs in sizes)for(NSNumber *rtl in @[@NO,@YES])for(NSArray *widths in sets){
  NSMutableArray *labels=[NSMutableArray array];for(NSInteger i=0;i<widths.count;i++)[labels addObject:[NSString stringWithFormat:@"Item %ld",i]];
  NSSegmentedControl *s=[NSSegmentedControl segmentedControlWithLabels:labels trackingMode:NSSegmentSwitchTrackingSelectOne target:t action:@selector(action:)];
  s.controlSize=cs.integerValue;s.userInterfaceLayoutDirection=rtl.boolValue?NSUserInterfaceLayoutDirectionRightToLeft:NSUserInterfaceLayoutDirectionLeftToRight;
  for(NSInteger i=0;i<widths.count;i++)[s setWidth:[widths[i] doubleValue] forSegment:i];
  s.selectedSegment=0;if(widths.count>1)[s setEnabled:NO forSegment:1];
  NSSize f=s.fittingSize;s.frame=NSMakeRect(30,90,f.width,f.height);[host addSubview:s];[s layoutSubtreeIfNeeded];
  NSArray *groups=[s accessibilityChildren];id group=groups.firstObject;NSArray *children=[group accessibilityChildren];
  NSMutableArray *observed=[NSMutableArray array];for(id e in children){NSRect b=[s convertRect:[w convertRectFromScreen:[e accessibilityFrame]] fromView:nil];[observed addObject:@{@"label":[e accessibilityLabel]?:@"",@"rect":rect(b),@"value":[e accessibilityValue]?:NSNull.null,@"enabled":@([e isAccessibilityEnabled])}];}
  out(@{@"kind":@"layout",@"size":cs,@"rtl":rtl,@"widths":widths,@"rect":rect(s.bounds),@"items":observed,@"mounted":@(s.window==w)});
  for(NSNumber *enabled in @[@YES,@NO]){
   s.enabled=enabled;
   for(NSInteger i=0;i<children.count;i++){
    id e=children[i];NSInteger previous=s.selectedSegment,a=t.actions;
    BOOL supported=[e respondsToSelector:@selector(accessibilityPerformPress)];
    BOOL result=supported?[e accessibilityPerformPress]:NO;
    out(@{@"kind":@"axPress",@"size":cs,@"rtl":rtl,@"enabled":enabled,@"itemEnabled":@([s isEnabledForSegment:i]),@"input":@(i),@"previous":@(previous),@"selected":@(s.selectedSegment),@"actions":@(t.actions-a),@"supported":@(supported),@"result":@(result),@"count":@(widths.count)});
   }
  }
  [s removeFromSuperview];
 }
 [w close];out(@{@"kind":@"done"});
}}

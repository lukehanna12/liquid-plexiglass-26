#import <AppKit/AppKit.h>
#import <QuartzCore/QuartzCore.h>
#import <Metal/Metal.h>
static void out(NSDictionary *d){NSData *b=[NSJSONSerialization dataWithJSONObject:d options:NSJSONWritingSortedKeys error:nil];if(!b)abort();printf("%s\n",[[NSString alloc]initWithData:b encoding:NSUTF8StringEncoding].UTF8String);fflush(stdout);}
static NSArray *rect(NSRect r){return @[@(r.origin.x),@(r.origin.y),@(r.size.width),@(r.size.height)];}
static NSArray *size(NSSize r){return @[@(r.width),@(r.height)];}
static double measure(NSString *s,NSFont *f){return [s sizeWithAttributes:@{NSFontAttributeName:f}].width;}
@interface Receiver:NSObject
@property NSInteger actions;
@property NSInteger last;
-(void)action:(id)sender;
@end
@implementation Receiver
-(void)action:(id)sender{self.actions++;if([sender isKindOfClass:NSMenuItem.class])self.last=[sender tag];}
@end
static void mount(NSView *host,NSControl *c){c.frame=NSMakeRect(30,50,c.fittingSize.width,c.fittingSize.height);[host addSubview:c];[c layoutSubtreeIfNeeded];}
static NSArray *axItems(NSSegmentedControl *c,NSWindow *w){
 NSMutableArray *a=[NSMutableArray array];id group=[c accessibilityChildren].firstObject;
 for(id e in [group accessibilityChildren]){
  if(![e respondsToSelector:@selector(accessibilityFrame)])continue;
  NSRect r=[c convertRect:[w convertRectFromScreen:[e accessibilityFrame]] fromView:nil];
  [a addObject:@{@"rect":rect(r),@"label":[e accessibilityLabel]?:@"",@"value":[e accessibilityValue]?:NSNull.null}];
 }return a;
}
int main(int argc,const char **argv){@autoreleasepool{
 BOOL held=argc>1&&strstr(argv[1],"held"),dark=argc>1&&strstr(argv[1],"dark");
 NSApplication *app=NSApplication.sharedApplication;NSRunningApplication *previous=NSWorkspace.sharedWorkspace.frontmostApplication;[app setActivationPolicy:NSApplicationActivationPolicyRegular];[app finishLaunching];
 NSWindow *w=[[NSWindow alloc]initWithContentRect:NSMakeRect(100,140,600,350) styleMask:NSWindowStyleMaskTitled backing:NSBackingStoreBuffered defer:NO];w.releasedWhenClosed=NO;w.appearance=[NSAppearance appearanceNamed:dark?NSAppearanceNameDarkAqua:NSAppearanceNameAqua];NSView *host=[[NSView alloc]initWithFrame:NSMakeRect(0,0,600,350)];w.contentView=host;
 [w makeKeyAndOrderFront:nil];[app activateIgnoringOtherApps:YES];[[NSRunLoop currentRunLoop]runUntilDate:[NSDate dateWithTimeIntervalSinceNow:0.6]];[w makeKeyAndOrderFront:nil];
 out(@{@"kind":@"header",@"os":NSProcessInfo.processInfo.operatingSystemVersionString,@"device":MTLCreateSystemDefaultDevice().name,@"held":@(held),@"dark":@(dark),@"scale":@(w.backingScaleFactor),@"active":@(app.active),@"key":@(w.keyWindow),@"main":@(w.mainWindow),@"visible":@(w.visible)});
 if(!app.active||!w.keyWindow||!w.mainWindow||w.backingScaleFactor!=2){out(@{@"kind":@"rejected"});[w close];[previous activateWithOptions:0];return 0;}
 Receiver *t=[Receiver new];
 NSArray *labels=held?@[@"X",@"WWW",@"iiiiiiii",@"Wider item",@"Resume",@"A long label 789"]: @[@"A",@"III",@"One",@"Long title",@"12345",@"More text"];
 NSArray *sets=held?@[@[@"WWW",@"i"],@[@"X",@"Wider item",@"Resume",@"iiiiiiii"],@[@"A long label 789"]]:@[@[@"A",@"III",@"One"],@[@"Long title",@"12345"],@[@"More text"]];
 NSArray *sizes=@[@(NSControlSizeMini),@(NSControlSizeSmall),@(NSControlSizeRegular),@(NSControlSizeLarge)];
 for(NSNumber *cs in sizes)for(NSNumber *dir in @[@NO,@YES]){
  NSUserInterfaceLayoutDirection direction=dir.boolValue?NSUserInterfaceLayoutDirectionRightToLeft:NSUserInterfaceLayoutDirectionLeftToRight;
  for(NSString *label in labels){
   NSButton *b=[NSButton buttonWithTitle:label target:t action:@selector(action:)];b.bezelStyle=NSBezelStyleGlass;b.controlSize=cs.integerValue;b.userInterfaceLayoutDirection=direction;mount(host,b);
   NSFont *font=b.font;out(@{@"kind":@"button",@"label":label,@"size":cs,@"rtl":dir,@"font":font.fontName?:@"",@"point":@(font.pointSize),@"measure":@(measure(label,font)),@"controlFont":@([NSFont systemFontSizeForControlSize:cs.integerValue]),@"controlMeasure":@(measure(label,[NSFont systemFontOfSize:[NSFont systemFontSizeForControlSize:cs.integerValue]])),@"attributedMeasure":@(b.attributedTitle.size.width),@"cellFit":size(b.cell.cellSize),@"fit":size(b.fittingSize),@"mounted":@(b.window==w)});
   [b removeFromSuperview];
  }
  for(NSArray *ls in sets){
   NSSegmentedControl *s=[NSSegmentedControl segmentedControlWithLabels:ls trackingMode:NSSegmentSwitchTrackingSelectOne target:t action:@selector(action:)];s.controlSize=cs.integerValue;s.userInterfaceLayoutDirection=direction;
   s.selectedSegment=0;mount(host,s);NSFont *font=s.font;NSMutableArray *ms=[NSMutableArray array];for(NSString *l in ls)[ms addObject:@(measure(l,font))];
   out(@{@"kind":@"segment",@"labels":ls,@"size":cs,@"rtl":dir,@"font":font.fontName?:@"",@"point":@(font.pointSize),@"measure":ms,@"fit":size(s.fittingSize),@"items":axItems(s,w),@"bounds":rect(s.bounds),@"cellFit":size(s.cell.cellSize),@"mounted":@(s.window==w)});
   [s removeFromSuperview];
   for(NSNumber *pulls in @[@NO,@YES]){
    NSPopUpButton *p=[[NSPopUpButton alloc]initWithFrame:NSZeroRect pullsDown:pulls.boolValue];p.controlSize=cs.integerValue;p.userInterfaceLayoutDirection=direction;[p addItemsWithTitles:ls];[p selectItemAtIndex:0];mount(host,p);NSFont *font=p.font;NSMutableArray *ms=[NSMutableArray array];for(NSString *l in ls)[ms addObject:@(measure(l,font))];
    out(@{@"kind":@"popup",@"labels":ls,@"size":cs,@"rtl":dir,@"pulls":pulls,@"font":font.fontName?:@"",@"point":@(font.pointSize),@"measure":ms,@"fit":size(p.fittingSize),@"selected":@(p.indexOfSelectedItem),@"cellFit":size(p.cell.cellSize),@"mounted":@(p.window==w)});
    [p removeFromSuperview];
   }
  }
  NSSwitch *sw=[NSSwitch new];sw.controlSize=cs.integerValue;sw.userInterfaceLayoutDirection=direction;mount(host,sw);
  out(@{@"kind":@"switch",@"size":cs,@"rtl":dir,@"fit":size(sw.fittingSize),@"mounted":@(sw.window==w)});
  [sw removeFromSuperview];
 }
 [w orderOut:nil];[w close];[previous activateWithOptions:0];out(@{@"kind":@"done"});
}}

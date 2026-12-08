#import <AppKit/AppKit.h>
#import <QuartzCore/QuartzCore.h>
#import <Metal/Metal.h>
static void out(NSDictionary *d){NSData *b=[NSJSONSerialization dataWithJSONObject:d options:NSJSONWritingSortedKeys error:nil];if(!b)abort();printf("%s\n",[[NSString alloc]initWithData:b encoding:NSUTF8StringEncoding].UTF8String);fflush(stdout);}
static NSArray *rect(NSRect r){return @[@(r.origin.x),@(r.origin.y),@(r.size.width),@(r.size.height)];}
@interface Receiver:NSObject <NSMenuDelegate>
@property NSInteger actions;
@property NSInteger last;
@property NSInteger opened;
@property NSInteger closed;
-(void)action:(NSMenuItem*)sender;
@end
@implementation Receiver
-(void)action:(NSMenuItem*)sender{self.actions++;self.last=sender.tag;}
-(void)menuWillOpen:(NSMenu*)menu{self.opened++;}
-(void)menuDidClose:(NSMenu*)menu{self.closed++;}
@end
int main(int argc,const char**argv){@autoreleasepool{
 BOOL held=argc>1&&strstr(argv[1],"held"),dark=argc>1&&strstr(argv[1],"dark");
 NSApplication *app=NSApplication.sharedApplication;NSRunningApplication *previous=NSWorkspace.sharedWorkspace.frontmostApplication;[app setActivationPolicy:NSApplicationActivationPolicyRegular];[app finishLaunching];
 NSWindow *w=[[NSWindow alloc]initWithContentRect:NSMakeRect(100,140,600,350) styleMask:NSWindowStyleMaskTitled backing:NSBackingStoreBuffered defer:NO];w.releasedWhenClosed=NO;w.appearance=[NSAppearance appearanceNamed:dark?NSAppearanceNameDarkAqua:NSAppearanceNameAqua];
 NSView *host=[[NSView alloc]initWithFrame:NSMakeRect(0,0,600,350)];w.contentView=host;[w makeKeyAndOrderFront:nil];[app activateIgnoringOtherApps:YES];[[NSRunLoop currentRunLoop]runUntilDate:[NSDate dateWithTimeIntervalSinceNow:.6]];[w makeKeyAndOrderFront:nil];
 out(@{@"kind":@"header",@"os":NSProcessInfo.processInfo.operatingSystemVersionString,@"device":MTLCreateSystemDefaultDevice().name,@"held":@(held),@"dark":@(dark),@"scale":@(w.backingScaleFactor),@"active":@(app.active),@"key":@(w.keyWindow),@"main":@(w.mainWindow),@"visible":@(w.visible)});
 if(!app.active||!w.keyWindow||!w.mainWindow||w.backingScaleFactor!=2){out(@{@"kind":@"rejected"});[w close];[previous activateWithOptions:0];return 0;}
 for(NSNumber *rtl in @[@NO,@YES])for(NSNumber *cs in held?@[@(NSControlSizeMini),@(NSControlSizeLarge)]:@[@(NSControlSizeSmall),@(NSControlSizeRegular)]){
  Receiver *t=[Receiver new];
  NSArray *labels=held?@[@"Title",@"New item",@"Disabled long item",@"Another command"]: @[@"Choose",@"First",@"Disabled"];
  NSPopUpButton *p=[[NSPopUpButton alloc]initWithFrame:NSZeroRect pullsDown:YES];p.controlSize=cs.integerValue;p.userInterfaceLayoutDirection=rtl.boolValue?NSUserInterfaceLayoutDirectionRightToLeft:NSUserInterfaceLayoutDirectionLeftToRight;[p addItemsWithTitles:labels];p.menu.autoenablesItems=NO;p.menu.delegate=t;
  // First item is the pull-down display title, not a command.
  [p itemAtIndex:0].enabled=NO;
  for(NSInteger i=1;i<labels.count;i++){NSMenuItem *item=[p itemAtIndex:i];item.target=t;item.action=@selector(action:);item.tag=i;item.enabled=i!=2;item.keyEquivalent=[NSString stringWithFormat:@"%ld",(long)i];item.keyEquivalentModifierMask=NSEventModifierFlagCommand;}
  [p selectItemAtIndex:0];p.frame=NSMakeRect(80,220,p.fittingSize.width,p.fittingSize.height);[host addSubview:p];[p layoutSubtreeIfNeeded];
  for(NSNumber *en in @[@YES,@NO]){
   p.enabled=en.boolValue;
   for(NSInteger i=1;i<labels.count;i++){
    NSInteger a=t.actions,b=p.indexOfSelectedItem;
    NSString *ch=[NSString stringWithFormat:@"%ld",(long)i];
    NSEvent *e=[NSEvent keyEventWithType:NSEventTypeKeyDown location:NSZeroPoint modifierFlags:NSEventModifierFlagCommand timestamp:NSProcessInfo.processInfo.systemUptime windowNumber:w.windowNumber context:nil characters:ch charactersIgnoringModifiers:ch isARepeat:NO keyCode:0];
    BOOL consumed=[p.menu performKeyEquivalent:e];
    out(@{@"kind":@"directKey",@"rtl":rtl,@"size":cs,@"enabled":en,@"itemEnabled":@([p itemAtIndex:i].enabled),@"input":@(i),@"count":@(labels.count-1),@"before":@(b),@"after":@(p.indexOfSelectedItem),@"actions":@(t.actions-a),@"last":@(t.last),@"consumed":@(consumed),@"active":@(app.active),@"key":@(w.keyWindow)});
   }
  }
  p.enabled=YES;NSInteger a=t.actions,opened=t.opened,closed=t.closed,b=p.indexOfSelectedItem;
  __block BOOL captured=NO;
  NSTimer *timer=[NSTimer timerWithTimeInterval:.20 repeats:NO block:^(NSTimer *timer){
   for(NSWindow *mw in app.windows)if(mw.visible&&[NSStringFromClass(mw.class) isEqual:@"NSPopupMenuWindow"]){captured=YES;out(@{@"kind":@"popup",@"rtl":rtl,@"size":cs,@"count":@(labels.count-1),@"button":rect([w convertRectToScreen:[p convertRect:p.bounds toView:nil]]),@"frame":rect(mw.frame),@"screen":rect(w.screen.visibleFrame),@"active":@(app.active),@"key":@(w.keyWindow),@"scale":@(mw.backingScaleFactor),@"opened":@(t.opened-opened),@"actions":@(t.actions-a)});}
   [p.menu cancelTracking];
  }];
  [NSRunLoop.mainRunLoop addTimer:timer forMode:NSEventTrackingRunLoopMode];[NSRunLoop.mainRunLoop addTimer:timer forMode:NSDefaultRunLoopMode];
  [p.menu popUpMenuPositioningItem:nil atLocation:NSMakePoint(0,0) inView:p];[timer invalidate];
  out(@{@"kind":@"cancel",@"rtl":rtl,@"size":cs,@"count":@(labels.count-1),@"captured":@(captured),@"opened":@(t.opened-opened),@"closed":@(t.closed-closed),@"before":@(b),@"after":@(p.indexOfSelectedItem),@"actions":@(t.actions-a),@"active":@(app.active),@"key":@(w.keyWindow)});
  [p removeFromSuperview];
 }
 [w orderOut:nil];[w close];[previous activateWithOptions:0];out(@{@"kind":@"done"});
}}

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
 NSRect screen=w.screen.visibleFrame;
 for(NSNumber *rtl in @[@NO,@YES])for(NSNumber *xfrac in held?@[@0.03,@0.43,@0.97]:@[@0.01,@0.5,@0.99])for(NSNumber *yfrac in held?@[@0.03,@0.73,@0.96]:@[@0.01,@0.5,@0.99]){
  Receiver *t=[Receiver new];NSPopUpButton *p=[[NSPopUpButton alloc]initWithFrame:NSZeroRect pullsDown:YES];
  p.userInterfaceLayoutDirection=rtl.boolValue?NSUserInterfaceLayoutDirectionRightToLeft:NSUserInterfaceLayoutDirectionLeftToRight;
  [p addItemsWithTitles:held?@[@"Title",@"Short",@"Wider choice 987",@"Third"]:@[@"Choose",@"First",@"Second"]];
  p.menu.autoenablesItems=NO;p.menu.delegate=t;[p selectItemAtIndex:0];
  p.frame=NSMakeRect(25,50,p.fittingSize.width,p.fittingSize.height);[host addSubview:p];[p layoutSubtreeIfNeeded];
  double anchorX=screen.origin.x+xfrac.doubleValue*screen.size.width,anchorY=screen.origin.y+yfrac.doubleValue*screen.size.height;
  NSRect content=[w contentRectForFrameRect:w.frame];NSPoint offset=[p convertPoint:NSZeroPoint toView:nil];
  content.origin=NSMakePoint(anchorX-offset.x,anchorY-offset.y);[w setFrame:[w frameRectForContentRect:content] display:YES];
  __block BOOL captured=NO;
  NSTimer *timer=[NSTimer timerWithTimeInterval:.15 repeats:NO block:^(NSTimer *timer){
   for(NSWindow *mw in app.windows)if(mw.visible&&[NSStringFromClass(mw.class) isEqual:@"NSPopupMenuWindow"]){captured=YES;out(@{@"kind":@"placement",@"rtl":rtl,@"count":@(p.numberOfItems-1),@"requested":[NSArray arrayWithObjects:xfrac,yfrac,nil],@"button":rect([w convertRectToScreen:[p convertRect:p.bounds toView:nil]]),@"frame":rect(mw.frame),@"screen":rect(w.screen.visibleFrame),@"active":@(app.active),@"key":@(w.keyWindow),@"scale":@(mw.backingScaleFactor),@"opened":@(t.opened)});}
   [p.menu cancelTracking];
  }];
  [NSRunLoop.mainRunLoop addTimer:timer forMode:NSEventTrackingRunLoopMode];[NSRunLoop.mainRunLoop addTimer:timer forMode:NSDefaultRunLoopMode];
  [p.menu popUpMenuPositioningItem:nil atLocation:NSMakePoint(0,0) inView:p];[timer invalidate];
  out(@{@"kind":@"cancel",@"captured":@(captured),@"opened":@(t.opened),@"closed":@(t.closed),@"actions":@(t.actions)});
  [p removeFromSuperview];
 }
 [w orderOut:nil];[w close];[previous activateWithOptions:0];out(@{@"kind":@"done"});
}}

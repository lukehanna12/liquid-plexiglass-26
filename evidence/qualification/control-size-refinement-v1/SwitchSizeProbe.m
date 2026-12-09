#import <AppKit/AppKit.h>
#import <QuartzCore/QuartzCore.h>
static NSArray *rect(CGRect r){return @[@(r.origin.x),@(r.origin.y),@(r.size.width),@(r.size.height)];}
static void walk(CALayer *l,NSString *path,NSMutableArray *out){
 if(!l)return;
 [out addObject:@{@"path":path,@"class":NSStringFromClass(l.class),@"bounds":rect(l.bounds),@"frame":rect(l.frame),@"radius":@(l.cornerRadius),@"opacity":@(l.opacity)}];
 NSUInteger i=0;for(CALayer *c in l.sublayers)walk(c,[path stringByAppendingFormat:@"/%lu",(unsigned long)i++],out);
}
int main(){@autoreleasepool{
 NSApplication *app=NSApplication.sharedApplication;[app setActivationPolicy:NSApplicationActivationPolicyRegular];[app finishLaunching];
 NSWindow *w=[[NSWindow alloc]initWithContentRect:NSMakeRect(100,150,360,220) styleMask:NSWindowStyleMaskTitled backing:NSBackingStoreBuffered defer:NO];w.releasedWhenClosed=NO;
 NSView *host=[[NSView alloc]initWithFrame:NSMakeRect(0,0,360,220)];host.wantsLayer=YES;w.contentView=host;
 [w makeKeyAndOrderFront:nil];[app activateIgnoringOtherApps:YES];[NSRunLoop.currentRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:.5]];
 NSMutableArray *rows=[NSMutableArray array];
 for(NSString *scheme in @[NSAppearanceNameDarkAqua,NSAppearanceNameAqua]){w.appearance=[NSAppearance appearanceNamed:scheme];
 for(NSNumber *size in @[@(NSControlSizeRegular),@(NSControlSizeSmall),@(NSControlSizeMini),@(NSControlSizeLarge)])for(NSNumber *dir in @[@0,@1])for(NSNumber *on in @[@0,@1]){
 NSSwitch *s=[NSSwitch new];s.controlSize=size.integerValue;s.userInterfaceLayoutDirection=dir.boolValue?NSUserInterfaceLayoutDirectionRightToLeft:NSUserInterfaceLayoutDirectionLeftToRight;s.state=on.integerValue;s.frame=NSMakeRect(120,100,s.fittingSize.width,s.fittingSize.height);[host addSubview:s];[s layoutSubtreeIfNeeded];[w displayIfNeeded];[CATransaction flush];[NSRunLoop.currentRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:.07]];
 NSMutableArray *graph=[NSMutableArray array];walk(s.layer,@"0",graph);
 [rows addObject:@{@"scheme":scheme,@"size":size,@"rtl":dir,@"on":on,@"bounds":rect(s.bounds),@"active":@(app.isActive),@"key":@(w.isKeyWindow),@"graph":graph}];[s removeFromSuperview];
 }}
 NSData *data=[NSJSONSerialization dataWithJSONObject:rows options:NSJSONWritingPrettyPrinted|NSJSONWritingSortedKeys error:nil];fwrite(data.bytes,1,data.length,stdout);[w orderOut:nil];
}}

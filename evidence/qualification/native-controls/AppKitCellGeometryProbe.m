#import <AppKit/AppKit.h>
int main(int argc,const char *argv[]){@autoreleasepool{
 NSApplication *app=NSApplication.sharedApplication;[app setActivationPolicy:NSApplicationActivationPolicyRegular];[app finishLaunching];
 NSWindow *win=[[NSWindow alloc]initWithContentRect:NSMakeRect(100,100,340,180) styleMask:NSWindowStyleMaskTitled backing:NSBackingStoreBuffered defer:NO];
 win.releasedWhenClosed=NO;NSSlider *s=[NSSlider sliderWithValue:.25 minValue:0 maxValue:1 target:nil action:NULL];s.frame=NSMakeRect(50,82,240,16);s.continuous=YES;[win.contentView addSubview:s];[win makeKeyAndOrderFront:nil];[app activateIgnoringOtherApps:YES];
 NSMutableArray *runs=[NSMutableArray array];
 for(NSString *scheme in @[@"NSAppearanceNameDarkAqua",@"NSAppearanceNameAqua"]){win.appearance=[NSAppearance appearanceNamed:scheme];[NSRunLoop.currentRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:.4]];
  for(NSNumber *offset in @[@0,@4]){
   s.doubleValue=.25;[s displayIfNeeded];[NSRunLoop.currentRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:.08]];
   NSSliderCell *cell=(NSSliderCell *)s.cell;
   NSRect k=[cell knobRectFlipped:s.isFlipped];NSPoint p=NSMakePoint(NSMidX(k)+offset.doubleValue,NSMidY(k)),prev=p;BOOL start=[cell startTrackingAt:p inView:s];
   NSMutableArray *geometry=[NSMutableArray array];
   void (^sample)(NSString *,double)=^(NSString *stage,double t){[s displayIfNeeded];NSRect b=[cell knobRectFlipped:s.isFlipped];[geometry addObject:@{@"stage":stage,@"elapsed":@(t),@"value":@(s.doubleValue),@"knob":@[@(b.origin.x),@(b.origin.y),@(b.size.width),@(b.size.height)]}];};
   sample(@"down",0);
   double time=0;
   for(NSNumber *dt in @[@.01,@.02,@.03,@.06,@.12,@.24]){[NSRunLoop.currentRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:dt.doubleValue]];time+=dt.doubleValue;sample(@"down",time);}
   NSMutableArray *obs=[NSMutableArray arrayWithObject:@{@"x":@(p.x),@"value":@(s.doubleValue),@"start":@(start)}];
   for(NSNumber *delta in @[@30,@90,@250,@(-40)]){
    NSPoint q=NSMakePoint(p.x+delta.doubleValue,p.y);BOOL result=[cell continueTracking:prev at:q inView:s];
    [obs addObject:@{@"x":@(q.x),@"value":@(s.doubleValue),@"continue":@(result)}];prev=q;sample(@"move",0);
   }
   [cell stopTracking:prev at:prev inView:s mouseIsUp:YES];sample(@"up",0);time=0;for(NSNumber *dt in @[@.01,@.02,@.03,@.06,@.12,@.24]){[NSRunLoop.currentRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:dt.doubleValue]];time+=dt.doubleValue;sample(@"up",time);}
   [runs addObject:@{@"scheme":scheme,@"offset":offset,@"observations":obs,@"geometry":geometry,@"final":@(s.doubleValue),@"active":@(app.isActive),@"key":@(win.isKeyWindow)}];
  }
 }
 NSData *d=[NSJSONSerialization dataWithJSONObject:runs options:NSJSONWritingPrettyPrinted|NSJSONWritingSortedKeys error:nil];[d writeToFile:[NSString stringWithUTF8String:argv[1]] atomically:YES];[win orderOut:nil];return 0;
}}

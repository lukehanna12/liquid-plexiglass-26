// Finite AppKit popup menu glass filter observation, no screen or image capture.
#import <AppKit/AppKit.h>
#import <QuartzCore/QuartzCore.h>
#import <Metal/Metal.h>
static CALayer *find(CALayer *l, NSString *type) {
 for(id f in l.filters?:@[])if([[f valueForKey:@"type"] isEqual:type])return l;
 for(CALayer *c in l.sublayers){CALayer *r=find(c,type);if(r)return r;}return nil;
}
static CALayer *sdf(CALayer *l){if([NSStringFromClass(l.class) isEqual:@"CASDFElementLayer"])return l;for(CALayer *c in l.sublayers){CALayer *r=sdf(c);if(r)return r;}return nil;}
static void inspect(void){
 for(NSWindow *w in NSApp.windows)if(w.isVisible&&[NSStringFromClass(w.class) isEqual:@"NSPopupMenuWindow"]){
 NSView *root=w.contentView;while(root.superview)root=root.superview;
 CALayer *b=find(root.layer,@"glassBackground"),*s=sdf(root.layer),*sel=find(root.layer,@"gaussianBlur");if(!b||!s){puts("MISSING");continue;}
 id f=b.filters.firstObject;
 printf("MENU %.17g %.17g %.17g %.17g active=%d\n",b.bounds.size.width,b.bounds.size.height,s.cornerRadius,[[b valueForKey:@"scale"] doubleValue],NSApp.active);
 for(NSString *key in [[f valueForKey:@"inputKeys"] sortedArrayUsingSelector:@selector(compare:)]){id v=[f valueForKey:key];if([v isKindOfClass:NSNumber.class])printf("%s %.17g\n",key.UTF8String,[v doubleValue]);else if(!v)printf("%s null\n",key.UTF8String);else if(CFGetTypeID((__bridge CFTypeRef)v)==CGColorGetTypeID()){CGColorRef c=(__bridge CGColorRef)v;printf("%s color",key.UTF8String);for(size_t i=0;i<CGColorGetNumberOfComponents(c);i++)printf(" %.17g",CGColorGetComponents(c)[i]);puts("");}}
 if(sel){printf("ROW %.17g %.17g %.17g %.17g\n",sel.bounds.size.width,sel.bounds.size.height,sel.cornerRadius,[[sel valueForKey:@"scale"] doubleValue]);for(id f in sel.filters){NSString *t=[f valueForKey:@"type"];if([t isEqual:@"gaussianBlur"])printf("ROW_BLUR %.17g\n",[[f valueForKey:@"inputRadius"] doubleValue]);if([t isEqual:@"colorMonochrome"]){id v=[f valueForKey:@"inputColor"];if(v&&CFGetTypeID((__bridge CFTypeRef)v)==CGColorGetTypeID()){CGColorRef c=(__bridge CGColorRef)v;printf("ROW_COLOR");for(size_t i=0;i<CGColorGetNumberOfComponents(c);i++)printf(" %.17g",CGColorGetComponents(c)[i]);puts("");}}}}
 }fflush(stdout);}
int main(int argc,const char **argv){@autoreleasepool{freopen(argv[argc-1],"w",stdout);NSApplication *app=NSApplication.sharedApplication;[app setActivationPolicy:NSApplicationActivationPolicyRegular];[app finishLaunching];printf("GPU %s\n",MTLCreateSystemDefaultDevice().name.UTF8String);
 NSWindow *w=[[NSWindow alloc]initWithContentRect:NSMakeRect(100,100,480,450) styleMask:NSWindowStyleMaskTitled backing:NSBackingStoreBuffered defer:NO];w.releasedWhenClosed=NO;NSView *content=[[NSView alloc]initWithFrame:NSMakeRect(0,0,480,450)];w.contentView=content;NSPopUpButton *button=[[NSPopUpButton alloc]initWithFrame:NSMakeRect(80,270,180,32) pullsDown:NO];[content addSubview:button];[w orderFront:nil];
 [app activateIgnoringOtherApps:YES];[w makeKeyAndOrderFront:nil];
 for(NSString *scheme in @[@"NSAppearanceNameAqua",@"NSAppearanceNameDarkAqua"])for(NSNumber *count in @[@1,@5,@6,@7,@12]){w.appearance=[NSAppearance appearanceNamed:scheme];[button removeAllItems];for(int i=0;i<count.intValue;i++)[button addItemWithTitle:count.intValue>=6?[NSString stringWithFormat:@"A wider option number %d",i]:[NSString stringWithFormat:@"Choice %d",i]];[button selectItemAtIndex:MIN(1,count.intValue-1)];NSMenu *menu=button.menu;printf("CASE %s %d\n",scheme.UTF8String,count.intValue);NSTimer *t=[NSTimer timerWithTimeInterval:.25 repeats:NO block:^(NSTimer *timer){inspect();[menu cancelTracking];}];[[NSRunLoop mainRunLoop]addTimer:t forMode:NSEventTrackingRunLoopMode];[[NSRunLoop mainRunLoop]addTimer:t forMode:NSDefaultRunLoopMode];[menu popUpMenuPositioningItem:[menu itemAtIndex:MIN(1,count.intValue-1)] atLocation:NSMakePoint(0,16) inView:button];[t invalidate];}
 [w orderOut:nil];[w close];}return 0;}

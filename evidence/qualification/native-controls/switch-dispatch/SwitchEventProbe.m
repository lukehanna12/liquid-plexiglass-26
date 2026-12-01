#import <AppKit/AppKit.h>
#import <objc/message.h>
@interface Counter : NSObject
@property NSInteger count;
-(void)changed:(id)sender;
@end
@implementation Counter
-(void)changed:(id)sender { self.count++; }
@end
static SEL sel(const char *s){return sel_registerName(s);}
static NSInteger readState(NSSwitch *s){return ((NSInteger(*)(id,SEL))objc_msgSend)(s,sel("_presentationState"));}
static void initialize(NSSwitch *s,NSPoint p){((void(*)(id,SEL,NSPoint))objc_msgSend)(s,sel("_initializeTrackingStateForInitialPoint:"),p);}
static void update(NSSwitch *s,NSPoint p,BOOL end){((void(*)(id,SEL,NSPoint,BOOL,BOOL))objc_msgSend)(s,sel("_updateStateForDragAtPoint:isFinished:isDirectTouch:"),p,end,NO);}
int main(){@autoreleasepool{
[NSApplication sharedApplication];
NSWindow *w=[[NSWindow alloc]initWithContentRect:NSMakeRect(0,0,200,100) styleMask:NSWindowStyleMaskTitled backing:NSBackingStoreBuffered defer:NO];
for(int continuous=0;continuous<2;continuous++)for(int rtl=0;rtl<2;rtl++)for(int initial=0;initial<2;initial++)for(int start=9;start<=45;start+=36)for(int pattern=0;pattern<6;pattern++){
 NSSwitch *s=[[NSSwitch alloc]initWithFrame:NSMakeRect(0,0,54,24)];NSView *host=[[NSView alloc]initWithFrame:NSMakeRect(0,0,200,100)];w.contentView=host;[host addSubview:s];s.userInterfaceLayoutDirection=rtl?NSUserInterfaceLayoutDirectionRightToLeft:NSUserInterfaceLayoutDirectionLeftToRight;s.state=initial;s.continuous=continuous;Counter *counter=[Counter new];s.target=counter;s.action=@selector(changed:);
 NSRect r=((NSRect(*)(id,SEL))objc_msgSend)(s,sel("_trackRect"));
 BOOL solar=((BOOL(*)(id,SEL))objc_msgSend)(s,sel("_hasSolariumAppearance"));
 NSPoint a=NSMakePoint(r.origin.x+start,r.origin.y+12);initialize(s,a);
 s.highlighted=YES;
 printf("%d %d %d %d %d %.17g %.17g %.17g %.17g %d",continuous,rtl,initial,start,pattern,r.origin.x,r.origin.y,r.size.width,r.size.height,solar);
 NSPoint points[6][3]={{{start,12},{start,12},{start,12}},{{50,12},{start,12},{start,12}},{{4,12},{start,12},{start,12}},{{start,40},{start,40},{start,40}},{{-8,40},{60,40},{60,40}},{{60,12},{-8,12},{-8,12}}};
 for(int i=0;i<3;i++){NSPoint p=points[pattern][i];p.x+=r.origin.x;p.y+=r.origin.y;update(s,p,i==2);printf(" %.17g %.17g %ld %ld %d %ld",p.x,p.y,(long)s.state,(long)readState(s),s.highlighted,(long)counter.count);}
 printf("\n");
 }
}}

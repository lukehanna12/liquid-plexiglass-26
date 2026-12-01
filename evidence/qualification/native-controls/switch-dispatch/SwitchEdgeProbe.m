#import <AppKit/AppKit.h>
#import <objc/message.h>
int main(){@autoreleasepool{
 [NSApplication sharedApplication];
 for(int rtl=0;rtl<2;rtl++)for(int i=0;i<2;i++)for(int j=0;j<4;j++)for(int k=0;k<4;k++){
 NSSwitch *s=[[NSSwitch alloc]initWithFrame:NSMakeRect(0,0,54,24)];
 s.state=i;s.userInterfaceLayoutDirection=rtl?NSUserInterfaceLayoutDirectionRightToLeft:NSUserInterfaceLayoutDirectionLeftToRight;
 NSRect r=((NSRect(*)(id,SEL))objc_msgSend)(s,sel_registerName("_trackRect"));
 NSPoint start=NSMakePoint(r.origin.x+27,r.origin.y+12);
 ((void(*)(id,SEL,NSPoint))objc_msgSend)(s,sel_registerName("_initializeTrackingStateForInitialPoint:"),start);
 double xs[]={r.origin.x-0.001,r.origin.x,r.origin.x+r.size.width,r.origin.x+r.size.width+0.001},ys[]={r.origin.y-0.001,r.origin.y,r.origin.y+r.size.height,r.origin.y+r.size.height+0.001};
 NSPoint p=NSMakePoint(xs[j],ys[k]);
 BOOL inside=((BOOL(*)(id,SEL,NSPoint))objc_msgSend)(s,sel_registerName("_shouldToggleForEndTrackingAtPoint:"),p);
 printf("%d %d %.17g %.17g %.17g %.17g %.17g %.17g %d\n",rtl,i,r.origin.x,r.origin.y,r.size.width,r.size.height,p.x,p.y,inside);
 }
}}

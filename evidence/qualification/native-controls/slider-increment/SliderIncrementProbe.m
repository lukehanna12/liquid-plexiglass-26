#import <AppKit/AppKit.h>
#import <objc/message.h>
@interface Counter : NSObject
@property NSInteger count;
-(void)changed:(id)sender;
@end
@implementation Counter
-(void)changed:(id)sender{self.count++;}
@end
int main(){@autoreleasepool{
 [NSApplication sharedApplication];
 NSWindow *win=[[NSWindow alloc]initWithContentRect:NSMakeRect(0,0,340,180) styleMask:NSWindowStyleMaskTitled backing:NSBackingStoreBuffered defer:NO];
 for(int incIndex=0;incIndex<9;incIndex++)for(int rtl=0;rtl<2;rtl++)for(int count=0;count<=9;count++)for(int k=0;k<4;k++)for(int j=0;j<=4;j++){@autoreleasepool{
  NSSlider *s=[NSSlider sliderWithValue:0.25 minValue:0 maxValue:1 target:nil action:NULL];
  s.frame=NSMakeRect(50,82,240,16);[win.contentView addSubview:s];
  s.userInterfaceLayoutDirection=rtl?NSUserInterfaceLayoutDirectionRightToLeft:NSUserInterfaceLayoutDirectionLeftToRight;
  s.numberOfTickMarks=count;s.allowsTickMarkValuesOnly=count>1;
  s.altIncrementValue=(double[]){0,.01,.02,.3,1.5,-.1,1.,1.0000000000000002,0.9999999999999999}[incIndex];s.doubleValue=j*.25;
  double before=s.doubleValue;
  Counter *counter=[Counter new];s.target=counter;s.action=@selector(changed:);
  const char *names[]={"moveLeft:","moveRight:","moveUp:","moveDown:"};
  double inc=((double(*)(id,SEL))objc_msgSend)(s,sel_registerName("incrementValue"));
  ((void(*)(id,SEL,id))objc_msgSend)(s,sel_registerName(names[k]),nil);
  printf("%d %d %d %d %.17g %.17g %.17g %ld\n",incIndex,rtl,count,k,before,inc,s.doubleValue,(long)counter.count);
  [s removeFromSuperview];
 }}
}}

#import <AppKit/AppKit.h>
int main(){@autoreleasepool{
 [NSApplication sharedApplication];
 for(int rtl=0;rtl<2;rtl++)for(int count=2;count<=64;count++){
 NSSlider *s=[NSSlider sliderWithValue:0.25 minValue:0 maxValue:1 target:nil action:NULL];
 s.frame=NSMakeRect(0,0,240,16);s.userInterfaceLayoutDirection=rtl?NSUserInterfaceLayoutDirectionRightToLeft:NSUserInterfaceLayoutDirectionLeftToRight;
 s.numberOfTickMarks=count;s.allowsTickMarkValuesOnly=YES;
 NSSliderCell *c=(NSSliderCell*)s.cell;
 for(int j=0;j<count-1;j++){
 double v=(j+.5)/(count-1);
 for(int i=-1;i<=1;i++){
 double x=i<0?nextafter(v,-INFINITY):i>0?nextafter(v,INFINITY):v;
 printf("closest %d %d %.17g %.17g\n",rtl,count,x,[s closestTickMarkValueToValue:x]);
 s.doubleValue=x;printf("set %d %d %.17g %.17g\n",rtl,count,x,s.doubleValue);
 }
 }
 for(int j=0;j<=32;j++){
 double v=j/32.;s.doubleValue=v;printf("set %d %d %.17g %.17g\n",rtl,count,v,s.doubleValue);
 }

 }
}}

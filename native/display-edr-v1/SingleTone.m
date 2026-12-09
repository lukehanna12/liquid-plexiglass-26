#import <CoreGraphics/CoreGraphics.h>
#import <Foundation/Foundation.h>
int main(void) {
 @autoreleasepool {
   float v[4]={0};CGColorSpaceRef cs=CGColorSpaceCreateWithName(kCGColorSpaceExtendedLinearSRGB);
   CGContextRef ctx=CGBitmapContextCreate(v,1,1,32,16,cs,kCGBitmapFloatComponents|kCGImageAlphaPremultipliedLast|kCGBitmapByteOrder32Host);
   CGContextSetEDRTargetHeadroom(ctx,1);
   CGColorRef color=CGColorCreateWithContentHeadroom(4,cs,2,3,4,1);
   CGContextSetBlendMode(ctx,kCGBlendModeCopy);CGContextSetFillColorWithColor(ctx,color);CGContextFillRect(ctx,CGRectMake(0,0,1,1));CGContextFlush(ctx);
   printf("%.9g %.9g %.9g %.9g\n",v[0],v[1],v[2],v[3]);
   CGColorRelease(color);CGContextRelease(ctx);CGColorSpaceRelease(cs);
 }
 return 0;
}

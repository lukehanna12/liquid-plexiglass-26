#import <Foundation/Foundation.h>
#import <CoreGraphics/CoreGraphics.h>
#import <Metal/Metal.h>
#import <simd/simd.h>
#import <sys/sysctl.h>
static const simd_float4 palettes[2][8]={
 {{.125,.5,1,1},{1,1.5,2,1},{2,3,4,1},{-.25,.5,2,1},{.125,.75,1.5,.5},{.5,1,2,.5},{.25,.5,1,.25},{0,0,0,0}},
 {{.0625,.625,1.25,1},{.75,2.5,3.5,1},{.125,4,1.5,1},{-.5,1.25,.125,1},{.25,.625,2.75,.75},{1.25,2.25,3.25,.25},{.5,.125,1.5,.125},{0,0,0,0}}
};
int main(){@autoreleasepool{
 char build[32]={0};size_t n=sizeof(build);sysctlbyname("kern.osversion",build,&n,NULL,0);NSCAssert(strcmp(build,"25F80")==0,@"build");NSCAssert([MTLCreateSystemDefaultDevice().name isEqualToString:@"Apple M2"],@"device");
 CGColorSpaceRef sr=CGColorSpaceCreateWithName(kCGColorSpaceExtendedLinearSRGB),p3=CGColorSpaceCreateWithName(kCGColorSpaceExtendedLinearDisplayP3);
 for(int seed=0;seed<2;seed++)for(int i=0;i<8;i++)for(int tag=2;tag<=4;tag+=2)for(int source=0;source<3;source++)for(int bits=16;bits<=32;bits+=16){
   simd_float4 v=palettes[seed][i];CGColorRef c=CGColorCreateWithContentHeadroom(tag,sr,v[0],v[1],v[2],v[3]);
   CGColorRef converted=CGColorCreateCopyByMatchingToColorSpace(p3,kCGRenderingIntentDefault,c,NULL);
   const CGFloat*q=CGColorGetComponents(converted);
   CGColorRef retag=CGColorCreateWithContentHeadroom(tag,p3,q[0],q[1],q[2],q[3]);
   uint32_t raw[4]={0};CGContextRef ctx=CGBitmapContextCreate(raw,1,1,bits,bits/2,p3,kCGBitmapFloatComponents|kCGImageAlphaPremultipliedLast|(bits==16?kCGBitmapByteOrder16Host:kCGBitmapByteOrder32Host));
   if(!ctx){puts("{\"unavailable\":true}");CGColorRelease(c);CGColorRelease(converted);CGColorRelease(retag);continue;}
   BOOL ok=CGContextSetEDRTargetHeadroom(ctx,1);NSCAssert(ok&&CGContextGetEDRTargetHeadroom(ctx)==1,@"headroom");
   CGColorRef used=source==0?c:source==1?converted:retag;CGContextSetBlendMode(ctx,kCGBlendModeCopy);CGContextSetFillColorWithColor(ctx,used);CGContextFillRect(ctx,CGRectMake(0,0,1,1));CGContextFlush(ctx);
   uint16_t*h=(uint16_t*)raw;NSArray*w=bits==16?@[@(h[0]),@(h[1]),@(h[2]),@(h[3])]:@[@(raw[0]),@(raw[1]),@(raw[2]),@(raw[3])];
   NSDictionary*r=@{@"seed":@(seed),@"index":@(i),@"tag":@(tag),@"source":@(source),@"bits":@(bits),@"actualTag":@(CGColorGetContentHeadroom(used)),@"words":w};
   NSData*b=[NSJSONSerialization dataWithJSONObject:r options:NSJSONWritingSortedKeys error:nil];puts([[NSString alloc]initWithData:b encoding:NSUTF8StringEncoding].UTF8String);
   CGContextRelease(ctx);CGColorRelease(c);CGColorRelease(converted);CGColorRelease(retag);
 }
 CGColorSpaceRelease(sr);CGColorSpaceRelease(p3);return 0;
}}

#import <AppKit/AppKit.h>
#import <CoreGraphics/CoreGraphics.h>
#import <Foundation/Foundation.h>
#import <Metal/Metal.h>
#import <simd/simd.h>
#import <sys/sysctl.h>
static const simd_float4 palettes[2][8]={
 {{0.125,0.5,1,1},{1,1.5,2,1},{2,3,4,1},{-0.25,0.5,2,1},{0.125,0.75,1.5,0.5},{0.5,1,2,0.5},{0.25,0.5,1,0.25},{0,0,0,0}},
 {{0.0625,0.625,1.25,1},{0.75,2.5,3.5,1},{0.125,4,1.5,1},{-0.5,1.25,0.125,1},{0.25,0.625,2.75,0.75},{1.25,2.25,3.25,0.25},{0.5,0.125,1.5,0.125},{0,0,0,0}}
};
__attribute__((noinline,optnone)) void caseMarker(int i){__asm__ volatile(""::"r"(i):"memory");}
int main(int argc,char **argv){
 @autoreleasepool {
  NSCAssert(argc==2,@"seed");int seed=atoi(argv[1]);NSCAssert(seed==0||seed==1,@"seed");
  char build[32]={0};size_t n=sizeof(build);sysctlbyname("kern.osversion",build,&n,NULL,0);NSCAssert(strcmp(build,"25F80")==0,@"build");
  NSCAssert([MTLCreateSystemDefaultDevice().name isEqualToString:@"Apple M2"],@"target");
  CGColorSpaceRef cs=CGColorSpaceCreateWithName(kCGColorSpaceExtendedLinearSRGB);
  for(int p=0;p<2;p++){
   CGColorSpaceRef dst=CGColorSpaceCreateWithName(p==0?kCGColorSpaceExtendedLinearSRGB:kCGColorSpaceExtendedLinearDisplayP3);
   for(int j=0;j<8;j++)for(float tag=0;tag<=4;tag++)for(int di=0;di<8;di++){
    float target=((float[]){-1,0,.5,1,1.0490882396697998f,2,3,4})[di];
    simd_float4 s=palettes[seed][j];float vals[4]={0};
    CGContextRef c=CGBitmapContextCreate(vals,1,1,32,16,dst,kCGBitmapFloatComponents|kCGImageAlphaPremultipliedLast|kCGBitmapByteOrder32Host);
    NSCAssert(c,@"context");float initial=CGContextGetEDRTargetHeadroom(c);
    BOOL ok=CGContextSetEDRTargetHeadroom(c,target);
    float actual=CGContextGetEDRTargetHeadroom(c);
    CGColorRef color=CGColorCreateWithContentHeadroom(tag,cs,s[0],s[1],s[2],s[3]);NSCAssert(color,@"color");
    caseMarker(((p*8+j)*5+(int)tag)*8+di); CGContextSetBlendMode(c,kCGBlendModeCopy);CGContextSetFillColorWithColor(c,color);CGContextFillRect(c,CGRectMake(0,0,1,1));CGContextFlush(c);
    uint32_t w[4];memcpy(w,vals,16);
    NSDictionary *row=@{@"seed":@(seed),@"space":@(p),@"index":@(j),@"source":@(tag),@"requested":@(target),@"initial":@(initial),@"actual":@(actual),@"accepted":@(ok),@"colorTag":@(CGColorGetContentHeadroom(color)),@"words":@[@(w[0]),@(w[1]),@(w[2]),@(w[3])]};
    NSData *data=[NSJSONSerialization dataWithJSONObject:row options:NSJSONWritingSortedKeys error:nil];puts([[NSString alloc]initWithData:data encoding:NSUTF8StringEncoding].UTF8String);
    CGColorRelease(color);CGContextRelease(c);
   }
   CGColorSpaceRelease(dst);
  }
  CGColorSpaceRelease(cs);
 }
 return 0;
}

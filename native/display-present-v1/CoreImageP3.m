#import <Foundation/Foundation.h>
#import <CoreImage/CoreImage.h>
#import <CoreImage/CIFilterBuiltins.h>
#import <Metal/Metal.h>
#import <simd/simd.h>
#import <sys/sysctl.h>
static const simd_float4 palettes[2][8]={
 {{.125,.5,1,1},{1,1.5,2,1},{2,3,4,1},{-.25,.5,2,1},{.125,.75,1.5,.5},{.5,1,2,.5},{.25,.5,1,.25},{0,0,0,0}},
 {{.0625,.625,1.25,1},{.75,2.5,3.5,1},{.125,4,1.5,1},{-.5,1.25,.125,1},{.25,.625,2.75,.75},{1.25,2.25,3.25,.25},{.5,.125,1.5,.125},{0,0,0,0}}
};
int main(int argc,char**argv){@autoreleasepool{
 char build[32]={0};size_t n=sizeof(build);sysctlbyname("kern.osversion",build,&n,NULL,0);NSCAssert(strcmp(build,"25F80")==0,@"build");
 id<MTLDevice>d=MTLCreateSystemDefaultDevice();NSCAssert([d.name isEqualToString:@"Apple M2"],@"device");
 CGColorSpaceRef cs=CGColorSpaceCreateWithName(kCGColorSpaceExtendedLinearSRGB),p3=CGColorSpaceCreateWithName(kCGColorSpaceExtendedLinearDisplayP3);
 for(int working=0;working<2;working++)for(int wf=0;wf<2;wf++){
  CIContext*context=[CIContext contextWithMTLDevice:d options:@{kCIContextWorkingColorSpace:(__bridge id)(working?p3:cs),kCIContextOutputColorSpace:(__bridge id)p3,kCIContextWorkingFormat:@(wf?kCIFormatRGBAh:kCIFormatRGBAf)}];
  for(int seed=0;seed<2;seed++)for(int j=0;j<8;j++)for(int tag=2;tag<=4;tag+=2)for(int mode=0;mode<2;mode++){
   simd_float4 pm=palettes[seed][j];for(int k=0;k<3;k++)pm[k]*=pm[3];
   CIImage*base=[CIImage imageWithBitmapData:[NSData dataWithBytes:&pm length:16] bytesPerRow:16 size:CGSizeMake(1,1) format:kCIFormatRGBAf colorSpace:cs];
   CIImage*image=[base imageBySettingContentHeadroom:tag];CIImage*out;
   if(!mode){id<CIToneMapHeadroom>f=[CIFilter toneMapHeadroomFilter];f.inputImage=image;f.sourceHeadroom=tag;f.targetHeadroom=1;out=f.outputImage;}
   else{id<CISystemToneMap>f=[CIFilter systemToneMapFilter];f.inputImage=image;f.displayHeadroom=1;f.preferredDynamicRange=kCIDynamicRangeStandard;out=f.outputImage;}
   NSCAssert(out,@"output");uint32_t words[4]={0};uint16_t half[4]={0};
   [context render:out toBitmap:words rowBytes:16 bounds:CGRectMake(0,0,1,1) format:kCIFormatRGBAf colorSpace:p3];
   [context render:out toBitmap:half rowBytes:8 bounds:CGRectMake(0,0,1,1) format:kCIFormatRGBAh colorSpace:p3];
   NSDictionary*r=@{@"seed":@(seed),@"index":@(j),@"tag":@(tag),@"working":@(working),@"workingHalf":@(wf),@"mode":@(mode),@"f32":@[@(words[0]),@(words[1]),@(words[2]),@(words[3])],@"f16":@[@(half[0]),@(half[1]),@(half[2]),@(half[3])]};
   NSData*b=[NSJSONSerialization dataWithJSONObject:r options:NSJSONWritingSortedKeys error:nil];puts([[NSString alloc]initWithData:b encoding:NSUTF8StringEncoding].UTF8String);
  }
 }
 CGColorSpaceRelease(cs);CGColorSpaceRelease(p3);
 return 0;
}}

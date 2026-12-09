#import <Foundation/Foundation.h>
#import <CoreImage/CoreImage.h>
#import <CoreImage/CIFilterBuiltins.h>
#import <AppKit/AppKit.h>
#import <Metal/Metal.h>
#import <simd/simd.h>
#import <sys/sysctl.h>
static const simd_float4 palettes[2][8]={
 {{0.125,0.5,1,1},{1,1.5,2,1},{2,3,4,1},{-0.25,0.5,2,1},{0.125,0.75,1.5,0.5},{0.5,1,2,0.5},{0.25,0.5,1,0.25},{0,0,0,0}},
 {{0.0625,0.625,1.25,1},{0.75,2.5,3.5,1},{0.125,4,1.5,1},{-0.5,1.25,0.125,1},{0.25,0.625,2.75,0.75},{1.25,2.25,3.25,0.25},{0.5,0.125,1.5,0.125},{0,0,0,0}}
};
static void emit(NSDictionary *row){NSData *d=[NSJSONSerialization dataWithJSONObject:row options:NSJSONWritingSortedKeys error:nil];NSCAssert(d,@"json");puts([[NSString alloc]initWithData:d encoding:NSUTF8StringEncoding].UTF8String);}
int main(int argc,char **argv){
 @autoreleasepool {
  NSCAssert(argc==2,@"seed");int seed=atoi(argv[1]);NSCAssert(seed==0||seed==1,@"seed");
  char build[32]={0};size_t n=sizeof(build);sysctlbyname("kern.osversion",build,&n,NULL,0);NSCAssert(strcmp(build,"25F80")==0,@"build");
  id<MTLDevice>d=MTLCreateSystemDefaultDevice();NSCAssert([d.name isEqualToString:@"Apple M2"],@"target");
  CGColorSpaceRef cs=CGColorSpaceCreateWithName(kCGColorSpaceExtendedLinearSRGB);
  CIContext *context=[CIContext contextWithMTLDevice:d options:@{kCIContextWorkingColorSpace:(__bridge id)cs,kCIContextOutputColorSpace:(__bridge id)cs,kCIContextWorkingFormat:@(kCIFormatRGBAf)}];
  // Explicit public image filter controls; no inference of compositor usage.
  for(int j=0;j<8;j++){
   simd_float4 s=palettes[seed][j],pm=s;for(int k=0;k<3;k++)pm[k]*=pm[3];
   NSData *bytes=[NSData dataWithBytes:&pm length:sizeof(pm)];
   CIImage *base=[CIImage imageWithBitmapData:bytes bytesPerRow:16 size:CGSizeMake(1,1) format:kCIFormatRGBAf colorSpace:cs];
   for(float tag=0;tag<=4;tag+=1)for(int dest=0;dest<4;dest++)for(int mode=0;mode<4;mode++){
    float target=((float[]){1,1.0490882396697998f,2,4})[dest];
    CIImage *image=[base imageBySettingContentHeadroom:tag];
    CIImage *out=nil;
    if(mode==0){
      id<CIToneMapHeadroom> f=[CIFilter toneMapHeadroomFilter];f.inputImage=image;f.targetHeadroom=target;f.sourceHeadroom=tag;out=f.outputImage;
    }else{
      id<CISystemToneMap> f=[CIFilter systemToneMapFilter];f.inputImage=image;f.displayHeadroom=target;f.preferredDynamicRange=(@[kCIDynamicRangeStandard,kCIDynamicRangeHigh,kCIDynamicRangeConstrainedHigh])[mode-1];out=f.outputImage;
    }
    if(!out){emit(@{@"seed":@(seed),@"index":@(j),@"source":@(tag),@"target":@(target),@"mode":@(mode),@"available":@NO});continue;}
    float vals[4]={0};[context render:out toBitmap:vals rowBytes:16 bounds:CGRectMake(0,0,1,1) format:kCIFormatRGBAf colorSpace:cs];
    uint32_t u[4];memcpy(u,vals,16);
    emit(@{@"seed":@(seed),@"index":@(j),@"source":@(tag),@"target":@(target),@"mode":@(mode),@"available":@YES,@"inputTag":@(image.contentHeadroom),@"outputTag":@(out.contentHeadroom),@"words":@[@(u[0]),@(u[1]),@(u[2]),@(u[3])]});
   }
  }
  CGColorSpaceRelease(cs);
 }
 return 0;
}

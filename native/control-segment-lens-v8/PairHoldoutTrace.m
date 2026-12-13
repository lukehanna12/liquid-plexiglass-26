#import <Foundation/Foundation.h>
#import <QuartzCore/QuartzCore.h>
#import <QuartzCore/CARenderer.h>
#import <Metal/Metal.h>
#import <objc/message.h>
#import "Trace.h"
static CGColorRef col(CGColorSpaceRef cs,const double *v){CGFloat a[4]={v[0],v[1],v[2],v[3]};return CGColorCreate(cs,a);}
static void tint(CALayer *l,CGColorSpaceRef cs,const double *v){CGColorRef c=col(cs,v);l.backgroundColor=c;CGColorRelease(c);}
int main(int argc,char **argv){@autoreleasepool{
 id<MTLDevice> d=MTLCreateSystemDefaultDevice();id<MTLCommandQueue> q=[d newCommandQueue];
 CGColorSpaceRef cs=CGColorSpaceCreateWithName(kCGColorSpaceExtendedLinearSRGB);
 Class fc=NSClassFromString(@"CAFilter");SEL factory=NSSelectorFromString(@"filterWithType:");
 double colors[][4]={{.125,.75,.375,1},{.625,.375,.25,1},{.375,.75,.5,.625},{.875,.25,.125,.375},{0,0,0,0},{.25,.625,.5,.875}};
 double amounts[]={0,.013,.173,.333,.527,.913,.999};LPTraceInstall(d,q);
 for(int c=0;c<4;c++)for(int j=0;j<7;j++){
  CALayer *root=[CALayer layer];root.frame=CGRectMake(0,0,64,64);
  CALayer *group=[CALayer layer];group.frame=root.bounds;[root addSublayer:group];
  CALayer *first=[CALayer layer],*second=[CALayer layer];first.frame=CGRectMake(4,4,40,40);second.frame=CGRectMake(20,20,40,40);
  tint(first,cs,colors[c==0?0:c==1?2:c==2?4:5]);tint(second,cs,colors[c==0?1:c==1?3:c==2?1:4]);[group addSublayer:first];[group addSublayer:second];
  id f=((id(*)(id,SEL,id))objc_msgSend)(fc,factory,@"opacityPair");if(!f){puts("no filter");return 1;}[f setValue:@(amounts[j]) forKey:@"inputAmount"];group.filters=@[f];
  MTLTextureDescriptor *td=[MTLTextureDescriptor texture2DDescriptorWithPixelFormat:MTLPixelFormatRGBA16Float width:64 height:64 mipmapped:NO];td.storageMode=MTLStorageModeShared;td.usage=MTLTextureUsageRenderTarget|MTLTextureUsageShaderRead;
  id<MTLTexture> target=[d newTextureWithDescriptor:td];uint16_t raw[64*64*4]={0};[target replaceRegion:MTLRegionMake2D(0,0,64,64) mipmapLevel:0 withBytes:raw bytesPerRow:512];
  CARenderer *r=[CARenderer rendererWithMTLTexture:target options:@{kCARendererColorSpace:(__bridge id)cs,kCARendererMetalCommandQueue:q}];r.layer=root;r.bounds=root.bounds;
  BOOL trace=c==1;NSString *dir=[NSString stringWithFormat:@"holdout-trace-%d",j];if(trace)[NSFileManager.defaultManager createDirectoryAtPath:dir withIntermediateDirectories:YES attributes:nil error:nil];if(trace){LPTraceStart(target,YES);LPTraceFrame(0);}
  [CATransaction flush];[r beginFrameAtTime:CACurrentMediaTime() timeStamp:NULL];[r addUpdateRect:root.bounds];[r render];[r endFrame];
  id<MTLCommandBuffer> b=[q commandBuffer];[b commit];[b waitUntilCompleted];[target getBytes:raw bytesPerRow:512 fromRegion:MTLRegionMake2D(0,0,64,64) mipmapLevel:0];r.layer=nil;if(trace)LPTraceFinish(dir);
  int xy[][2]={{10,10},{30,30},{50,50},{0,0}};
  printf("%d %.17g",c,amounts[j]);for(int k=0;k<4;k++){int i=(xy[k][1]*64+xy[k][0])*4;printf(" %04x%04x%04x%04x",raw[i],raw[i+1],raw[i+2],raw[i+3]);}puts("");
 }
 CGColorSpaceRelease(cs);
}}

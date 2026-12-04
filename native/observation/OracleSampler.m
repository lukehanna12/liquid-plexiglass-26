// Owned G14G normalized linear BGRA8 sample probe; no private APIs.
#import <Foundation/Foundation.h>
#import <Metal/Metal.h>
#import <CommonCrypto/CommonDigest.h>
#include <stdint.h>
static NSString* hex(const void*p,NSUInteger n){NSMutableString*s=[NSMutableString string];const uint8_t*b=p;for(NSUInteger i=0;i<n;i++)[s appendFormat:@"%02x",b[i]];return s;}
static uint32_t mix(uint32_t n){n^=n>>16;n*=0x7feb352dU;n^=n>>15;n*=0x846ca68bU;return n^(n>>16);}
int main(){@autoreleasepool{
 id<MTLDevice>d=MTLCreateSystemDefaultDevice();NSError*err=nil;
 if(!d)return 3;
 fprintf(stderr,"DEVICE %s %llu\n",d.name.UTF8String,(unsigned long long)d.registryID);
 NSString*code=@"#include <metal_stdlib>\nusing namespace metal;\nkernel void probe(texture2d<half,access::sample> t [[texture(0)]], device const float2 *p [[buffer(0)]],device half4 *o [[buffer(1)]],uint i [[thread_position_in_grid]]){constexpr sampler s(coord::normalized,address::clamp_to_edge,filter::linear);o[i]=t.sample(s,p[i],level(0.0f));}";
 id<MTLLibrary>lib=[d newLibraryWithSource:code options:nil error:&err];if(!lib){NSLog(@"%@",err);return 1;}
 id<MTLComputePipelineState>ps=[d newComputePipelineStateWithFunction:[lib newFunctionWithName:@"probe"] error:&err];if(!ps){NSLog(@"%@",err);return 1;}
 id<MTLCommandQueue>q=[d newCommandQueue];
 const int dims[][2]={{16,16},{29,19},{7,11},{64,32},{1,9},{9,1}};
 for(int k=0;k<6;k++){
  int w=dims[k][0],h=dims[k][1],n=1024;
  MTLTextureDescriptor*td=[MTLTextureDescriptor texture2DDescriptorWithPixelFormat:MTLPixelFormatBGRA8Unorm width:w height:h mipmapped:NO];td.storageMode=MTLStorageModeShared;td.usage=MTLTextureUsageShaderRead;
  id<MTLTexture>t=[d newTextureWithDescriptor:td];NSMutableData*data=[NSMutableData dataWithLength:w*h*4];uint8_t*a=data.mutableBytes;
  for(int j=0;j<w*h*4;j++)a[j]=(uint8_t)(mix(j+10007*k)&255);
  [t replaceRegion:MTLRegionMake2D(0,0,w,h) mipmapLevel:0 withBytes:a bytesPerRow:w*4];
  id<MTLBuffer>p=[d newBufferWithLength:n*8 options:MTLResourceStorageModeShared],o=[d newBufferWithLength:n*8 options:MTLResourceStorageModeShared];
  float*v=p.contents;
  for(int j=0;j<n;j++){
   int x=(int)(mix(j+313*k)%(w+2))-1,y=(int)(mix(j+701*k+17)%(h+2))-1;
   // Include exact 1/512 tie boundaries, plus values on either side.
   int u=(int)(mix(j+907*k+57)%1024),z=(int)(mix(j+2017*k+113)%1024);
   v[2*j]=(x+.5f+u/1024.0f)/w;v[2*j+1]=(y+.5f+z/1024.0f)/h;
  }
  t.label=[NSString stringWithFormat:@"fixture-%d-source",k];
  p.label=[NSString stringWithFormat:@"fixture-%d-points",k];
  o.label=[NSString stringWithFormat:@"fixture-%d-output",k];
  id<MTLCommandBuffer>b=[q commandBuffer];b.label=[NSString stringWithFormat:@"fixture-%d-dispatch",k];id<MTLComputeCommandEncoder>e=[b computeCommandEncoder];[e setComputePipelineState:ps];[e setTexture:t atIndex:0];[e setBuffer:p offset:0 atIndex:0];[e setBuffer:o offset:0 atIndex:1];[e dispatchThreads:MTLSizeMake(n,1,1) threadsPerThreadgroup:MTLSizeMake(32,1,1)];[e endEncoding];[b commit];[b waitUntilCompleted];if(b.status!=MTLCommandBufferStatusCompleted)return 2;
  NSMutableData*actual=[NSMutableData dataWithLength:w*h*4];
  [t getBytes:actual.mutableBytes bytesPerRow:w*4 fromRegion:MTLRegionMake2D(0,0,w,h) mipmapLevel:0];
  if(![actual isEqualToData:data])return 4;
  fprintf(stderr,"ACTUAL %d %lu %lu %lu %lu %s %s %s %s %.17g %.17g %s\n",k,(unsigned long)t.width,(unsigned long)t.height,(unsigned long)t.pixelFormat,(unsigned long)b.status,t.label.UTF8String,p.label.UTF8String,o.label.UTF8String,b.label.UTF8String,b.GPUStartTime,b.GPUEndTime,hex(actual.bytes,actual.length).UTF8String);
  printf("CASE %d %d %d %s %s %s\n",k,w,h,hex(a,w*h*4).UTF8String,hex(p.contents,n*8).UTF8String,hex(o.contents,n*8).UTF8String);
 }
}}

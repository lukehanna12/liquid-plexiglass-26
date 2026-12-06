// Owned explicit native copy and downsample kernel controls.
// Reflection-derived structs; no native process uniform memory access.
#import <Foundation/Foundation.h>
#import <Metal/Metal.h>
#include <stdint.h>
typedef struct {int16_t base[2];uint32_t pad0;int16_t limits[4];uint16_t baseSize[2],mipSize[2],level;uint8_t noBase,pad1[5];} Copy;
typedef struct {uint16_t src,dst,w,h;float dx,dy;} Down;
_Static_assert(sizeof(Copy)==32,"copy ABI");
_Static_assert(sizeof(Down)==16,"down ABI");
static id<MTLDevice> dev;
static id<MTLCommandQueue> queue;
static id<MTLComputePipelineState> copyPSO,downPSO;
static id<MTLTexture> make(NSUInteger w,NSUInteger h,NSUInteger levels){
 MTLTextureDescriptor *d=[MTLTextureDescriptor texture2DDescriptorWithPixelFormat:MTLPixelFormatRGBA16Float width:w height:h mipmapped:levels>1];
 d.mipmapLevelCount=levels;d.storageMode=MTLStorageModeShared;d.usage=MTLTextureUsageShaderRead|MTLTextureUsageShaderWrite;
 return [dev newTextureWithDescriptor:d];
}
static void put(id<MTLTexture> t,NSUInteger l,NSData *data){
 NSUInteger w=MAX(1,t.width>>l),h=MAX(1,t.height>>l);NSCAssert(data.length==w*h*8,@"input extent");
 [t replaceRegion:MTLRegionMake2D(0,0,w,h) mipmapLevel:l withBytes:data.bytes bytesPerRow:w*8];
}
static NSData *get(id<MTLTexture> t,NSUInteger l){
 NSUInteger w=MAX(1,t.width>>l),h=MAX(1,t.height>>l);NSMutableData *data=[NSMutableData dataWithLength:w*h*8];
 [t getBytes:data.mutableBytes bytesPerRow:w*8 fromRegion:MTLRegionMake2D(0,0,w,h) mipmapLevel:l];return data;
}
static void dispatch(id<MTLComputePipelineState> p,id<MTLTexture> a,id<MTLTexture> b,const void *u,NSUInteger size,BOOL copy,NSUInteger w,NSUInteger h){
 id<MTLCommandBuffer> cb=[queue commandBuffer];id<MTLComputeCommandEncoder> e=[cb computeCommandEncoder];
 [e setComputePipelineState:p];[e setImageblockWidth:copy?32:16 height:32];
 [e setTexture:a atIndex:0];[e setTexture:b atIndex:1];[e setBytes:u length:size atIndex:0];
 [e dispatchThreadgroups:MTLSizeMake((w+15)/16,(h+(copy?15:31))/(copy?16:32),1) threadsPerThreadgroup:MTLSizeMake(copy?20:16,copy?20:16,1)];
 [e endEncoding];[cb commit];[cb waitUntilCompleted];NSCAssert(cb.status==MTLCommandBufferStatusCompleted,@"%@",cb.error);
}
int main(int argc,const char **argv){@autoreleasepool{
 NSCAssert(argc==4,@"cases source-directory output-directory");
 dev=MTLCreateSystemDefaultDevice();NSCAssert([dev.name isEqual:@"Apple M2"],@"target");
 queue=[dev newCommandQueue];NSError *err=nil;
 id<MTLLibrary> lib=[dev newLibraryWithURL:[NSURL fileURLWithPath:@"/System/Library/Frameworks/QuartzCore.framework/Resources/default.metallib"] error:&err];
 NSCAssert(lib,@"%@",err);
 copyPSO=[dev newComputePipelineStateWithFunction:[lib newFunctionWithName:@"variable_blur_copy_base_mip_compute"] error:&err];
 downPSO=[dev newComputePipelineStateWithFunction:[lib newFunctionWithName:@"variable_blur_downsample_compute_agx2"] error:&err];
 NSCAssert(copyPSO&&downPSO,@"%@",err);
 NSArray *cases=[NSJSONSerialization JSONObjectWithData:[NSData dataWithContentsOfFile:@(argv[1])] options:0 error:&err];
 for(NSDictionary *c in cases){
  NSUInteger w=[c[@"width"] unsignedIntegerValue],h=[c[@"height"] unsignedIntegerValue],dw=[c[@"mipWidth"] unsignedIntegerValue],dh=[c[@"mipHeight"] unsignedIntegerValue];
  BOOL noBase=[c[@"noBase"] boolValue];NSUInteger level=noBase?0:1,levels=level+2;
  id<MTLTexture> a=make(w,h,1),b=make(dw*(noBase?1:2),dh*(noBase?1:2),levels);
  NSData *input=[NSData dataWithContentsOfFile:[@(argv[2]) stringByAppendingPathComponent:c[@"source"]]];put(a,0,input);NSCAssert([get(a,0) isEqual:input],@"source upload");
  Copy u={0};for(int i=0;i<2;i++)u.base[i]=[c[@"base"][i] shortValue];for(int i=0;i<4;i++)u.limits[i]=[c[@"limits"][i] shortValue];
  u.baseSize[0]=2*dw;u.baseSize[1]=2*dh;u.mipSize[0]=dw;u.mipSize[1]=dh;u.level=level;u.noBase=noBase;
  dispatch(copyPSO,a,b,&u,sizeof(u),YES,dw,dh);
  NSString *dir=[@(argv[3]) stringByAppendingPathComponent:c[@"name"]];
  [[NSFileManager defaultManager] createDirectoryAtPath:dir withIntermediateDirectories:YES attributes:nil error:&err];
  for(NSUInteger i=0;i<=level;i++){NSString *p=[dir stringByAppendingPathComponent:[NSString stringWithFormat:@"level-%lu.bin",(unsigned long)i]];NSCAssert([get(b,i) writeToFile:p atomically:YES],@"copy output");}
  NSUInteger x=MAX(1,dw>>1),y=MAX(1,dh>>1);Down v={(uint16_t)level,(uint16_t)(level+1),(uint16_t)x,(uint16_t)y,1.0f/x,1.0f/y};
  dispatch(downPSO,b,b,&v,sizeof(v),NO,x,y);
  NSString *p=[dir stringByAppendingPathComponent:[NSString stringWithFormat:@"level-%lu.bin",(unsigned long)(level+1)]];NSCAssert([get(b,level+1) writeToFile:p atomically:YES],@"down output");
 }
 printf("completed %lu\n",(unsigned long)cases.count);
}}

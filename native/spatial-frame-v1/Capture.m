// Direct owned texture-to-texture native capture; explicit crop. No shared-buffer inspection.
#import "Capture.h"
#import <Foundation/Foundation.h>
typedef struct {int16_t base[2];uint32_t pad0;int16_t limits[4];uint16_t baseSize[2],mipSize[2],level;uint8_t noBase,pad1[5];} Copy;
typedef struct {uint16_t src,dst,w,h;float dx,dy;} Down;
_Static_assert(sizeof(Copy)==32,"copy ABI");_Static_assert(sizeof(Down)==16,"down ABI");
static void dispatch(id<MTLCommandQueue> q,id<MTLComputePipelineState> p,id<MTLTexture> a,id<MTLTexture> b,const void *u,NSUInteger n,BOOL copy,NSUInteger w,NSUInteger h){
 id<MTLCommandBuffer> cb=[q commandBuffer];id<MTLComputeCommandEncoder> e=[cb computeCommandEncoder];
 [e setComputePipelineState:p];[e setImageblockWidth:copy?32:16 height:32];
 [e setTexture:a atIndex:0];[e setTexture:b atIndex:1];[e setBytes:u length:n atIndex:0];
 [e dispatchThreadgroups:MTLSizeMake((w+15)/16,(h+(copy?15:31))/(copy?16:32),1) threadsPerThreadgroup:MTLSizeMake(copy?20:16,copy?20:16,1)];
 [e endEncoding];[cb commit];[cb waitUntilCompleted];NSCAssert(cb.status==MTLCommandBufferStatusCompleted,@"%@",cb.error);
}
id<MTLTexture> LPFrameCapture(id<MTLDevice> d,id<MTLCommandQueue> q,id<MTLLibrary> lib,id<MTLTexture> source,int16_t x,int16_t y){
 NSCAssert(source.pixelFormat==MTLPixelFormatRGBA16Float&&source.width<=4096&&source.height<=4096,@"owned source format");
 NSError *err=nil;
 id<MTLComputePipelineState> copy=[d newComputePipelineStateWithFunction:[lib newFunctionWithName:@"variable_blur_copy_base_mip_compute"] error:&err];
 id<MTLComputePipelineState> down=[d newComputePipelineStateWithFunction:[lib newFunctionWithName:@"variable_blur_downsample_compute_agx2"] error:&err];
 NSCAssert(copy&&down,@"%@",err);
 MTLTextureDescriptor *td=[MTLTextureDescriptor texture2DDescriptorWithPixelFormat:MTLPixelFormatRGBA16Float width:32 height:32 mipmapped:YES];
 td.mipmapLevelCount=3;td.storageMode=MTLStorageModeShared;td.usage=MTLTextureUsageShaderRead|MTLTextureUsageShaderWrite;
 id<MTLTexture> dst=[d newTextureWithDescriptor:td];NSCAssert(dst&&dst!=source,@"distinct generation");
 Copy u={0};u.base[0]=x;u.base[1]=y;u.limits[2]=(int16_t)(source.width-1);u.limits[3]=(int16_t)(source.height-1);
 u.baseSize[0]=u.baseSize[1]=32;u.mipSize[0]=u.mipSize[1]=16;u.level=1;
 dispatch(q,copy,source,dst,&u,sizeof(u),YES,16,16);
 Down v={1,2,8,8,1.0f/8,1.0f/8};
 dispatch(q,down,dst,dst,&v,sizeof(v),NO,8,8);return dst;
}

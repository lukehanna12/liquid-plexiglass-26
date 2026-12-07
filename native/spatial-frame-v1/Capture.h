#import <Metal/Metal.h>
id<MTLTexture> LPFrameCapture(id<MTLDevice> device,id<MTLCommandQueue> queue,id<MTLLibrary> library,id<MTLTexture> source,int16_t x,int16_t y);

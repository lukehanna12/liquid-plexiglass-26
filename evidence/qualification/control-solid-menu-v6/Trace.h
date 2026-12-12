#import <Foundation/Foundation.h>
#import <Metal/Metal.h>
void LPTraceInstall(id<MTLDevice> device, id<MTLCommandQueue> queue);
void LPTraceStart(id<MTLTexture> target, BOOL snapshot);
void LPTraceFinish(NSString *directory);
void LPTraceFrame(NSInteger index);

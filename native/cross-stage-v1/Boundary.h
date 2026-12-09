#import <Metal/Metal.h>
#import <Foundation/Foundation.h>
#import "../spatial-frame-v1/Capture.h"
void LP34Present(id<MTLDevice> d,id<MTLCommandQueue> q,id<MTLTexture> source,NSUInteger formatIndex,NSString* dir);

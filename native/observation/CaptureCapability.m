#import <Foundation/Foundation.h>
#import <Metal/Metal.h>
#import <QuartzCore/QuartzCore.h>
int main(void) { @autoreleasepool {
 id<MTLDevice> d=MTLCreateSystemDefaultDevice();
 MTLCaptureManager *m=[MTLCaptureManager sharedCaptureManager];
 printf("device=%s gpuTraceDocument=%d developerTools=%d\n",d.name.UTF8String,[m supportsDestination:MTLCaptureDestinationGPUTraceDocument],[m supportsDestination:MTLCaptureDestinationDeveloperTools]);
 return d?0:1;
} }

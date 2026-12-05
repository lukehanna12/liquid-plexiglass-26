#import <Foundation/Foundation.h>
#import <Metal/Metal.h>
#include <stdio.h>
int main(int argc,const char **argv){@autoreleasepool{
 if(argc!=6)return 1;
 id<MTLDevice>d=MTLCreateSystemDefaultDevice();if(!d||![d.name isEqualToString:@"Apple M2"])return 2;
 NSError*err=nil;
 id<MTLLibrary>lib=[d newLibraryWithURL:[NSURL fileURLWithPath:@(argv[1])] error:&err];
 if(!lib){NSLog(@"%@",err);return 3;}
 NSString*fn=@(argv[2]);NSUInteger inWords, outWords; if([fn isEqualToString:@"half_unary"]){inWords=1;outWords=8;}else if([fn isEqualToString:@"vector_ops"]){inWords=8;outWords=32;}else return 9;
 NSData*inData=[NSData dataWithContentsOfFile:@(argv[3])];if(!inData||inData.length==0||inData.length%(inWords*4))return 4;
 NSUInteger n=inData.length/(inWords*4);
 id<MTLComputePipelineState>ps=[d newComputePipelineStateWithFunction:[lib newFunctionWithName:fn] error:&err];
 if(!ps){NSLog(@"%@",err);return 5;}
 id<MTLBuffer>ib=[d newBufferWithBytes:inData.bytes length:inData.length options:MTLResourceStorageModeShared];
 id<MTLBuffer>ob=[d newBufferWithLength:n*outWords*4 options:MTLResourceStorageModeShared];
 if(!ib||!ob)return 6;memset(ob.contents,0xa5,ob.length);
 ib.label=@"LP26 numeric input";ob.label=@"LP26 numeric output";
 id<MTLCommandQueue>q=[d newCommandQueue];id<MTLCommandBuffer>b=[q commandBuffer];b.label=@"LP26 numerical contract";
 id<MTLComputeCommandEncoder>e=[b computeCommandEncoder];[e setComputePipelineState:ps];[e setBuffer:ib offset:0 atIndex:0];[e setBuffer:ob offset:0 atIndex:1];
 [e dispatchThreads:MTLSizeMake(n,1,1) threadsPerThreadgroup:MTLSizeMake(ps.threadExecutionWidth,1,1)];[e endEncoding];[b commit];[b waitUntilCompleted];
 if(b.status!=MTLCommandBufferStatusCompleted||memcmp(ib.contents,inData.bytes,inData.length)){NSLog(@"%@",b.error);return 7;}
 if(![[NSData dataWithBytes:ob.contents length:ob.length] writeToFile:@(argv[4]) atomically:NO])return 8;
 printf("{\"device\":\"%s\",\"familyApple8\":%s,\"commandStatus\":%lu,\"function\":\"%s\",\"rows\":%lu,\"words\":%lu,\"profile\":\"%s\"}\n",d.name.UTF8String,[d supportsFamily:MTLGPUFamilyApple8]?"true":"false",(unsigned long)b.status,fn.UTF8String,(unsigned long)n,(unsigned long)(n*outWords),argv[5]);
}}

#import "corners.h"
#import <Foundation/Foundation.h>
#include <string.h>
int probeSetCorners(CALayer *layer){
 int count=0;
 if([NSStringFromClass(layer.class) isEqualToString:@"CASDFElementLayer"]){
  SEL sel=NSSelectorFromString(@"setCornerRadii:"), get=NSSelectorFromString(@"cornerRadii");
  NSMethodSignature *s=[layer methodSignatureForSelector:sel], *g=[layer methodSignatureForSelector:get];
  NSUInteger size=0;
  if(s && s.numberOfArguments==3 && g && g.methodReturnLength==64){
   NSGetSizeAndAlignment([s getArgumentTypeAtIndex:2],&size,NULL);
   if(size==64){
    double lanes[8]={8,8,3,3,12,12,6,6}, after[8]={0};
    NSInvocation *inv=[NSInvocation invocationWithMethodSignature:s]; inv.target=layer; inv.selector=sel;
    [inv setArgument:lanes atIndex:2]; [inv invoke];
    inv=[NSInvocation invocationWithMethodSignature:g];inv.target=layer;inv.selector=get;[inv invoke];[inv getReturnValue:after];
    if(memcmp(lanes,after,64)==0)count++;
   }
  }
 }
 for(CALayer *child in layer.sublayers?:@[])count+=probeSetCorners(child);
 return count;
}

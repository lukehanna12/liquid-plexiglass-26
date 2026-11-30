#import <Foundation/Foundation.h>
#import <QuartzCore/QuartzCore.h>
#import <objc/runtime.h>
#include <stdio.h>
#include <stdint.h>
#include <string.h>
static id safe(id o,NSString*k) {
 @try {return [o valueForKey:k];}
 @catch(NSException*e){return nil;}
}
static void hexbuf(const unsigned char* b,size_t n) {
 for(size_t i=0;i<n;i++)printf("%02x",b[i]);
}
void lpo_filter_state(id filter) {
 @autoreleasepool {
  NSString *type=safe(filter,@"type");
  printf("FILTER type=%s\n",type ? type.UTF8String : "NULL");
  id keys=safe(filter,@"inputKeys");
  if (![keys isKindOfClass:[NSArray class]]){printf("INPUTKEYS MISSING\n");return;}
  NSArray *a=(NSArray *)keys;
  printf("INPUTCOUNT %lu\n",(unsigned long)a.count);
  for(id key in a){
   NSString *k=[key description];
   id val=safe(filter,k);
   if(!val){printf("INPUT %s NULL\n",k.UTF8String);continue;}
   if([val isKindOfClass:[NSNumber class]]){
     NSNumber *n=val;
     double dv=n.doubleValue;float fv=n.floatValue;
     uint64_t dw;uint32_t fw;
     memcpy(&dw,&dv,8);memcpy(&fw,&fv,4);
     printf("INPUT %s NUMBER type=%s double_bits=%016llx float_bits=%08x\n",k.UTF8String,n.objCType,(unsigned long long)dw,fw);
   } else if([val isKindOfClass:[NSValue class]]){
     const char *enc=[val objCType];
     NSUInteger n=0;NSGetSizeAndAlignment(enc,&n,NULL);
     if(n<=256 && n>0) {
       unsigned char *buf=calloc(1,n);
       [val getValue:buf];
       printf("INPUT %s VALUE size=%lu hex=",k.UTF8String,(unsigned long)n);
       hexbuf(buf,n);printf("\n");free(buf);
     } else printf("INPUT %s VALUE_UNKNOWN\n",k.UTF8String);
   } else if([val isKindOfClass:[NSString class]]){
      printf("INPUT %s STRING %s\n",k.UTF8String,[(NSString *)val UTF8String]);
   } else if(CFGetTypeID((__bridge CFTypeRef)val)==CGColorGetTypeID()) {
      CGColorRef color=(__bridge CGColorRef)val;
      size_t n=CGColorGetNumberOfComponents(color);
      const CGFloat *v=CGColorGetComponents(color);
      printf("INPUT %s CGCOLOR count=%lu",k.UTF8String,(unsigned long)n);
      for(size_t j=0;j<n;j++){double d=(double)v[j];uint64_t w;memcpy(&w,&d,8);printf(" %016llx",(unsigned long long)w);}
      printf("\n");
   } else {
      printf("INPUT %s OTHER class=%s\n",k.UTF8String,class_getName(object_getClass(val)));
   }
  }
 }
}
void lpo_sdf_state(id o) {
 NSString *cls=NSStringFromClass([o class]);
 printf("SDFCLASS %s\n",cls.UTF8String);
 NSArray *keys=@[@"name",@"smoothness",@"gaussianRadius",@"effectOffset",
  @"mergeElements",@"mode",@"contentsZeroValueDistance",
  @"contentsOneValueDistance",@"operation",@"gradientOvalization",@"hitTestsAsFill"];
 for(NSString*k in keys){
  id v=safe(o,k);if(!v)continue;
  if([v isKindOfClass:[NSNumber class]]){
   double d=[v doubleValue];uint64_t w;memcpy(&w,&d,8);
   printf("SDFKEY %s NUMBER %016llx\n",k.UTF8String,(unsigned long long)w);
  } else if([v isKindOfClass:[NSString class]]){
   printf("SDFKEY %s STRING %s\n",k.UTF8String,[(NSString*)v UTF8String]);
  } else {printf("SDFKEY %s CLASS %s\n",k.UTF8String,class_getName(object_getClass(v)));}
 }
}

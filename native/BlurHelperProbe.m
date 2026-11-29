// Direct finite invocation of the pinned helper in this owned process.
// No runtime hook, process injection, system mutation or private API dependency in the library.
#import <QuartzCore/QuartzCore.h>
#import <mach-o/dyld.h>
#import <CommonCrypto/CommonDigest.h>
#include <stdio.h>
#include <stdint.h>
#include <math.h>
#include <string.h>
typedef void (*Helper)(void *,uint32_t,uint32_t,const int32_t*,float,float);
static uint32_t bits(float f){uint32_t b;memcpy(&b,&f,4);return b;}
static float value(uint32_t b){float f;memcpy(&f,&b,4);return f;}
int main(){@autoreleasepool{
    [CALayer layer];
    Helper helper=NULL;
    for(uint32_t i=0;i<_dyld_image_count();i++){
        const char *path=_dyld_get_image_name(i);
        if(!strstr(path,"/QuartzCore.framework/Versions/A/QuartzCore"))continue;
        uintptr_t at=0x18a70e540+_dyld_get_image_vmaddr_slide(i);
        unsigned char digest[32];CC_SHA256((const void*)at,1124,digest);
        char hex[65];for(int j=0;j<32;j++)sprintf(hex+2*j,"%02x",digest[j]);
        if(strcmp(hex,"1524c3ababb78bb6ab618c8ce9cf3479655f8b9e644f063cad2c57dfed3d66b7"))return 2;
        helper=(Helper)at;break;
    }
    if(!helper)return 3;
    uint32_t w,h,r,o;int32_t x,y,bw,bh;
    while(scanf("%u %u %u %u %d %d %d %d",&w,&h,&r,&o,&x,&y,&bw,&bh)==8){
        int32_t bounds[4]={x,y,bw,bh};
        union{uint32_t u[32];float f[32];double d[16];}out={0};
        helper(&out,w,h,bounds,value(r),value(o));
        printf("%u %u %u %u %u %d %d %d %d %.0f %.0f %.0f %.0f\n",out.u[0],out.u[1],out.u[2],out.u[3],(uint32_t)out.f[4],(int32_t)out.u[5],(int32_t)out.u[6],(int32_t)out.u[7],(int32_t)out.u[8],out.d[5],out.d[6],out.d[7],out.d[8]);
    }
    return ferror(stdin)?4:0;
}}

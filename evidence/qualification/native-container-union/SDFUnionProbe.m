#import <AppKit/AppKit.h>
#import <QuartzCore/QuartzCore.h>
#import <mach-o/dyld.h>
#import <stdint.h>
#import <math.h>
#import <sys/sysctl.h>
typedef void (*Blend)(uint32_t*,const uint32_t*,const uint32_t*,unsigned long,const uint32_t*);
static uint32_t pack(int d,int x,int y){return (uint16_t)(int16_t)d | ((uint32_t)(uint8_t)(int8_t)x<<16) | ((uint32_t)(uint8_t)(int8_t)y<<24);}
int main(){@autoreleasepool{
 char build[64]={0};size_t size=sizeof(build);if(sysctlbyname("kern.osversion",build,&size,NULL,0)||strcmp(build,"25F80"))return 2;
 [CALayer layer]; uintptr_t p=0;
 for(uint32_t i=0;i<_dyld_image_count();i++){const char*n=_dyld_get_image_name(i);if(strstr(n,"/QuartzCore.framework/Versions/A/QuartzCore")){p=0x18a7c16d8+_dyld_get_image_vmaddr_slide(i);break;}}
 if(!p)return 3;
 // Verify target's initial instruction words before invoking private routine.
 uint32_t *ins=(uint32_t*)p;fprintf(stderr,"entry=%p %08x %08x %08x\n",(void*)p,ins[0],ins[1],ins[2]);
 if(ins[0]!=0xb4000be3||ins[1]!=0xd10083ff||ins[2]!=0x6d0123e9)return 4;
 Blend f=(Blend)p;
 int ds[]={-1024,-512,-254,-127,-64,0,64,127,254,512,1024};
 int ns[][2]={{127,0},{0,127},{-127,0},{0,-127},{90,90},{90,-90},{-90,90},{-90,-90},{0,0}};
 float ss[]={0,0.125,1,4,8,16,32};
 for(int s=0;s<7;s++)for(int a=0;a<11;a++)for(int b=0;b<11;b++)for(int n=0;n<9;n++)for(int m=0;m<9;m++){
  uint32_t src=pack(ds[a],ns[n][0],ns[n][1]),dst=pack(ds[b],ns[m][0],ns[m][1]),out=0;
  uint32_t u;memcpy(&u,&ss[s],4);f(&out,&src,&dst,1,&u);
  printf("%g %d %d %d %d %d %d %d %d %d\n",ss[s],ds[a],ds[b],ns[n][0],ns[n][1],ns[m][0],ns[m][1],(int)(int16_t)out,(int)(int8_t)(out>>16),(int)(int8_t)(out>>24));
 }
}return 0;}

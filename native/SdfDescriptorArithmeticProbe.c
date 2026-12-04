/* Independent bounded descriptor/dispatch arithmetic; not native execution. */
#include <stdio.h>
#include <stdint.h>
#include <math.h>
#include <string.h>
typedef struct {double x,y,w,h;} rect;
static uint32_t rng=0x25f8d15cu;
static uint32_t rnd(void){rng^=rng<<13;rng^=rng>>17;rng^=rng<<5;return rng;}
static uint32_t word(float x){uint32_t u;memcpy(&u,&x,4);return u;}
static double v(void){return ((int)(rnd()%4097)-2048)/16.0;}
static rect expand(rect r,float outset){
 double k=(double)(-outset);
 if(r.w>0&&r.h>0){r.x+=k;r.y+=k;r.w-=2*k;r.h=fma(k,-2,r.h);if(r.w<=0||r.h<=0)r.w=r.h=0;}
 return r;
}
int main(void){
 for(int i=0;i<25000;i++){
  unsigned flags=(unsigned)i%4*256,cache=(i/4)%2*2,shape=(i/8)%8,surface=(i/16)%2,accepted=(i%31)!=0;
  rect r={v(),v(),64+fabs(v()),64+fabs(v())},o={v(),v(),64+fabs(v()),64+fabs(v())};
  float dx=(float)v()/32,dy=(float)v()/32,a=(float)v()/32,b=(float)v()/32;
  float radius=(i%13==0)?(float)(fmin(r.w,r.h)*.5):(float)(1+fabs(v()));
  unsigned bits=(i%13==0)?0x7fe00000:word(radius);
  unsigned lane_kind=(i/32)%3;
  float lanes[4]={radius,radius,radius,radius};
  if(lane_kind==2){lanes[1]=radius+1;lanes[3]=radius+3;}
  unsigned indirect=lane_kind!=0;
  printf("%u %u %u %u %u %.17g %.17g %.17g %.17g %.17g %.17g %.17g %.17g %.17g %.17g %.17g %.17g %08x %u %.17g %.17g %.17g %.17g",flags,cache,shape,surface,accepted,r.x,r.y,r.w,r.h,o.x,o.y,o.w,o.h,(double)dx,(double)dy,(double)a,(double)b,bits,indirect,(double)lanes[0],(double)lanes[1],(double)lanes[2],(double)lanes[3]);
  if(!(flags&512)&&(flags&256)){puts(" alternate");continue;}
  if(!accepted){puts(" culled");continue;}
  rect s=expand(flags&512?o:r,a);
  float hw=(float)s.w*.5f,hh=(float)s.h*.5f;
  float x=fmaf(.5f,(float)s.w,-a),y=fmaf(.5f,(float)s.h,-a);
  int mode=(cache||indirect)&&lane_kind==2?5:4;
  double maxradius=mode==5?(double)lanes[3]:(double)radius;
  double extent=maxradius*((shape&3)?1.528665:1.0),threshold=extent+(double)a;
  int shifted=fmaxf(b,fmaxf(dx,dy))>0,split=threshold<(double)fmaxf(hw,hh);
  const char* route=split?(shifted?"split-shifted":"split-face"):!surface?"direct":shifted?"whole-shifted":"whole-face";
  unsigned grid=split?(shifted?6:4):!surface?0:shifted?4:2;
  printf(" ready %s %u %d %08x %08x %08x %08x %.17g %.17g\n",route,grid,mode,word(x),word(y),word(hw),word(hh),extent,threshold);
 }
 return 0;
}

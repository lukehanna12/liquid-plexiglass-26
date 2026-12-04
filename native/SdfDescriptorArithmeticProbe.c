/* Independent bounded descriptor/dispatch and grid arithmetic; not native execution. */
#include <stdio.h>
#include <stdint.h>
#include <math.h>
#include <string.h>
typedef struct {double x,y,w,h;} rect;
static uint32_t rng=0x25f8d15cu;
static uint32_t rnd(void){rng^=rng<<13;rng^=rng>>17;rng^=rng<<5;return rng;}
static uint32_t word(float x){uint32_t u;memcpy(&u,&x,4);return u;}
static double v(void){return ((int)(rnd()%4097)-2048)/16.0;}
static rect expand(rect r,float outset,float scale){
 double k=(double)(-outset/scale);
 if(r.w>0&&r.h>0){r.x+=k;r.y+=k;r.w-=2*k;r.h=fma(k,-2,r.h);if(r.w<=0||r.h<=0)r.w=r.h=0;}
 return r;
}
static void axis(double start,double end,double other,double otherend,float half,double threshold,float scale,int split,int shifted){
 double pos[6];float sdf[6];unsigned n=0;
 float cut=(float)fmin(threshold,(double)half),step=cut/scale;
 if(shifted){double low=(double)(float)fmin(start,other);pos[n]=low;sdf[n++]=(float)fma(low-start,(double)scale,-(double)half);}
 pos[n]=start;sdf[n++]=-half;
 if(split){pos[n]=start+(double)step;sdf[n++]=-half+cut;pos[n]=end-(double)step;sdf[n++]=half-cut;}
 pos[n]=end;sdf[n++]=half;
 if(shifted){double high=(double)(float)fmax(end,otherend);pos[n]=high;sdf[n++]=(float)fma(high-end,(double)scale,(double)half);}
 for(unsigned j=0;j<n;j++)printf(" %.17g",pos[j]);
 for(unsigned j=0;j<n;j++)printf(" %08x",word(sdf[j]));
}
int main(void){
 for(int i=0;i<60000;i++){
  unsigned flags=(unsigned)i%4*256,cache=(i/4)%2*2,shape=(i/8)%8,surface=(i/16)%2,accepted=(i%31)!=0;
  rect r={v()/7,v()/11,64+fabs(v()),64+fabs(v())},o={v()/13,v()/17,64+fabs(v()),64+fabs(v())};
  float dx=(float)v()/32,dy=(float)v()/32,a=(float)v()/32,b=(float)v()/32;
  float scale=(float)ldexp(1.0,(i/64)%4-1);
  float radius=(i%13==0)?(float)(fmin(r.w,r.h)*.5):(float)(1+fabs(v()));
  unsigned bits=(i%13==0)?0x7fe00000:word(radius);
  unsigned lane_kind=(i/32)%3;
  float lanes[4]={radius,radius,radius,radius};
  if(lane_kind==2){lanes[1]=radius+1;lanes[3]=radius+3;}
  unsigned indirect=lane_kind!=0;
  printf("%u %u %u %u %u %.17g %.17g %.17g %.17g %.17g %.17g %.17g %.17g %.17g %.17g %.17g %.17g %08x %u %.17g %.17g %.17g %.17g %.17g",flags,cache,shape,surface,accepted,r.x,r.y,r.w,r.h,o.x,o.y,o.w,o.h,(double)dx,(double)dy,(double)a,(double)b,bits,indirect,(double)lanes[0],(double)lanes[1],(double)lanes[2],(double)lanes[3],(double)scale);
  if(!(flags&512)&&(flags&256)){puts(" alternate");continue;}
  if(!accepted){puts(" culled");continue;}
  rect src=flags&512?o:r,s=expand(src,a,scale),t=expand((rect){src.x+dx,src.y+dy,src.w,src.h},b,scale);
  float sw=(float)(s.w*(double)scale),sh=(float)(s.h*(double)scale);
  float hw=sw*.5f,hh=sh*.5f;
  float x=fmaf(.5f,sw,-a),y=fmaf(.5f,sh,-a);
  int mode=(cache||indirect)&&lane_kind==2?5:4;
  double maxradius=mode==5?(double)(lanes[3]*scale):(double)radius*(double)scale;
  double extent=maxradius*((shape&3)?1.528665:1.0),threshold=extent+(double)a;
  int shifted=fmaxf(b,fmaxf(dx,dy))>0,split=threshold<(double)fmaxf(hw,hh);
  const char* route=split?(shifted?"split-shifted":"split-face"):!surface?"direct":shifted?"whole-shifted":"whole-face";
  unsigned grid=split?(shifted?6:4):!surface?0:shifted?4:2;
  printf(" ready %s %u %d %08x %08x %08x %08x %.17g %.17g",route,grid,mode,word(x),word(y),word(hw),word(hh),extent,threshold);
  if(grid){axis(s.x,s.x+s.w,t.x,t.x+t.w,hw,threshold,scale,split,shifted);axis(s.y,s.y+s.h,t.y,t.y+t.h,hh,threshold,scale,split,shifted);}
  putchar('\n');
 }
 return 0;
}

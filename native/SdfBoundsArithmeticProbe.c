/* Independent C transcription of the bounded rectangle arithmetic, not native execution. */
#include <stdint.h>
#include <stdio.h>
#include <string.h>
#include <math.h>
typedef struct {double x,y,w,h;} rect;
static uint32_t state=0x25f80009u;
static uint32_t rnd(void){state^=state<<13;state^=state>>17;state^=state<<5;return state;}
static double v(void){return ((int)(rnd()%200001)-100000)/37.0;}
static uint64_t word(double x){uint64_t u;memcpy(&u,&x,8);return u;}
static int empty(rect r){return r.w<=0||r.h<=0;}
static rect expand(rect r,float out,float scale){
 if(empty(r))return r;
 double k=(double)(-out/scale);
 r.x+=k;r.y+=k;r.w-=2.0*k;r.h=fma(k,-2.0,r.h);
 if(empty(r))r.w=r.h=0.0;
 return r;
}
static rect unite(rect a,rect b){
 if(empty(a))return empty(b)?a:b;
 if(empty(b))return a;
 double l=fmin(a.x,b.x),t=fmin(a.y,b.y);
 return (rect){l,t,fmax(a.x+a.w,b.x+b.w)-l,fmax(a.y+a.h,b.y+b.h)-t};
}
static void emit(rect r){printf(" %016llx %016llx %016llx %016llx",(unsigned long long)word(r.x),(unsigned long long)word(r.y),(unsigned long long)word(r.w),(unsigned long long)word(r.h));}
int main(void){
 for(int i=0;i<40000;i++){
  rect r={v(),v(),i%11?fabs(v()):0,i%17?fabs(v()):0};
  float dx=(float)v(),dy=(float)v(),s=(float)(1+(rnd()%10000))/997.0f,a=(float)v(),b=(float)v();
  if(i%19==0)a=0;if(i%23==0)b=0;
  rect p=expand(r,a,s),q=expand((rect){r.x+dx,r.y+dy,r.w,r.h},b,s),u=unite(p,q);
  printf("%.17g %.17g %.17g %.17g %.9g %.9g %.9g %.9g %.9g",r.x,r.y,r.w,r.h,(double)dx,(double)dy,(double)s,(double)a,(double)b);
  emit(p);emit(q);emit(u);
  if(empty(u))printf(" 0 0 0 0\n");
  else {double l=floor(fmax(u.x,-536870911.0)),t=floor(fmax(u.y,-536870911.0)),rr=ceil(fmin(u.x+u.w,536870912.0)),bb=ceil(fmin(u.y+u.h,536870912.0));printf(" %.0f %.0f %.0f %.0f\n",l,t,rr-l,bb-t);}
 }
 return 0;
}

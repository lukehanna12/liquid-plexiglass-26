/* Independent finite arithmetic reference, not native runtime execution. */
#include <stdio.h>
#include <stdint.h>
#include <math.h>
#include <string.h>
static uint32_t state=0x25f8c112u;
static uint32_t rnd(void){state^=state<<13;state^=state>>17;state^=state<<5;return state;}
static double value(void){return ((int)(rnd()%200001)-100000)/37.0;}
static double norm(double x,double a,double b){
 double d=b-a,n=sqrt(d*d);
 if(n<=0x1p-26)return 0;
 double z=x-a,u=sqrt(z*z);
 if(x<a)u=-u;
 return u/n;
}
static double clamp(double x){double y=x>1?1:x;return x>=0?y:0;}
static uint64_t bits(double x){uint64_t w;memcpy(&w,&x,8);return w;}
int main(void){
 for(int i=0;i<40000;i++){
  unsigned route=i%4,dir=route==1,cl30=route==1,cl40=route==0;
  double lo=value(),span=1+fabs(value()),hi=lo+span;
  if(route!=3&&i%17==0)hi=lo;
  double a=value(),b=value(),tailspan=1+fabs(value()),last=b+fabs(value());
  double f=route==3?1.001+(rnd()%5000)/1000.0:route==2?((int)(rnd()%2001)-1000)/1000.0:((int)(rnd()%5001)-2000)/1000.0;
  double x=lo+(hi-lo)*f,u=norm(x,lo,hi),out;
  if(cl40==1||cl30==1||u<=1){
   if(dir&1)u=1-u;
   out=a+(b-a)*clamp(u);
  }else{
   double t=clamp(norm(x,hi,hi+tailspan));
   out=b+(last-b)*((t*t)*(3-(t+t)));
  }
  printf("%.17g %.17g %.17g %.17g %.17g %u %u %u %.17g %.17g %016llx\n",
   x,lo,hi,a,b,dir,cl30,cl40,tailspan,last,(unsigned long long)bits(out));
 }
 return 0;
}

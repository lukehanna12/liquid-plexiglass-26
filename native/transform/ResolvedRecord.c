/* Owned synthetic record and independently compiled IEEE arithmetic.
   No private runtime storage is read. The offsets are from retained
   emit_sdf_bounds_internal instructions 0x98..0x124. */
#include <stdint.h>
#include <stdio.h>
#include <string.h>
#include <math.h>
static uint64_t state=0x251305afed4b9183ULL;
static uint64_t rnd(void){state^=state<<13;state^=state>>7;state^=state<<17;return state;}
static uint64_t dw(double x){uint64_t u;memcpy(&u,&x,8);return u;}
static uint32_t fw(float x){uint32_t u;memcpy(&u,&x,4);return u;}
static double value(void){
 uint64_t r=rnd();return ldexp((double)(int64_t)(r>>11)*(r&1?-1:1), (int)((r>>53)%121)-112);
}
int main(void){
 for(unsigned i=0;i<8192;i++){
  double a=value(),b=value(),c=value(),d=value();
  switch(i%17){
   case 0:a=1;b=0;c=-0.;d=1;break;
   case 1:a=-1;b=0;c=0;d=1;break;
   case 2:a=1;b=2;c=2;d=4;break;
   case 3:a=1;b=1;c=1;d=nextafter(1.,INFINITY);break;
   case 4:a=ldexp(1.,-80);b=c=0;d=a;break;
   case 5:a=ldexp(1.,80);b=c=0;d=a;break;
   case 6:a=1;b=c=0;d=ldexp(1.,-149);break;
   case 7:a=1;b=c=0;d=ldexp(1.,-150);break;
   case 8:a=1+ldexp(1.,-24);b=0;c=0;d=nextafter(a,INFINITY);break;
   case 9:a=0;b=1;c=-1;d=-0.;break;
   case 10:a=b=c=d=0;break;
   case 11:a=ldexp(1.,128);b=c=0;d=1;break;
   case 12:a=ldexp(1.,-63);b=c=0;d=a;break;
   case 13:a=1.1;b=2.2;c=1.1;d=2.2;break;
   default:break;
  }
  /* Six binary64 slots: only 0,1,4,5 are consumed. Random hole bytes
     are deliberately unrelated to selection and may be nonfinite. */
  uint64_t record[6]={dw(a),dw(b),rnd(),rnd(),dw(c),dw(d)};
  for(int j=0;j<6;j++){for(int k=0;k<8;k++)printf("%02x",(unsigned)((record[j]>>(8*k))&255));}
  float A=(float)a,B=(float)b,C=(float)c,D=(float)d;
  float m=fmaxf(sqrtf(fmaf(D,D,B*B)),sqrtf(fmaf(C,C,A*A)));
  float q=1.f/m,s=q*fmaf(D,A,-(C*B));
  float out[6]={q*D,-(B*q),-(C*q),q*A,s,q};
  int ok=isfinite(A)&&isfinite(B)&&isfinite(C)&&isfinite(D)&&isfinite(q)&&q>0&&isfinite(s)&&s!=0;
  for(int j=0;j<4;j++)ok=ok&&isfinite(out[j]);
  printf(" %d",ok);
  /* Only admitted finite words are cross-platform output commitments. */
  if(ok)for(int j=0;j<6;j++)printf(" %08x",fw(out[j]));
  puts("");
 }
}

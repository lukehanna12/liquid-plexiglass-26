/* Independent IEEE binary32 arithmetic witness, NOT live native execution. */
#include <stdio.h>
#include <stdint.h>
#include <math.h>
#include <string.h>
static uint32_t state=0x25f80001;
static uint32_t rnd(void){state^=state<<13;state^=state>>17;state^=state<<5;return state;}
static uint32_t bits(float x){uint32_t u;memcpy(&u,&x,4);return u;}
static float from(uint32_t u){float x;memcpy(&x,&u,4);return x;}
static float value(void){uint32_t u=rnd();return from((u&0x807fffffu)|((107+(u>>24)%41)<<23));}
int main(void){int n=0;for(int i=0;i<30000;i++){
 float a=value(),b=value(),c=value(),d=value();
 if(i%9==0)b=0;if(i%11==0)c=-0.0f;if(i%17==0)d=a;
 float q=1.0f/fmaxf(sqrtf(fmaf(d,d,b*b)),sqrtf(fmaf(c,c,a*a)));
 float area=q*fmaf(d,a,-(c*b));if(!isfinite(area)||area==0||!isfinite(q)||q<=0)continue;
 float w[4]={q*d,-(b*q),-(c*q),q*a};
 double sx=1+fabs((double)value()),sy=1+fabs((double)value());float inset=-fabsf(value());
 float x=fmaf(0.5f,(float)(sx*(double)fabsf(area)),-inset),y=fmaf(0.5f,(float)(sy*(double)fabsf(area)),-inset);
 printf("%08x %08x %08x %08x %08x %08x %08x %08x %08x %08x %.17g %.17g %08x %08x %08x\n",bits(a),bits(b),bits(c),bits(d),bits(w[0]),bits(w[1]),bits(w[2]),bits(w[3]),bits(area),bits(q),sx,sy,bits(inset),bits(x),bits(y));n++;
 }fprintf(stderr,"%d cases\n",n);return 0;}

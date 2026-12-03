// Independent ARM arithmetic witness for the reconstructed callback operands.
// Not a live renderer callback or a source-footprint measurement.
#include <arm_neon.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>
#include <math.h>
static uint32_t seed=0x8f134c9b;
static uint32_t next(void){seed^=seed<<13;seed^=seed>>17;seed^=seed<<5;return seed;}
static uint32_t word(float f){uint32_t w;memcpy(&w,&f,4);return w;}
static float value(void){return ldexpf((float)(next()&0xffffff),-24+(int)(next()%81)-40);}
static float bgra(uint32_t b,uint32_t g,uint32_t r,uint32_t a){
 if(!a)return -1;
 float x=(float)r*.2126f;
 x=fmaf((float)g,.7152f,x);x=fmaf((float)b,.0722f,x);
 return fminf(1,x/(float)a);
}
static float rgba(float r,float g,float b,float a,float scale){
 if(!a)return -1;
 double x=fma((double)g,.7152,(double)r*.2126)+(double)b*.0722;
 return (float)((x*(double)scale)/(double)a);
}
static float tiles(const float *p,int n,float scale){
 float32x4_t v0=vdupq_n_f32(0),v1=v0,v2=v0,v3=v0;
 for(int i=0;i<n;i+=8){
  v1=vaddq_f32(v1,vld1q_f32(p+2*i));
  v0=vaddq_f32(v0,vld1q_f32(p+2*i+4));
  v2=vaddq_f32(v2,vld1q_f32(p+2*i+8));
  v3=vaddq_f32(v3,vld1q_f32(p+2*i+12));
 }
 float32x4_t v5=vextq_f32(v0,v0,2);
 float32x4_t a=vaddq_f32(vuzp2q_f32(v1,v5),vrev64q_f32(vuzp2q_f32(v2,v3)));
 float32x4_t l=vaddq_f32(vuzp1q_f32(v1,v5),vrev64q_f32(vuzp1q_f32(v2,v3)));
 a=vpaddq_f32(a,a);l=vpaddq_f32(l,l);
 float alpha=vgetq_lane_f32(a,0)+vgetq_lane_f32(a,1);
 float lum=vgetq_lane_f32(l,0)+vgetq_lane_f32(l,1);
 return alpha==0?-1:(scale*lum)/alpha;
}
int main(void){
 for(int i=0;i<4096;i++){uint32_t b=next()&255,g=next()&255,r=next()&255,a=i%47?next()&255:0;printf("b %u %u %u %u %08x\n",b,g,r,a,word(bgra(b,g,r,a)));}
 for(int i=0;i<4096;i++){float r=value(),g=value(),b=value(),a=i%47?value()+.000001f:0,s=value();printf("r %08x %08x %08x %08x %08x %08x\n",word(r),word(g),word(b),word(a),word(s),word(rgba(r,g,b,a,s)));}
 for(int i=0;i<256;i++){int n=8*(1+next()%4);float s=value(),v[64];for(int j=0;j<n;j++){v[2*j]=value();v[2*j+1]=i%31?value():0;}printf("t %08x %d",word(s),n);for(int j=0;j<2*n;j++)printf(" %08x",word(v[j]));printf(" %08x\n",word(tiles(v,n,s)));}
}

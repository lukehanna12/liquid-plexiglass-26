// Independent ARM NEON and scalar arithmetic transcription, not a live
// renderer callback. Split seeds and signed inputs test finite control flow.
#include <arm_neon.h>
#include <stdint.h>
#include <stdlib.h>
#include <stdio.h>
#include <string.h>
#include <math.h>
static uint32_t seed;
static uint32_t next(void){seed^=seed<<13;seed^=seed>>17;seed^=seed<<5;return seed;}
static uint32_t word(float f){uint32_t w;memcpy(&w,&f,4);return w;}
static float value(void){
 float x=ldexpf((float)(next()&0xffffff),-24+(int)(next()%81)-40);
 return next()&1?-x:x;
}
static float rgba(float r,float g,float b,float a,float scale){
 if(a<=0)return -1;
 double x=fma((double)g,.7152,(double)r*.2126)+(double)b*.0722;
 return (float)((x*(double)scale)/(double)a);
}
static float tiles(const float *p,int n,float scale){
 float32x4_t v0=vdupq_n_f32(0),v1=v0,v2=v0,v3=v0;
 for(int i=0;i+8<=n;i+=8){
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
 if(alpha<=0)return -1;
 float lum=vgetq_lane_f32(l,0)+vgetq_lane_f32(l,1);
 return (scale*lum)/alpha;
}
int main(int argc,char**argv){
 int split=argc>1?atoi(argv[1]):0;seed=split?0xc2a47b81:0x5b914c37;
 for(int i=0;i<4096;i++){
  float r=value(),g=value(),b=value(),a=fabsf(value()),s=value();
  if(i%7==0)a=-a;if(i%19==0)a=0;if(i%29==0)a=-0.0f;
  if(i%11==0){r=1;g=-.2126f/.7152f;b=0;s=1;}
  float o=rgba(r,g,b,a,s);
  if(isfinite(o))printf("r %08x %08x %08x %08x %08x %08x\n",word(r),word(g),word(b),word(a),word(s),word(o));
 }
 for(int i=0;i<2048;i++){
  int n=i%97,len=n+7;float s=value(),v[208];
  for(int j=0;j<len;j++){v[2*j]=value();v[2*j+1]=(i%3==0?value():fabsf(value()));}
  if(i%17==0)for(int j=0;j<len;j++)v[2*j+1]=-fabsf(v[2*j+1]);
  if(i%19==0)for(int j=0;j<len;j++)v[2*j+1]=0;
  float o=tiles(v,n,s);
  if(!isfinite(o))continue;
  printf("t %08x %d %d",word(s),n,len);
  for(int j=0;j<2*len;j++)printf(" %08x",word(v[j]));
  printf(" %08x\n",word(o));
 }
}

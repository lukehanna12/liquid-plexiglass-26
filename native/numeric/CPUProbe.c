// Owned AArch64 arithmetic only; never attaches to system or Glass processes.
#include <stdint.h>
#include <stdio.h>
#include <string.h>
#include <inttypes.h>
#include <math.h>
static float f32(uint32_t v){float x;memcpy(&x,&v,4);return x;}
static double f64(uint64_t v){double x;memcpy(&x,&v,8);return x;}
static uint32_t w32(float x){uint32_t v;memcpy(&v,&x,4);return v;}
static uint64_t w64(double x){uint64_t v;memcpy(&v,&x,8);return v;}
int main(void){
#if !defined(__aarch64__)
 return 2;
#else
 uint64_t fpcr; __asm__ volatile("mrs %0, fpcr":"=r"(fpcr));
 fprintf(stderr,"FPCR %016" PRIx64 "\n",fpcr);
 unsigned op; uint64_t a,b,c;
 while(scanf("%u %" SCNx64 " %" SCNx64 " %" SCNx64,&op,&a,&b,&c)==4){
  uint64_t out=0; float x=f32((uint32_t)a),y=f32((uint32_t)b),z=f32((uint32_t)c),s;
  double u=f64(a),v=f64(b),w=f64(c),d;
  switch(op){
   case 0: __asm__("fmadd %s0,%s1,%s2,%s3":"=w"(s):"w"(x),"w"(y),"w"(z));out=w32(s);break;
   case 1: __asm__("fmadd %d0,%d1,%d2,%d3":"=w"(d):"w"(u),"w"(v),"w"(w));out=w64(d);break;
   case 2: __asm__("fcvt %s0,%d1":"=w"(s):"w"(u));out=w32(s);break;
   case 3: __asm__("fadd %s0,%s1,%s2":"=w"(s):"w"(x),"w"(y));out=w32(s);break;
   case 4: __asm__("fmul %s0,%s1,%s2":"=w"(s):"w"(x),"w"(y));out=w32(s);break;
   case 5: __asm__("fdiv %s0,%s1,%s2":"=w"(s):"w"(x),"w"(y));out=w32(s);break;
   case 6: __asm__("frinta %d0,%d1":"=w"(d):"w"(u));out=w64(d);break;
   case 7: __asm__("ucvtf %s0,%w1":"=w"(s):"r"((uint32_t)a));out=w32(s);break;
   case 8: { _Float16 h; __asm__("fcvt %h0,%d1":"=w"(h):"w"(u));uint16_t bits;memcpy(&bits,&h,2);out=bits;break; }
   case 9: { _Float16 h; __asm__("fcvt %h0,%s1":"=w"(h):"w"(x));uint16_t bits;memcpy(&bits,&h,2);out=bits;break; }
   case 10: __asm__("fsqrt %s0,%s1":"=w"(s):"w"(x));out=w32(s);break;
   default:return 3;
  }
  printf("%016" PRIx64 "\n",out);
 }
 return ferror(stdin)||ferror(stdout);
#endif
}

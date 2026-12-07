#include <math.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
static uint64_t word(double x){uint64_t u;memcpy(&u,&x,8);return u;}
static double value(uint64_t u){double x;memcpy(&x,&u,8);return x;}
static double (* volatile one_sin)(double)=sin;
static double (* volatile one_cos)(double)=cos;
int main(void){
 unsigned long long u;
 while(scanf("%llx",&u)==1){
  double x=value((uint64_t)u),s,c;
  __sincos(x,&s,&c);
  printf("%016llx %016llx %016llx %016llx %016llx\n",u,(unsigned long long)word(one_sin(x)),(unsigned long long)word(one_cos(x)),(unsigned long long)word(s),(unsigned long long)word(c));
 }
}

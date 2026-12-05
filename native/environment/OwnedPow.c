#include <math.h>
#include <stdio.h>
#include <stdint.h>
#include <string.h>
static float f(uint32_t v){float x;memcpy(&x,&v,4);return x;}
static uint32_t w(float x){uint32_t v;memcpy(&v,&x,4);return v;}
int main(){unsigned a,b;while(scanf("%x %x",&a,&b)==2)printf("%08x\n",w(powf(f(a),f(b))));}

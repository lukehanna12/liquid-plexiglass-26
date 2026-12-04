/* Independent native CPU arithmetic witness for the resolved scalar gate.
   Not a call to the private animation context or proof of its input selection. */
#include <stdint.h>
#include <stdio.h>
#include <string.h>
#include <math.h>
static uint32_t seed=0x82f61a9d;
static uint32_t next(void){seed=seed*1664525u+1013904223u;return seed;}
static uint32_t bits(float x){uint32_t b;memcpy(&b,&x,4);return b;}
static float from(uint32_t b){float x;memcpy(&x,&b,4);return x;}
static double squared(float x){volatile float n=x*x;return (double)n;}
static int finish(float delta,float p,float v,float a){
    double v2=squared(v),a2=squared(a);
    if((v2>a2?v2:a2)>0.0036)return 0;
    volatile float tolerance=delta*(float)0.01;
    double limit=squared(tolerance);
    if(limit<=0)return 1;
    volatile float residual=delta-p;
    return limit>=squared(residual);
}
static void emit(float d,float p,float v,float a){
    printf("%08x %08x %08x %08x %d\n",bits(d),bits(p),bits(v),bits(a),finish(d,p,v,a));
}
int main(void){
    emit(.78125f,.7734375f,0,0); /* exact inclusive residual equality */
    emit(.78125f,nextafterf(.7734375f,-INFINITY),0,0);
    emit(.78125f,nextafterf(.7734375f,INFINITY),0,0);
    emit(0,0,0,0);
    emit(0,0,.07f,0);
    emit(0,0,0,.07f);
    for(int i=0;i<4096;i++){
        float d=(float)((int32_t)(next()>>8)-8388608)/8388608.f;
        float v=from(bits(.06f)+(int32_t)(next()%17)-8);
        float a=(i&1)?from(bits(.06f)+(int32_t)(next()%17)-8):0;
        if(i&2)v=-v;
        if(i&4)a=-a;
        float p=d-d*.01f;
        for(unsigned j=0,n=next()%5;j<n;j++)p=nextafterf(p,(i&8)?INFINITY:-INFINITY);
        if(i&16)v=0;
        emit(d,p,v,a);
    }
    return 0;
}

#include <stdio.h>
#include <stdlib.h>
#include <stdint.h>
#include <string.h>
#include <math.h>
#include <assert.h>
static void hex(const void *data,size_t n,char *out){const unsigned char*p=data;for(size_t i=0;i<n;i++)sprintf(out+2*i,"%02x",p[i]);out[2*n]=0;}
static void unhex(const char *s,unsigned char *b,size_t n){for(size_t i=0;i<n;i++){unsigned u;assert(sscanf(s+2*i,"%2x",&u)==1);b[i]=(unsigned char)u;}}
static void vec(const char*s,double*v,int n){for(int i=0;i<n;i++){char*e;v[i]=strtod(s,&e);assert(e!=s);s=e+1;}}
static void axis(double a,double b,double o,double z,float scale,float h,double threshold,int split,const char*p,const char*q){
 double pos[6];float sdf[6];int n=0;double lo=(double)(float)fmin(a,o),hi=(double)(float)fmax(b,z);
 pos[n]=lo;sdf[n++]=(float)fma(lo-a,(double)scale,-(double)h);pos[n]=a;sdf[n++]=-h;
 if(split){float cut=(float)fmin(threshold,(double)h),step=cut/scale;pos[n]=a+(double)step;sdf[n++]=-h+cut;pos[n]=b-(double)step;sdf[n++]=h-cut;}
 pos[n]=b;sdf[n++]=h;pos[n]=hi;sdf[n++]=(float)fma(hi-b,(double)scale,(double)h);
 char h1[97],h2[49];hex(pos,n*8,h1);hex(sdf,n*4,h2);assert(!strcmp(h1,p)&&!strcmp(h2,q));
}
int main(int argc,char**argv){
 assert(argc==2);FILE*f=fopen(argv[1],"r");assert(f);char line[8192];int count=0;
 while(fgets(line,sizeof line,f)){
  char*a[16];int n=0;for(char*t=strtok(line," \n");t;t=strtok(NULL," \n")){assert(n<16);a[n++]=t;}assert(n==16);
  int m=atoi(a[0]),flags=atoi(a[1]);float scale=strtof(a[2],0);double shape[4],face[4],shift[4];vec(a[3],shape,4);vec(a[4],face,4);vec(a[5],shift,4);
  float hw=(float)(face[2]*(double)scale)*.5f,hh=(float)(face[3]*(double)scale)*.5f;
  float prefix[12]={hw,hh,(float)m,0,1,0,0,1,0,0,0,0};double extent;
  if(m==4){double scaled=shape[0]*(double)scale;extent=scaled*(flags?1.528665:1.);prefix[10]=(float)scaled;
   for(int i=0;i<2;i++)prefix[8+i]=flags?(float)fmax(0.,fmin(1.,(double)(prefix[i]+prefix[i])*(-0x1.721e8a7a4b61bp+0)/extent+0x1.721e8a7a4b61bp+1)):1.f;
  }else{assert(m==5);float mx=0;for(int i=0;i<4;i++){float v=(float)shape[i]*scale;mx=fmaxf(mx,v);prefix[8+i]=flags?-v:v;}extent=(double)mx*(flags?1.528665:1.);}
  assert(extent==strtod(a[7],0));char s[529];hex(prefix,48,s);assert(!strcmp(s,a[9]));
  int split=extent<(double)fmaxf(hw,hh);assert(!strcmp(a[8],split?"split-shifted":"whole-shifted"));
  axis(face[0],face[0]+face[2],shift[0],shift[0]+shift[2],scale,hw,extent,split,a[10],a[12]);
  axis(face[1],face[1]+face[3],shift[1],shift[1]+shift[3],scale,hh,extent,split,a[11],a[13]);
  unsigned char binding[264];unhex(a[14],binding,264);int modes[3]={m,-m,m-4};int args[3]={split?16:4,split?64:32,20};int passes=split?3:2;char expected[2000]="";size_t used=0;
  for(int j=0;j<passes;j++){memcpy(binding,prefix,48);float mode=(float)modes[j];memcpy(binding+8,&mode,4);hex(binding,264,s);used+=(size_t)sprintf(expected+used,"%s%d,%d,%d,%s",j?";":"",modes[j],args[j],split?36:16,s);}
  assert(!strcmp(expected,a[15]));count++;
 }
 fclose(f);printf("C exact native replay: %d invocations\n",count);return 0;
}

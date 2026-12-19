#include <stdint.h>
#include <stdlib.h>
#include <math.h>
#define W 21600
#define H 10800
#define N ((int64_t)W*H)
static inline int cod(float h){ if(h>=-400&&h<400) return (int)floorf(h);
  return h>0? 400+(int)floorf(400*logf(h/400)) : -400-(int)ceilf(400*logf(-h/400)); }
/* tipo: 0 tierra, 1 océano actual, 2 lago */
void run(const float*z,const uint8_t*cov,const uint8_t*lag,int16_t*c,int16_t*f,uint8_t*t){
  int32_t*q=malloc(N*4),*nx=malloc(N*4); int64_t a=0,b=0;
  #pragma omp parallel for
  for(int64_t i=0;i<N;i++){ float h=z[i]; int x=i%W,y=i/W; double lo=-180+(x+.5)/60,la=90-(y+.5)/60;
    int casp=!cov[i]&&lo>46&&lo<55.2&&la>36&&la<47.8; t[i]=0;
    if(lag[i]>=5||casp) t[i]=2;
    else if(!cov[i]&&h<10){ if(h>-1)h=-1; t[i]=1; }
    c[i]=cod(h); f[i]=32767; }
  for(int64_t i=0;i<N;i++) if(t[i]==1) q[b++]=i;
  #define VEC for(int dy=-1;dy<=1;dy++)for(int dx=-1;dx<=1;dx++){ int yy=y+dy,xx=(x+dx+W)%W; if(yy<0||yy>=H||(!dx&&!dy))continue; int64_t j=(int64_t)yy*W+xx;
  while(a<b){ int64_t i=q[a++]; int x=i%W,y=i/W; VEC if(t[j]==0&&c[j]<0&&!(cov[j]>=5&&c[j]>=-15)){t[j]=1;q[b++]=j;} } }
  int32_t hd[4096]; for(int k=0;k<4096;k++)hd[k]=-1;
  for(int64_t k=0;k<b;k++){ int64_t i=q[k]; f[i]=c[i]; }
  for(int64_t k=0;k<b;k++){ int64_t i=q[k]; int x=i%W,y=i/W; VEC if(f[j]==32767){ int v=c[j]>0?c[j]:0; f[j]=v; nx[j]=hd[v]; hd[v]=j; } } }
  for(int k=0;k<4096;k++) while(hd[k]>=0){ int64_t i=hd[k]; hd[k]=nx[i]; int x=i%W,y=i/W;
    VEC if(f[j]==32767){ int v=c[j]>k?c[j]:k; f[j]=v; nx[j]=hd[v]; hd[v]=j; } } }
  free(q);free(nx); }

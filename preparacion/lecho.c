#include <stdint.h>
#include <stdlib.h>
#include <math.h>
static inline int cod(float h){ if(h>=-400&&h<400) return (int)floorf(h); return h>0? 400+(int)floorf(400*logf(h/400)) : -400-(int)ceilf(400*logf(-h/400)); }
void codv(const float*z,int16_t*c,int64_t n){ for(int64_t i=0;i<n;i++) c[i]=cod(z[i]); }
/* cota de inundación sin hielo: camino de menor altura desde el océano abierto (mar=1). Da la vuelta en x si gira=1 */
void corre(const int16_t*c,const uint8_t*mar,int W,int H,int gira,int16_t*f){
  int64_t N=(int64_t)W*H; int32_t*nx=malloc(N*4),hd[4096]; for(int k=0;k<4096;k++)hd[k]=-1;
  for(int64_t i=0;i<N;i++){ f[i]=32767; if(mar[i]){ f[i]=-2048; nx[i]=hd[0]; hd[0]=i; } }
  for(int k=0;k<4096;k++) while(hd[k]>=0){ int64_t i=hd[k]; hd[k]=nx[i]; int x=i%W,y=i/W;
    for(int dy=-1;dy<=1;dy++)for(int dx=-1;dx<=1;dx++){ int yy=y+dy,xx=x+dx; if(yy<0||yy>=H||(!dx&&!dy))continue; if(xx<0||xx>=W){ if(!gira)continue; xx=(xx+W)%W; }
      int64_t j=(int64_t)yy*W+xx; if(f[j]==32767){ int v=c[j]+2048; if(v<k)v=k; f[j]=v-2048; nx[j]=hd[v]; hd[v]=j; } } }
  for(int64_t i=0;i<N;i++) if(f[i]<0||f[i]==32767) f[i]=f[i]==32767?(c[i]>0?c[i]:0):c[i];
  free(nx); }

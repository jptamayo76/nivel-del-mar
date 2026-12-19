#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
static inline int cod(float h){ if(h>=-400&&h<400) return (int)floorf(h); return h>0? 400+(int)floorf(400*logf(h/400)) : -400-(int)ceilf(400*logf(-h/400)); }
void codv(const float*z,int16_t*c,int64_t n){ for(int64_t i=0;i<n;i++) c[i]=cod(z[i]); }
static int cmp(const void*a,const void*b){ float x=*(float*)a,y=*(float*)b; return (x>y)-(x<y); }
/* cobertura 0..9 de polígonos (regla par-impar) en las filas r0..r1; e: x0,y0,x1,y1 en celdas */
void raster(const double*e,int64_t n,int r0,int r1,int W,uint8_t*out){
  const int S=3; int R=(r1-r0)*S; int64_t*k=calloc(R+1,8);
  for(int pasada=0;pasada<1;pasada++) for(int64_t i=0;i<n;i++){ double a=e[i*4+1],b=e[i*4+3]; if(a>b){double t=a;a=b;b=t;} if(b<r0||a>=r1)continue;
    int s0=(int)ceil((a-r0)*S-.5),s1=(int)ceil((b-r0)*S-.5); if(s0<0)s0=0; if(s1>R)s1=R; for(int s=s0;s<s1;s++)k[s+1]++; }
  for(int s=0;s<R;s++)k[s+1]+=k[s]; float*x=malloc((k[R]+1)*4); int64_t*p=malloc(R*8); memcpy(p,k,R*8);
  for(int64_t i=0;i<n;i++){ double x0=e[i*4],y0=e[i*4+1],x1=e[i*4+2],y1=e[i*4+3]; double a=y0<y1?y0:y1,b=y0<y1?y1:y0; if(b<r0||a>=r1)continue;
    int s0=(int)ceil((a-r0)*S-.5),s1=(int)ceil((b-r0)*S-.5); if(s0<0)s0=0; if(s1>R)s1=R; for(int s=s0;s<s1;s++){ double y=r0+(s+.5)/S; x[p[s]++]=x0+(y-y0)*(x1-x0)/(y1-y0); } }
  float*ac=malloc((W+2)*4);
  for(int r=0;r<r1-r0;r++){ memset(ac,0,(W+2)*4);
    for(int s=r*S;s<(r+1)*S;s++){ int64_t a=k[s],b=k[s+1]; qsort(x+a,b-a,4,cmp);
      for(int64_t j=a;j+1<b;j+=2){ float u=x[j],v=x[j+1]; if(u<0)u=0; if(v>W)v=W; if(v<=u)continue; int iu=(int)u,iv=(int)v; if(iu==iv)ac[iu]+=v-u; else{ ac[iu]+=iu+1-u; for(int i=iu+1;i<iv;i++)ac[i]+=1; ac[iv]+=v-iv; } } }
    for(int i=0;i<W;i++){ float q=ac[i]*3; int v=(int)(q+.5f); out[(int64_t)r*W+i]=q>.05f&&v==0?1:v>9?9:v; } }
  free(k);free(x);free(p);free(ac); }
/* inundación local: borde con la cota del modelo global de 1' (fc,cc) */
void run2(int16_t*c,const uint8_t*cov,const uint8_t*lag,const int16_t*cc,const int16_t*fc,int W,int H,int16_t*f,uint8_t*t){
  int64_t N=(int64_t)W*H; int32_t*q=malloc(N*4),*nx=malloc(N*4); int64_t a=0,b=0;
  for(int64_t i=0;i<N;i++){ t[i]=0; if(lag[i]>=5)t[i]=2; else if(!cov[i]&&c[i]<10){ if(c[i]>-1)c[i]=-1; t[i]=1; q[b++]=i; } f[i]=32767; }
  #define VEC for(int dy=-1;dy<=1;dy++)for(int dx=-1;dx<=1;dx++){ int yy=y+dy,xx=x+dx; if(yy<0||yy>=H||xx<0||xx>=W||(!dx&&!dy))continue; int64_t j=(int64_t)yy*W+xx;
  while(a<b){ int64_t i=q[a++]; int x=i%W,y=i/W; VEC if(t[j]==0&&c[j]<0&&!(cov[j]>=5&&c[j]>=-15)){t[j]=1;q[b++]=j;} } }
  int32_t hd[4096]; for(int k=0;k<4096;k++)hd[k]=-1;
  #define PON(j,v) { f[j]=v; nx[j]=hd[v]; hd[v]=j; }
  for(int64_t k=0;k<b;k++) f[q[k]]=c[q[k]];
  for(int64_t k=0;k<b;k++){ int64_t i=q[k]; int x=i%W,y=i/W; VEC if(f[j]==32767){ int v=c[j]>0?c[j]:0; PON(j,v) } } }
  for(int y=0;y<H;y++)for(int x=0;x<W;x+=(y==0||y==H-1)?1:W-1){ int64_t j=(int64_t)y*W+x; if(f[j]==32767){ int v=c[j]>0?c[j]:0; if(fc[j]-cc[j]>=2&&fc[j]>v)v=fc[j]; PON(j,v) } }
  for(int k=0;k<4096;k++) while(hd[k]>=0){ int64_t i=hd[k]; hd[k]=nx[i]; int x=i%W,y=i/W; VEC if(f[j]==32767){ int v=c[j]>k?c[j]:k; PON(j,v) } } }
  free(q);free(nx); }

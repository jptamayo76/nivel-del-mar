# nivel 4: 30" (16x8 mosaicos de 2700); nivel 5: 15" (32x16) solo tierras bajas y mar somero; (0,0,0) = sin dato, se ve el nivel inferior
import numpy as np,ctypes,os,sys,time,json
from multiprocessing import Pool
from PIL import Image
from scipy.ndimage import uniform_filter,binary_erosion
W,H,T,M=86400,36000,2700,120; D='trabajo/'; SAL=D+'m45/'; P=ctypes.c_void_p; lib=ctypes.CDLL(os.path.abspath('src/fino.so'))
BAJO=int(os.environ.get('BAJO','100'))
def suave(c,n):
    h,w=c.shape; m=c.reshape(h//n,n,w//n,n).mean((1,3)); m=np.pad(m,1,mode='edge'); u=(np.arange(h)+.5)/n+.5; i=u.astype(int); f=(u-i)[:,None]; v=(np.arange(w)+.5)/n+.5; j=v.astype(int); g=(v-j)[None]
    a=m[i]*(1-f)+m[i+1]*f; return a[:,j]*(1-g)+a[:,j+1]*g
e=lambda v,a,b:np.clip((v-a)/(b-a),0,1)
q=lambda K:np.where(K>400,400+(K-400)//8*8,np.where(K>150,150+(K-150)//4*4,np.where(K>40,40+(K-40)//2*2,K)))
qm=lambda K:-np.where(K>400,400+(K-400+15)//16*16,np.where(K>150,150+(K-150+7)//8*8,np.where(K>30,30+(K-30+1)//2*2,K)))
K0=float(os.environ.get('K0','5'))
def ajusta(z,oc,base):  # paso de cuantización según lo abrupto del entorno (potencias de 2)
    a=z.astype(np.float32); gy,gx=np.abs(np.gradient(a)); g=uniform_filter(np.maximum(gx,gy),5); st=2**np.clip(np.floor(np.log2(np.maximum(g,.1)/K0)),0,6).astype(np.int32)
    v=np.round(a/st).astype(np.int32)*st; return np.where(st>1,np.where(oc,np.minimum(v,-1),np.where(z>=0,np.maximum(v,0),v)),z)
MT=np.array([c if abs(c)<=400 else np.sign(c)*400*np.exp((abs(c)-400)/400) for c in range(-2048,2048)],np.float32)
def honda(z,f):  # solo cuencas cerradas que importan: los hoyos menores de montaña son ruido y pesan mucho
    a,b=MT[z+2048],MT[f+2048]; return b-a>np.where(b>400,100,np.where(b>150,12,np.where(b>60,4,1.5)))
def rgb(z,f,lago,val):
    z=z+2048; d=np.clip(f-(z-2048),0,2047); p=np.stack([z&255,(z>>8)|((d>>8)<<4)|(lago<<7),d&255],2); p[~val]=0; return p.astype(np.uint8)
def guarda(n,p): Image.fromarray(p).save(SAL+n,lossless=True,quality=int(os.environ.get('QW','75')),method=4,exact=True); return os.path.getsize(SAL+n)
def bloque(a):
    X,Y=a; B=2*T; y0=Y*B; ys=np.arange(y0-M,y0+B+M); ok=ys<H; yc=np.clip(ys,0,H-1); xs=np.arange(X*B-M,X*B+B+M)%W
    cv=np.memmap(D+'cov.u8',np.uint8,'r',shape=(H,W))
    if not (np.asarray(cv[max(0,y0):min(H,y0+B),X*B:X*B+B])&15).any(): return []
    v=cv[yc[0]:yc[-1]+1][:,xs][yc-yc[0]]; c=np.ascontiguousarray(np.memmap(D+'c15.i16',np.int16,'r',shape=(H,W))[yc[0]:yc[-1]+1][:,xs][yc-yc[0]]).copy()
    cov=np.ascontiguousarray(v&15); lag=np.ascontiguousarray(v>>4); h,w=c.shape; f=np.empty((h,w),np.int16); t=np.empty((h,w),np.uint8)
    g=lambda n:np.ascontiguousarray(np.load(f'raw/{n}.npy',mmap_mode='r')[yc//4][:,xs//4]); cc,fc=g('c'),g('f')
    lib.run2(*[P(k.ctypes.data) for k in(c,cov,lag,cc,fc)],w,h,P(f.ctypes.data),P(t.ctypes.data)); out=[]
    # --- 30"
    r=lambda A:A.reshape(h//2,2,w//2,2).transpose(0,2,1,3).reshape(h//2,w//2,4)
    f2=np.sort(r(f),2)[:,:,2].astype(np.int32); cr=r(c).astype(np.float32); oc=f2<0; l2=(r((t==2).astype(np.uint8)).sum(2)>=2).astype(np.int32)&~oc
    z2=np.where(oc,np.minimum(cr.mean(2),-1),np.maximum(cr,np.where(r(f)<0,0,-9999)).mean(2)); s=suave(z2,2); p=e(-z2,120,220); z2=np.where(oc,np.minimum(z2*(1-p)+s*p,-1),z2); z2=np.round(z2).astype(np.int32); z0=z2; z2=ajusta(z2,oc,0)
    zq=np.where(oc,qm(-z2),q(z2)); fq=np.where(oc,zq,np.where(honda(z0,f2),np.maximum(q(f2),zq),np.maximum(zq,0))); bajo=np.where(f<0,c>-30,f<BAJO)&ok[:,None]; val=np.repeat(ok[::2,None],w//2,1)&~binary_erosion(r(bajo).all(2),iterations=3)&~(oc&(z0<-220)); k=slice(M//2-1,-M//2+1)
    out.append((4,X,Y,guarda(f'4-{X}-{Y}.webp',rgb(zq,fq,l2,val)[k,k])))
    # --- 15"
    oc=f<0; s=suave(c,2); p=e(-c.astype(np.float32),12,30); z=np.where(oc,np.minimum(np.round(c*(1-p)+s*p),-1),c).astype(np.int32); z0=z; z=ajusta(z,oc,0); zq=np.where(oc,qm(-z),q(z)); F=f.astype(np.int32); fq=np.where(oc,zq,np.where(honda(z0,F),np.maximum(q(F),zq),np.maximum(zq,0)))
    val=np.where(oc,c>-30,f<BAJO)&ok[:,None]; R=rgb(zq,fq,(t==2).astype(np.int32),val)
    for j in(0,1):
        for i in(0,1):
            b=(slice(M+j*T-1,M+(j+1)*T+1),slice(M+i*T-1,M+(i+1)*T+1)); n=(val[b]&~oc[b]).mean()
            if n>.0004: out.append((5,X*2+i,Y*2+j,guarda(f'5-{X*2+i}-{Y*2+j}.webp',R[b])))
    return out
if __name__=='__main__':
    t=time.time(); J=[tuple(map(int,a.split(','))) for a in sys.argv[1:]] or [(x,y) for y in range(1,7) for x in range(16)]
    with Pool(16) as p: R=[r for l in p.imap_unordered(bloque,J,1) for r in l]
    for l in(4,5): s=[r[3]/2**20 for r in R if r[0]==l]; print('nivel',l,len(s),'archivos',round(sum(s),1),'MiB max',round(max(s or [0]),1)); print([(y,round(sum(r[3] for r in R if r[0]==l and r[2]==y)/2**20,1)) for y in range(14)])
    print(round(time.time()-t))

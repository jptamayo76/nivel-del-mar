import numpy as np,io,os,sys
from multiprocessing import Pool
from PIL import Image
W,H,T=21600,10800,1350
c=np.load('raw/c.npy',mmap_mode='r');f=np.load('raw/f.npy',mmap_mode='r');t=np.load('raw/t.npy',mmap_mode='r')
def red(a,n):
    if n==1: return np.asarray(a)
    h,w=a.shape; b=a.reshape(h//n,n,w//n,n).transpose(0,2,1,3).reshape(h//n,w//n,n*n)
    return np.partition(b,n*n//2,axis=2)[:,:,n*n//2]
def franja(a):
    n,y0=a; s=slice(y0,y0+1080); return red(c[s],n),red(f[s],n),red((t[s]==2).astype(np.uint8),n)
def nivel(n,pool):
    r=pool.map(franja,[(n,y) for y in range(0,H,1080)],1) if n>1 else None
    C,F,L=(np.concatenate([x[k] for x in r]) for k in range(3)) if r else (np.array(c),np.array(f),np.array(t)==2)
    o=F<0; K=C.copy()  # menos precisión donde no se nota: fondo profundo (1 %) y montaña (0,5 %)
    C=np.where(o&(K<-400),-400-(-(K+400)+3)//4*4,np.where(K>400,400+(K-400)//2*2,K)).astype(np.int16); F=np.where(o,C,np.maximum(np.where(F>400,400+(F-400)//2*2,F),C))
    z=(C.astype(np.int32)+2048); d=np.clip(F.astype(np.int32)-C,0,2047); L=L.astype(np.int32)
    return np.stack([z&255,(z>>8)|((d>>8)<<4)|(L<<7),d&255],2).astype(np.uint8)
def guarda(a):
    l,x,y=a; r=np.load(f'raw/L{l}.npy',mmap_mode='r'); h,w=r.shape[:2]
    if l==0: p=np.array(r)
    else:
        ys=np.clip(np.arange(y*T-1,(y+1)*T+1),0,h-1); xs=np.arange(x*T-1,(x+1)*T+1)%w; p=r[ys][:,xs]
    n=f'sitio/m/{l}-{x}-{y}.webp'; Image.fromarray(p).save(n,lossless=True,quality=60,method=4,exact=True)
    assert (np.asarray(Image.open(n).convert('RGB'))==p).all(); return l,os.path.getsize(n)
if __name__=='__main__':
    with Pool(12) as P:
        for l,n in enumerate((8,4,2,1)): np.save(f'raw/L{l}.npy',nivel(n,P))
        J=[(0,0,0)]+[(l,x,y) for l in(1,2,3) for y in range(2**l) for x in range(2**(l+1))]
        R=P.map(guarda,J,1)
    for l in range(4): v=[s for k,s in R if k==l]; print(l,len(v),sum(v)/1e6,max(v)/1e6)
    hi=np.load('raw/hielo.npy',mmap_mode='r').reshape(1350,8,2700,8).mean((1,3))/9*255
    Image.fromarray(hi.astype(np.uint8)).save('sitio/m/hielo.png',optimize=True); print(os.path.getsize('sitio/m/hielo.png'))

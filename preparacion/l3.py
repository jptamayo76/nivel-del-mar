# nivel 2 y 3 más livianos: mismo dato, menos precisión en el fondo marino y la montaña
import numpy as np,sys,os; sys.path.insert(0,'src')
from multiprocessing import Pool
from PIL import Image
D='trabajo/m45/'
import l_dos as m
def f(a):
    l,x,y=a; r=np.load(f'raw/L{l}.npy',mmap_mode='r'); h,w=r.shape[:2]; T=1350; ys=np.clip(np.arange(y*T-5,(y+1)*T+5),0,h-1); xs=np.arange(x*T-5,(x+1)*T+5)%w; p=r[ys][:,xs].astype(np.int32)
    z=p[...,0]+(p[...,1]&15)*256-2048; F=z+(p[...,1]>>4&7)*256+p[...,2]; lg=p[...,1]>>7; oc=F<0; s=m.suave(z,2); k=m.e(-z,250,420); zz=np.where(oc,np.minimum(np.round(z*(1-k)+s*k),-1),z).astype(np.int32)
    z0=z; zz=m.ajusta(zz,oc,0); zq=np.where(oc,m.qm(-zz),m.q(zz)); fq=np.where(oc,zq,np.where(m.honda(z0,F),np.maximum(m.q(F),zq),np.maximum(zq,0))); P=m.rgb(zq,fq,lg,np.ones(z.shape,bool))[4:-4,4:-4]; n=f'{l}-{x}-{y}.webp'; return l,m.guarda(n,P),os.path.getsize('docs/m/'+n)
if __name__=='__main__':
    J=[(l,x,y) for l in(2,3) for y in range(2**l) for x in range(2**(l+1))]
    with Pool(16) as p: R=p.map(f,J,1)
    for l in(2,3): print(l,[round(sum(r[i] for r in R if r[0]==l)/2**20,1) for i in(1,2)])

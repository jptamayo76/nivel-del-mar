# mosaicos de 15" (nivel 4): 32 columnas x 13 filas de 2700 celdas
import numpy as np,ctypes,os,sys,time,tifffile,re,json
from multiprocessing import Pool
from PIL import Image
W,H,T,M=86400,36000,2700,120; D='trabajo/'; P=ctypes.c_void_p; lib=ctypes.CDLL(os.path.abspath('src/fino.so'))
SAL=os.environ.get('SAL','docs/m/')
def fuente(n):
    ns,a,ew,o=re.match(r'.*15s_([NS])(\d\d)([EW])(\d{3})_',n).groups(); la=int(a)*(1 if ns=='N' else -1); lo=int(o)*(1 if ew=='E' else -1)
    z=np.ascontiguousarray(tifffile.imread('f15/'+n).astype(np.float32)); c=np.empty(z.shape,np.int16); lib.codv(P(z.ctypes.data),P(c.ctypes.data),ctypes.c_int64(z.size))
    C=np.memmap(D+'c15.i16',np.int16,'r+',shape=(H,W)); y,x=(90-la)*240,(lo+180)*240; C[y:y+3600,x:x+3600]=c; return z.shape
def base(r):  # relleno con el modelo de 1'
    C=np.memmap(D+'c15.i16',np.int16,'r+',shape=(H,W)); c=np.load('raw/c.npy',mmap_mode='r'); C[r*4:r*4+400]=np.asarray(c[r:r+100]).repeat(4,0).repeat(4,1)
def suave(c,n=4):  # fondo profundo: media de 1' interpolada, pesa mucho menos
    h,w=c.shape; m=c.reshape(h//n,n,w//n,n).mean((1,3)); m=np.pad(m,1,mode='edge'); u=(np.arange(h)+.5)/n+.5; i=u.astype(int); f=(u-i)[:,None]; v=(np.arange(w)+.5)/n+.5; j=v.astype(int); g=(v-j)[None]
    a=m[i]*(1-f)+m[i+1]*f; return a[:,j]*(1-g)+a[:,j+1]*g
def mosaico(a):
    tx,ty=a; ys=np.arange(ty*T-M,(ty+1)*T+M); ys=np.clip(ys,0,H-1); x0=tx*T-M; xs=np.arange(x0,x0+T+2*M)%W
    cv=np.memmap(D+'cov.u8',np.uint8,'r',shape=(H,W)); nuc=np.asarray(cv[ty*T:(ty+1)*T,tx*T:(tx+1)*T])
    tierra=int(((nuc&15)>0).sum())
    if not tierra: return a,0,0
    lee=lambda A:np.ascontiguousarray(A[ys[0]:ys[-1]+1][:,xs] if ys[-1]-ys[0]+1==len(ys) else A[ys][:,xs])
    c=lee(np.memmap(D+'c15.i16',np.int16,'r',shape=(H,W))).copy(); v=lee(cv); cov=np.ascontiguousarray(v&15); lag=np.ascontiguousarray(v>>4)
    h,w=c.shape; f=np.empty((h,w),np.int16); t=np.empty((h,w),np.uint8); g=lambda n:np.ascontiguousarray(np.load(f'raw/{n}.npy',mmap_mode='r')[ys//4][:,xs//4])
    cc,fc=g('c'),g('f'); lib.run2(P(c.ctypes.data),P(cov.ctypes.data),P(lag.ctypes.data),P(cc.ctypes.data),P(fc.ctypes.data),w,h,P(f.ctypes.data),P(t.ctypes.data))
    # detalle pleno cerca del nivel del mar; a 900 m sobre +120 m y bajo -60 m; a 1,8 km en fondo profundo
    oc=f<0; s2=suave(c,2); s4=suave(c); e=lambda v,a,b:np.clip((v-a)/(b-a),0,1); dd=f-c
    pl=e(f.astype(np.float32),120,240); p2=e(-c.astype(np.float32),30,70); p4=e(-c.astype(np.float32),130,250)
    tie=np.round(c*(1-pl)+s2*pl).astype(np.int32); mar=np.minimum(np.round((c*(1-p2)+s2*p2)*(1-p4)+s4*p4),-1).astype(np.int32)
    q=lambda K:np.where(K>400,400+(K-400)//4*4,np.where(K>150,150+(K-150)//2*2,K)); qm=lambda K:-np.where(K>400,400+(K-400+7)//8*8,np.where(K>150,150+(K-150+3)//4*4,np.where(K>30,30+(K-30+1)//2*2,K)))
    z=np.where(oc,qm(-mar),q(tie)); F=np.where(oc,z,np.where(dd>1,np.maximum(q(f.astype(np.int32)),z),np.maximum(z,0)))
    d=np.clip(F-z,0,2047); z=z+2048; L=(t==2).astype(np.int32)
    p=np.stack([z&255,(z>>8)|((d>>8)<<4)|(L<<7),d&255],2).astype(np.uint8)[M-1:-M+1,M-1:-M+1]
    n=f'{SAL}4-{tx}-{ty}.webp'; Image.fromarray(p).save(n,lossless=True,quality=70,method=4,exact=True); return a,tierra/T/T,os.path.getsize(n)
if __name__=='__main__':
    t=time.time(); m=sys.argv[1]
    if m=='base':
        np.memmap(D+'c15.i16',np.int16,'w+',shape=(H,W)).flush()
        with Pool(8) as p: p.map(base,range(0,9000,100))
    if m=='fuente':
        l=sys.argv[2:] or open('raw/bajar15.txt').read().split()
        with Pool(10) as p: print(set(p.map(fuente,l,1)))
    if m=='todo':
        J=[(x,y) for y in range(13) for x in range(32)]
        with Pool(14) as p: R=p.map(mosaico,J,1)
        R=[r for r in R if r[2]]; json.dump([f'{a[0]}-{a[1]}' for a,_,_ in R],open('raw/finos.json','w')); s=[r[2]/1e6 for r in R]; print(len(R),sum(s),max(s))
    if m=='uno':
        with Pool(6) as p: print(p.map(mosaico,[tuple(map(int,q.split(','))) for q in sys.argv[2:]],1))
    print(m,time.time()-t)

# cobertura de tierra y lagos a 15" desde GSHHG completo
import shapefile,numpy as np,ctypes,os,time
from multiprocessing import Pool
W,H=86400,36000; D='trabajo/'; P=ctypes.c_void_p; lib=ctypes.CDLL(os.path.abspath('src/fino.so'))
def bordes(l):
    r=shapefile.Reader(f'geo/x/GSHHS_shp/f/GSHHS_f_{l}.shp'); out=[]
    for s in r.iterShapes():
        p=np.asarray(s.points); ps=list(s.parts)+[len(p)]
        for a,b in zip(ps,ps[1:]):
            q=np.empty((b-a,2)); q[:,0]=(p[a:b,0]+180)*240; q[:,1]=(90-p[a:b,1])*240; s2=np.roll(q,-1,0); e=np.concatenate([q,s2],1); out.append(e[e[:,1]!=e[:,3]])
    return np.ascontiguousarray(np.concatenate(out))
def franja(r0):
    r1=r0+200; res=[]
    for l in ('L1','L2','L3'):
        e=np.load(D+f'b_{l}.npy',mmap_mode='r'); m=np.minimum(e[:,1],e[:,3])<r1; m&=np.maximum(e[:,1],e[:,3])>=r0; e=np.ascontiguousarray(e[m]); o=np.zeros((200,W),np.uint8)
        lib.raster(P(e.ctypes.data),ctypes.c_int64(len(e)),r0,r1,W,P(o.ctypes.data)); res.append(o)
    t,l2,l3=res; lag=np.where(l2>l3,l2-l3,0).astype(np.uint8)
    M=np.memmap(D+'cov.u8',np.uint8,'r+',shape=(H,W)); M[r0:r1]=t|(lag<<4); return int((t>0).sum())
if __name__=='__main__':
    t=time.time()
    with Pool(3) as p:
        for l,e in zip(('L1','L2','L3'),p.map(bordes,('L1','L2','L3'))): np.save(D+f'b_{l}.npy',e); print(l,e.shape)
    print(time.time()-t); np.memmap(D+'cov.u8',np.uint8,'w+',shape=(H,W)).flush()
    with Pool(10) as p: n=sum(p.imap_unordered(franja,range(0,H,200)))
    M=np.memmap(D+'cov.u8',np.uint8,'r',shape=(H,W)); g=lambda la,lo:(int(M[int((90-la)*240),int((lo+180)*240)])&15,int(M[int((90-la)*240),int((lo+180)*240)])>>4)
    print('tierra frac',n/H/W,{k:g(*v) for k,v in dict(santiago=(-33.45,-70.66),llanquihue=(-41.15,-72.8),caspio=(42,50.5),pacifico=(-30,-90),chiloe=(-42.6,-73.9),amsterdam=(52.37,4.9),siberia=(65,-179.5)).items()},time.time()-t)

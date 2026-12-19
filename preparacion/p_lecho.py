# capa «sin hielo»: relieve de roca bajo Groenlandia y la Antártida (ETOPO 2022 bed), con su propia cota de inundación
import numpy as np,ctypes,json,os,sys,time,tifffile; from PIL import Image; from scipy.ndimage import binary_dilation; from multiprocessing import Pool
t0=time.time(); W,H=21600,10800; P=ctypes.c_void_p; lib=ctypes.CDLL(os.path.abspath('src/lecho.so')); DOC=os.environ.get('DOC','../docs/')
z3,f3,g3,hi,gr=(np.load(f'raw/{n}.npy',mmap_mode='r') for n in('z3','f3','g3','hielo1','grl'))
bed=tifffile.imread('bed/bed60.tif',maxworkers=16).astype(np.float32); print('bed',bed.shape,bed.min(),bed.max())
A=np.cos(np.radians(90-(np.arange(H)+.5)/60))*(6371.0088*np.pi/H)**2
Z=np.array(z3); F=np.array(f3); V=np.zeros((H,W),bool); cif={}
for zona,(la1,la0,lo0,lo1) in {'g':(85,58,-76,-8),'a':(-60,-90,-180,180)}.items():
    s=(slice((90-la1)*60,(90-la0)*60),slice((lo0+180)*60,(lo1+180)*60)); b=np.ascontiguousarray(bed[s]); c=np.empty(b.shape,np.int16); lib.codv(P(b.ctypes.data),P(c.ctypes.data),ctypes.c_int64(c.size))
    z=np.array(z3[s]); f=np.array(f3[s]); hielo=np.asarray(hi[s])>0
    nuc=(f>=0)&(hielo|(np.abs(c.astype(int)-z)>12)) if zona=='a' else (f>=0)&np.asarray(gr[s])&(hielo|(np.abs(c.astype(int)-z)>12))
    c=np.where(nuc,c,z).astype(np.int16); c=np.where((f<0)&(c>-1),-1,c).astype(np.int16); mar=np.ascontiguousarray(((f<0)).astype(np.uint8)); F2=np.empty(c.shape,np.int16)
    h,w=c.shape; lib.corre(P(c.ctypes.data),P(mar.ctypes.data),w,h,int(zona=='a'),P(F2.ctypes.data))
    F2=np.where(nuc|(f>=0),F2,f).astype(np.int16); v=binary_dilation(nuc,iterations=2); Z[s]=c; F[s]=F2; V[s]=v
    ar=np.broadcast_to(A[s[0]][:,None],c.shape); n=lambda m,q:np.bincount(q[m].astype(int),ar[m],minlength=1700)[:1700]
    a=n(nuc&(F2>=0),F2); b0=n(nuc,f); d=np.concatenate([[0],np.cumsum(a-b0)])[:1650]; mr=float(ar[nuc&(F2<0)].sum()); cif[zona]={'d':[round(x/100) for x in d],'mar':round(mr),'tierra':round(float(ar[nuc&(F2>=0)].sum()))}
    print(zona,'bajo hielo',round(ar[nuc].sum()/1e6,2),'M km2; bajo el mar conectado',round(mr/1e6,2),'; roca protegida bajo 0',round(ar[nuc&(F2>=0)&(c<0)].sum()/1e6,2),'; dif +7',round(d[7]/1e6,3),'+66',round(d[66]/1e6,3),round(time.time()-t0))
json.dump(cif,open('raw/cif_hielo.json','w'),separators=(',',':')); np.save('raw/lz.npy',Z); np.save('raw/lf.npy',F); np.save('raw/lv.npy',V)

# Glaciares de montaña de la última glaciación: GLACIMONTIS (Lima y otros 2026, CC BY 4.0, doi.org/10.5281/zenodo.15600659) -> docs/m/montana21.webp y .json
# Atlas de baldosas no vacías de una grilla mundial de 1,8 km. Valor: <128 fuera del hielo, 128..255 dentro, más alto cuanto más arriba en su macizo: las partes bajas se derriten primero.
# Los datos no traen el retroceso: se supone gradual entre -120 m y FIN (hace ~11.700 años según PaleoMIST). Uso: w_montana21.py raster.nc salida [cifras.json]
import sys,os,json,numpy as np,h5py; from PIL import Image; from scipy import ndimage as nd
Image.MAX_IMAGE_PIXELS=None; D=os.path.dirname(os.path.abspath(__file__))+'/../docs/'; W,H,T,FIN=21600,10800,144,-48
f=h5py.File(sys.argv[1]); d=f['FilteredReconstructedPaleoglacier'][:]; x0,y0=float(f['x'][0]),float(f['y'][0]); Rt=6378137.
su=lambda n:((np.arange(n*3)+.5)/3-.5+.5)/n
co=np.round((su(W)*2-1)*np.pi*Rt/1000-x0/1000).astype(int)%d.shape[1]; la=np.radians(90-su(H)*180); fi=np.round((y0-np.arcsinh(np.tan(np.clip(la,-1.5,1.5)))*Rt)/1000).astype(int)
c=np.zeros((H,W),np.float32)
for j in range(H):
    k=fi[j*3:j*3+3]
    if k[0]<0 or k[-1]>=d.shape[0]: continue
    r=d[k].sum(0,dtype=np.uint8)
    if r.any(): c[j]=r[co].reshape(W,3).sum(1)/9
del d
print('cobertura',flush=True); b=np.asarray(Image.open(D+'m/hielo21.webp').convert('RGB'))[...,2]; c[np.kron(b>127,np.ones((4,4),bool))]=0   # ahí manda PaleoMIST
z=np.zeros((H,W),np.float32); Z=H//8
for y in range(8):
    for x in range(16):
        p=f'{D}m/3-{x}-{y}.webp'
        if not os.path.exists(p): continue
        a=np.asarray(Image.open(p).convert('RGB')).astype(np.int32)[1:-1,1:-1]; h=a[...,0]+(a[...,1]&15)*256-2048; z[y*Z:y*Z+Z,x*Z:x*Z+Z]=np.where(np.abs(h)<=400,h,np.sign(h)*400*np.exp((np.abs(h)-400)/400))
print('relieve máx',z.max(),flush=True); dentro=c>=.5
M=60 # margen de cada bloque, para que los filtros no noten los cortes
def zona(a):
    z,c=a; m=c>=.5; q=nd.gaussian_filter(z,1.2); lo=nd.minimum_filter(np.where(m,q,9e3),41); hi=nd.maximum_filter(np.where(m,q,-9e3),41); w=np.maximum(1e-6,nd.gaussian_filter(m.astype(np.float32),12)); g=lambda k:nd.gaussian_filter(np.where(m,k,0),12)/w
    lo,hi=g(lo),g(hi); r=np.round(np.clip((q-lo)/np.maximum(150,hi-lo),0,1)*14)/14; return np.where(m,128+127*(.1+.9*r),c*255)[M:-M,M:-M]
from multiprocessing import get_context
B=[(y,x) for y in range(0,H,540) for x in range(0,W,540) if dentro[y:y+540,x:x+540].any()]; V=np.round(c*255).astype(np.uint8)
corta=lambda k,y,x:k[np.clip(np.arange(y-M,y+540+M),0,H-1)][:,np.arange(x-M,x+540+M)%W].astype(np.float32)
with get_context('fork').Pool(3) as e:
    for (y,x),r in zip(B,e.imap(zona,((corta(z,y,x),corta(c,y,x)) for y,x in B))): V[y:y+540,x:x+540]=np.round(r)
print('bloques',len(B),flush=True)
km=(np.cos(np.radians(90-(np.arange(H)+.5)/H*180))*(40075.017/W)*(20003.9/H)/1e6)[:,None]
um=lambda n:128+127*(120-n)/(120+FIN); ar=[round(float(((V>um(n))*km).sum()),3) if n>-FIN else 0 for n in range(121)]; ar[120]=round(float((c*km).sum()),3); print('área por nivel',ar[60],ar[90],ar[119],ar[120])
def atlas(V,T,nom):
    w,h=V.shape[1]//T,V.shape[0]//T; P=np.pad(np.pad(V,((1,1),(0,0)),'edge'),((0,0),(1,1)),'wrap'); i=np.array([y*w+x for y in range(h) for x in range(w) if P[y*T:y*T+T+2,x*T:x*T+T+2].any()]); K=int(np.ceil(len(i)**.5)); F=-(-len(i)//K); A=np.zeros((F*(T+2),K*(T+2)),np.uint8)
    for k,t in enumerate(i): y,x=divmod(int(t),w); A[k//K*(T+2):k//K*(T+2)+T+2,k%K*(T+2):k%K*(T+2)+T+2]=P[y*T:y*T+T+2,x*T:x*T+T+2]
    Image.fromarray(A).convert('RGB').save(nom+'.webp',lossless=True,quality=90,method=5,exact=True); json.dump({'w':w,'h':h,'t':T,'k':K,'i':i.tolist()},open(nom+'.json','w'),separators=(',',':')); print(nom,len(i),'baldosas',A.shape,os.path.getsize(nom+'.webp'))
atlas(V,T,sys.argv[2]+'/montana21')
if len(sys.argv)>3: # copia reducida a 3,7 km para el artefacto
    m=V.reshape(H//2,2,W//2,2).astype(np.float32).mean((1,3)); m=np.where(m<128,np.round(m/32)*32,128+np.round((m-128)/21)*21).clip(0,255).astype(np.uint8); os.makedirs(sys.argv[3],exist_ok=True); atlas(m,T//2,sys.argv[3]+'/montana21')

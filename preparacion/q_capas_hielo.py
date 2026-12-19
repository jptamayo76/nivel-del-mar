# mosaicos 6..9: relieve sin hielo en 4 resoluciones (14,8 / 7,4 / 3,7 / 1,8 km), fila norte Groenlandia y fila sur Antártida
import numpy as np,os,json; from PIL import Image; from multiprocessing import Pool; from scipy.ndimage import binary_dilation
DOC='../docs/'; Z,F=(np.load(f'raw/{n}.npy',mmap_mode='r') for n in('lz','lf')); VV=np.load('raw/lv.npy',mmap_mode='r')
CO,FI,RE=[1,2,4,8],[2,2,2,4],[8,4,2,1]
q=lambda K:np.where(K>400,400+(K-400)//4*4,K); qm=lambda K:-np.where(K>400,400+(K-400+7)//8*8,np.where(K>150,150+(K-150+3)//4*4,K))
def red(a,n):
    if n==1: return np.asarray(a)
    h,w=a.shape; return np.partition(a.reshape(h//n,n,w//n,n).transpose(0,2,1,3).reshape(h//n,w//n,n*n),n*n//2,axis=2)[:,:,n*n//2]
def hace(a):
    i,x,y=a; n=RE[i]; w,h=21600//n,10800//n; tw,th=w//CO[i],h//FI[i]; ys=np.arange(y*th-1,(y+1)*th+1); xs=np.arange(x*tw-1,(x+1)*tw+1)%w; yc=np.clip(ys,0,h-1)
    b=lambda A:np.asarray(A[yc[0]*n:(yc[-1]+1)*n]); g=lambda A:red(b(A),n)[yc-yc[0]][:,xs]
    vb=np.asarray(VV[yc[0]*n:(yc[-1]+1)*n]); vb=vb.reshape(vb.shape[0]//n,n,w,n).any((1,3)); v=binary_dilation(vb,iterations=1)[yc-yc[0]][:,xs] if n>1 else vb[yc-yc[0]][:,xs]  # cualquier celda con hielo, más una de margen
    if not v[1:-1,1:-1].any(): return None
    z,f=g(Z).astype(np.int32),g(F).astype(np.int32); oc=f<0; zq=np.where(oc,qm(-z),q(z)); fq=np.where(oc,zq,np.maximum(q(f),zq)); zz=zq+2048; d=np.clip(fq-zq,0,2047)
    p=np.stack([zz&255,(zz>>8)|((d>>8)<<4),d&255],2).astype(np.uint8); p[~v]=0; nm=f'{6+i}-{x}-{y}'; Image.fromarray(p).save(f'{DOC}m/{nm}.webp',lossless=True,quality=90,method=6,exact=True); return nm,os.path.getsize(f'{DOC}m/{nm}.webp'),float(v.mean())
if __name__=='__main__':
    J=[(i,x,y) for i in range(4) for y in range(FI[i]) for x in range(CO[i])]
    with Pool(12) as p: R=[r for r in p.map(hace,J,1) if r]
    for n,s,v in R: print(n,round(s/1e6,2),round(v,3))
    print(len(R),sum(r[1] for r in R)/2**20,'MiB'); c=json.load(open(DOC+'capas.json')); c['hielos']=[r[0] for r in R]; json.dump(c,open(DOC+'capas.json','w'),ensure_ascii=False,separators=(',',':'))
    k=json.load(open(DOC+'cifras.json')); k['hielo']=json.load(open('raw/cif_hielo.json')); json.dump(k,open(DOC+'cifras.json','w'),ensure_ascii=False,separators=(',',':'))

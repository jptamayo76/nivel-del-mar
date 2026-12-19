import numpy as np,os,json,sys,time; from PIL import Image,ImageDraw; from multiprocessing import Pool; from scipy.ndimage import binary_opening,label,binary_dilation
D='../docs/'; IDX=open('raw/costa.txt').read(); FIN=set(json.load(open(D+'capas.json'))['finos']); S=675; Q=30000
def lee(b):
    p=0; b=np.frombuffer(b,np.uint8); fin=np.flatnonzero(b<128); ini=np.r_[0,fin[:-1]+1]; v=np.zeros(len(fin),np.int64)
    for k in range(3): ix=ini+k; ok=ix<=fin; v[ok]|=(b[ix[ok]].astype(np.int64)&127)<<(7*k)
    v=np.where(v&1,-(v+1>>1),v>>1); n=int(v[0]); p=1; R=[]
    for _ in range(n): m=int(v[p]); R.append(np.cumsum(v[p+1:p+1+2*m].reshape(-1,2),0)); p+=1+2*m
    return R
def osm(cx,cy,n=S):
    t=IDX[cy*128+cx]
    if t!='2': return np.full((n,n),t=='1')
    im=Image.new('L',(n,n),0); d=ImageDraw.Draw(im); R=lee(open(f'raw/costa/{cx}-{cy}.bin','rb').read()); ar=lambda r:float(np.dot(r[:,0],np.roll(r[:,1],-1))-np.dot(np.roll(r[:,0],-1),r[:,1]))
    A=[ar(r) for r in R]; s=1 if sum(A)>0 else -1
    for r,a in sorted(zip(R,A),key=lambda k:-abs(k[1])): d.polygon([tuple(q) for q in (r*(n/Q)-.5).tolist()],fill=1 if a*s>0 else 0)
    return np.asarray(im)>0
def tes(l,x,y,_c={}):
    k=f'{l}-{x}-{y}'
    if k not in _c:
        if len(_c)>5: _c.pop(next(iter(_c)))
        a=np.asarray(Image.open(f'{D}m/{k}.webp').convert('RGB')).astype(np.int32)[1:-1,1:-1]; z=a[...,0]+(a[...,1]&15)*256-2048; _c[k]=(z.astype(np.int16),(z+(a[...,1]>>4&7)*256+a[...,2]).astype(np.int16))
    return _c[k]
def mar0(cx,cy):
    o=np.zeros((S,S),bool); fal=np.ones((S,S),bool); gx,gy=cx*S,cy*S
    for l,c,f in((5,32,16),(4,16,8),(3,16,8)):
        k=86400//c; n={5:1,4:2,3:4}[l]; tx,ty=gx//k,gy//k
        if l>3 and f'{l}-{tx}-{ty}' not in FIN: continue
        z,F=tes(l,tx,ty); ys=(np.arange(S)+gy-ty*k)//n; xs=(np.arange(S)+gx-tx*k)//n; zz=z[ys][:,xs]; ff=F[ys][:,xs]; u=fal&(zz!=-2048); o[u]=ff[u]<0; fal&=~u
        if not fal.any(): break
    return o
def celda(a):
    cx,cy=a; m=mar0(cx,cy)&~osm(cx,cy)
    if not m.any(): return []
    k=binary_opening(m,np.ones((3,3)),iterations=1)
    if not k.any(): return []
    L,n=label(k); la=90-(cy+.5)*2.8125; w=.4633**2*np.cos(np.radians(la)); t=np.bincount(L.ravel())[1:]*w; o=[]
    for i in np.flatnonzero(t>4): y,x=np.nonzero(L==i+1); o.append((round(float(t[i]),1),round(90-(cy+(y.mean()+.5)/S)*2.8125,2),round((cx+(x.mean()+.5)/S)*2.8125-180,2)))
    return o
if __name__=='__main__':
    t=time.time(); J=[(x,y) for y in range(4,54) for x in range(128) if IDX[y*128+x]!='1']; J.sort(key=lambda a:(a[1]//8,a[0]//8))
    with Pool(18) as p: R=[r for l in p.imap(celda,J,4) for r in l]
    R.sort(reverse=True); json.dump(R,open('raw/estuarios.json','w')); print(len(R),round(sum(r[0] for r in R)),'km2',round(time.time()-t),'s'); print(R[:90])

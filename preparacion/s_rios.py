# agrega a la costa los estuarios, ríos anchos y lagunas a nivel del mar que OpenStreetMap deja del lado de tierra
import sys; sys.path.insert(0,'src')
from r_estuarios import *; from o_costa import vari; from scipy.ndimage import gaussian_filter,zoom; from osgeo import gdal,ogr,osr; import shutil
import pickle,multiprocessing as mp; G={}; O2={}
def excl(la,lo):  # terreno ganado al mar en Asia oriental después de los datos GSHHG: manda OpenStreetMap
    return 30<la<41.5 and 117.2<lo<127.6 and not(31.5<la<32.4 and lo<121.35) and not(30<la<30.45 and lo<121.02)
def uno(a):
    cx,cy=a; m=mar0(cx,cy); o=osm(cx,cy); e=m&~o
    return a,(np.packbits(e) if e.any() else None),np.packbits(o)
def dos(a):
    cx,cy=a; P=12; B=np.zeros((S+2*P,S+2*P),bool); 
    for dy in(-1,0,1):
        for dx in(-1,0,1):
            k=G.get(((cx+dx)%128,cy+dy))
            if k is None: continue
            t=np.unpackbits(k)[:S*S].reshape(S,S).astype(bool); y0,x0=P+dy*S,P+dx*S; ya,yb,xa,xb=max(0,y0),min(S+2*P,y0+S),max(0,x0),min(S+2*P,x0+S); B[ya:yb,xa:xb]=t[ya-y0:yb-y0,xa-x0:xb-x0]
    k=binary_opening(B,np.ones((3,3)))
    if not k.any(): return a,b'',0,0
    M=np.zeros_like(B)
    for dy in(-1,0,1):
        for dx in(-1,0,1):
            X,Y=(cx+dx)%128,cy+dy; y0,x0=P+dy*S,P+dx*S; ya,yb,xa,xb=max(0,y0),min(S+2*P,y0+S),max(0,x0),min(S+2*P,x0+S)
            if IDX[Y*128+X]=='1': M[ya:yb,xa:xb]=True
            elif (X,Y) in O2: M[ya:yb,xa:xb]=np.unpackbits(O2[X,Y])[:S*S].reshape(S,S)[ya-y0:yb-y0,xa-x0:xb-x0]
    if not k.any(): return a,b'',0,0
    L,n=label(k,np.ones((3,3)))
    for i in range(1,n+1):
        y,x=np.nonzero(L==i); la=90-(cy+(y.mean()-P)/S)*2.8125; lo=(cx+(x.mean()-P)/S)*2.8125-180
        ya,yb,xa,xb=max(0,y.min()-2),y.max()+3,max(0,x.min()-2),x.max()+3; w=L[ya:yb,xa:xb]==i; an=binary_dilation(w,np.ones((3,3)))&~B[ya:yb,xa:xb]
        # un río toca el mar solo en la boca; un relleno o una isla nueva, en buena parte de su borde
        if excl(la,lo) or len(y)<14 or (an&M[ya:yb,xa:xb]).sum()>.4*max(1,an.sum()): k[L==i]=False
    if not k.any(): return a,b'',0,0
    k=binary_dilation(k,np.ones((3,3)),iterations=2)&B; k=binary_dilation(k,iterations=1); F=4
    g=zoom(k.astype(np.float32),F,order=1,grid_mode=True,mode='nearest'); g=(gaussian_filter(g,F*.6)>.5).astype(np.uint8)[P*F:-P*F,P*F:-P*F]
    if not g.any(): return a,b'',0,0
    w=g.shape[0]; d=gdal.GetDriverByName('MEM').Create('',w,w,1,gdal.GDT_Byte); d.SetGeoTransform((0,Q/w,0,0,0,Q/w)); d.GetRasterBand(1).WriteArray(g); v=ogr.GetDriverByName('MEM' if ogr.GetDriverByName('MEM') else 'Memory').CreateDataSource('x'); l=v.CreateLayer('p'); l.CreateField(ogr.FieldDefn('v',ogr.OFTInteger)); gdal.Polygonize(d.GetRasterBand(1),d.GetRasterBand(1),l,0)
    out=[];nr=0
    for ft in l:
        s=ft.GetGeometryRef().SimplifyPreserveTopology(14)
        for p in partes(s):
            for j in range(p.GetGeometryCount()):
                u=np.round(np.array(p.GetGeometryRef(j).GetPoints())[:,:2]).astype(np.int64)
                if len(u)<4: continue
                sg=np.dot(u[:-1,0],u[1:,1])-np.dot(u[1:,0],u[:-1,1])
                if (sg>0)==(j>0): u=u[::-1]
                u=u[:-1].astype(np.int32); nr+=1; out.append(vari(np.array([len(u)]))+vari(np.diff(u,axis=0,prepend=np.zeros((1,2),np.int32)).ravel()))
    return a,b''.join(out),nr,float(g.mean())
from o_costa import partes
def vn(b):
    v=s=i=0
    while True:
        c=b[i]; v|=(c&127)<<s; s+=7; i+=1
        if c<128: return v>>1,i
if __name__=='__main__':
    t=time.time(); J=[(x,y) for y in range(4,53) for x in range(128) if IDX[y*128+x]!='1']; J.sort(key=lambda a:(a[1]//8,a[0]//8))
    if os.path.exists('raw/G.pkl'): g,o=pickle.load(open('raw/G.pkl','rb')); G.update(g); O2.update(o)
    else:
        with Pool(18) as p:
            for a,e,o in p.imap_unordered(uno,J,4):
                O2[a]=o
                if e is not None: G[a]=e
        pickle.dump((G,O2),open('raw/G.pkl','wb'))
    print('celdas con diferencias',len(G),round(time.time()-t),'s'); O='raw/costa2/'; shutil.rmtree(O,ignore_errors=True); shutil.copytree('raw/costa',O); idx=list(IDX); m=tot=0
    with mp.get_context('fork').Pool(18) as p:
        for (cx,cy),b,n,ar in p.imap_unordered(dos,list(G),4):
            if not n: continue
            f=f'{O}{cx}-{cy}.bin'; old=open(f,'rb').read() if os.path.exists(f) else bytes([0]); n0,i=vn(old); open(f,'wb').write(vari(np.array([n0+n]))+old[i:]+b); idx[cy*128+cx]='2'; m+=1; tot+=len(b)
    open(O+'indice.txt','w').write(''.join(idx)); print('celdas ampliadas',m,tot/1e6,'MB; archivos',len(os.listdir(O)),round(time.time()-t),'s')
    D2='../docs/costa'; shutil.rmtree(D2); shutil.copytree(O,D2)

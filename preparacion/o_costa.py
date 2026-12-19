# costa de OpenStreetMap en celdas de 2,8125° (128x64): anillos de agua, deltas zigzag varint; índice 0 tierra, 1 agua, 2 archivo
import sys,os,time,numpy as np
from multiprocessing import Pool
from osgeo import ogr,gdal; gdal.UseExceptions()
Z='/vsizip/osm/agua.zip/water-polygons-split-4326/water_polygons.shp'; C=2.8125; Q=30000; TOL=float(os.environ.get('TOL','.00016')); OUT='raw/costa/'
def partes(g):
    n=ogr.GT_Flatten(g.GetGeometryType())
    if n==ogr.wkbPolygon: yield g
    elif n in(ogr.wkbMultiPolygon,ogr.wkbGeometryCollection):
        for i in range(g.GetGeometryCount()): yield from partes(g.GetGeometryRef(i))
def vari(v):
    v=np.where(v>=0,v*2,-v*2-1).astype(np.uint32); o=[]
    a=np.empty((len(v),3),np.uint8); a[:,0]=v&127; a[:,1]=v>>7&127; a[:,2]=v>>14&127; n=1+(v>127)+(v>16383); a[:,0]|=((n>1)*128).astype(np.uint8); a[:,1]|=((n>2)*128).astype(np.uint8)
    return a[np.arange(3)[None]<n[:,None]].tobytes()
def lote(a):
    i0,i1=a; d=ogr.Open('osm/x/water_polygons.shp'); l=d.GetLayer(0); R={}; np0=np1=0
    for i in range(i0,i1):
        ft=l.GetFeature(i); g=ft.GetGeometryRef()
        x0,x1,y0,y1=g.GetEnvelope()
        if y1<-60.5 or y0>84.5: continue
        s=g.SimplifyPreserveTopology(TOL)
        if s is None or s.IsEmpty(): continue
        cx0,cx1=int((x0+180+1e-7)//C),int((x1+180-1e-7)//C); cy0,cy1=int((90-y1+1e-7)//C),int((90-y0-1e-7)//C)
        for cy in range(cy0,cy1+1):
            for cx in range(cx0,cx1+1):
                X,Y=cx*C-180,90-cy*C
                if cx0==cx1 and cy0==cy1: k=s
                else:
                    e=ogr.CreateGeometryFromWkt(f'POLYGON(({X} {Y},{X+C} {Y},{X+C} {Y-C},{X} {Y-C},{X} {Y}))')
                    try: k=s.Intersection(e)
                    except Exception: k=s.Buffer(0).Intersection(e)
                    if k is None or k.IsEmpty(): continue
                r=R.setdefault((cx,cy),[[],0,0.,0])
                for p in partes(k):
                    r[2]+=p.GetArea()/C/C
                    for j in range(p.GetGeometryCount()):
                        q=np.array(p.GetGeometryRef(j).GetPoints())[:,:2]; u=np.round(np.stack([(q[:,0]-X)/C*Q,(Y-q[:,1])/C*Q],1)).astype(np.int32)
                        u=u[np.r_[True,(np.diff(u,axis=0)!=0).any(1)]]
                        if len(u)<4: continue
                        w=u.astype(np.int64); ar=abs(np.dot(w[:-1,0],w[1:,1])-np.dot(w[1:,0],w[:-1,1]))/2
                        if ar<14: continue
                        sg=np.dot(w[:-1,0],w[1:,1])-np.dot(w[1:,0],w[:-1,1]); u=u[::-1] if (sg>0)==(j>0) else u; u=u[:-1]; r[1]+=1; np1+=len(u); w=np.diff(np.r_[u,u[:1]],axis=0); r[3]+=int(j>0 or ((w!=0).all(1)).any());  # hueco o borde que no es un corte recto: hay tierra
                        r[0].append(vari(np.array([len(u)]))+vari(np.diff(u,axis=0,prepend=np.zeros((1,2),np.int32)).ravel()))
    return {k:(b''.join(v[0]),v[1],v[2],v[3]) for k,v in R.items()},np1
if __name__=='__main__':
    t=time.time(); os.makedirs(OUT,exist_ok=True); d=ogr.Open('osm/x/water_polygons.shp'); n=d.GetLayer(0).GetFeatureCount(); print('polígonos',n)
    if len(sys.argv)>1: n=int(sys.argv[1])
    T={}; pts=0
    with Pool(18) as p:
        for R,m in p.imap_unordered(lote,[(i,min(n,i+150)) for i in range(0,n,150)]):
            pts+=m
            for k,v in R.items(): a=T.setdefault(k,[[],0,0.,0]); a[0].append(v[0]); a[1]+=v[1]; a[2]+=v[2]; a[3]+=v[3]
    idx=np.zeros((64,128),np.uint8); tam=[]
    for (cx,cy),(b,r,ar,det) in T.items():
        if cx>127 or cy>63: continue
        if ar>.999999 and not det: idx[cy,cx]=1; continue
        if ar<1e-9: continue
        idx[cy,cx]=2; B=vari(np.array([r]))+b''.join(b); open(f'{OUT}{cx}-{cy}.bin','wb').write(B); tam.append(len(B))
    open('raw/costa.txt','w').write(''.join(map(str,idx.ravel()))); print('puntos',pts/1e6,'M archivos',len(tam),sum(tam)/2**20,'MiB max',max(tam)/1e6,round(time.time()-t),'s')

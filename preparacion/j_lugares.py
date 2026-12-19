# localidades: Natural Earth (nombre en español) + GeoNames >=500 hab.; cota de inundación desde los mosaicos finos
import numpy as np,json,os,unicodedata,collections,time
from multiprocessing import Pool
from PIL import Image
S='docs/'; t0=time.time()
ll=lambda s:unicodedata.normalize('NFD',s).encode('ascii','ignore').decode().lower().strip()
hm=lambda k:int(k) if abs(k)<=400 else int(round(np.sign(k)*400*np.exp((abs(k)-400)/400)))
F=np.load('raw/f.npy',mmap_mode='r')
def cota(a):  # mediana de la tierra en 5x5 celdas de 450 m; si no hay mosaico fino, modelo de 1'
    tile,pts=a; n=f'{S}m/4-{tile[0]}-{tile[1]}.webp'; r=[]
    if os.path.exists(n):
        p=np.asarray(Image.open(n)).astype(np.int32); f=p[...,0]+(p[...,1]&15)*256-2048+(p[...,1]>>4&7)*256+p[...,2]
        for i,lo,la in pts:
            x=int((lo+180)*240)-tile[0]*2700+1; y=int((90-la)*240)-tile[1]*2700+1; v=None
            for k in(2,5,9):
                w=f[max(0,y-k):y+k+1,max(0,x-k):x+k+1]; w=w[w>=0]
                if len(w): v=hm(np.sort(w)[len(w)//2]); break
            r.append((i,0 if v is None else v))
    else:
        for i,lo,la in pts: y=min(int((90-la)*60),10799); w=np.asarray(F[max(0,y-2):y+3,max(0,int((lo+180)*60)-2):int((lo+180)*60)+3]); w=w[w>=0]; r.append((i,hm(np.sort(w)[len(w)//2]) if len(w) else 0))
    return r
if __name__=='__main__':
    P=[]
    for f in json.load(open('ne/pp_full.json'))['features']:
        p=f['properties']; P.append([p.get('NAME_ES') or p['NAME'],round(p['LONGITUDE'],3),round(p['LATITUDE'],3),p['SCALERANK'],p['POP_MAX'],p['ADM0CAP'],{ll(x) for x in(p['NAME'],p.get('NAMEASCII') or '',p.get('NAME_ES') or '',p.get('NAME_EN') or '')},p['ADM0_A3']])
    cel=collections.defaultdict(list)
    for i,q in enumerate(P): cel[int(q[1]*2),int(q[2]*2)].append(i)
    G=[];rep=0
    for l in open('geo/c/cities500.txt',encoding='utf8'):
        c=l.rstrip('\n').split('\t')
        if c[7] in('PPLX','PPLQ','PPLH','PPLW','PPLCH'): continue
        la,lo,pop=float(c[4]),float(c[5]),int(c[14] or 0); nom={ll(x) for x in [c[1],c[2]]+c[3].split(',')}; X,Y=int(lo*2),int(la*2); dup=False
        for dx in(-1,0,1):
            for dy in(-1,0,1):
                for i in cel.get((X+dx,Y+dy),()):
                    q=P[i]; d=np.hypot((q[1]-lo)*np.cos(np.radians(la)),q[2]-la)
                    if (d<.35 and nom&q[6]) or (d<.03 and pop>.4*q[4]): dup=True
        if dup: rep+=1; continue
        G.append([c[1],round(lo,3),round(la,3),pop])
    print('NE',len(P),'GeoNames',len(G),'repetidas',rep,time.time()-t0)
    pts=collections.defaultdict(list)
    for i,q in enumerate(P+G): pts[min(31,int((q[1]+180)/11.25)),int((90-q[2])/11.25)].append((i,q[1],q[2]))
    cot={}
    with Pool(8) as p:
        for r in p.imap_unordered(cota,list(pts.items()),1): cot.update(r)
    d=json.load(open(S+'capas.json')); P2=sorted([(q[3],-q[4],q[0],q[1],q[2],q[5],cot[i]) for i,q in enumerate(P)])
    d['ciudades']=[[q[2],q[3],q[4],q[0],-q[1],q[5],q[6]] for q in P2]; json.dump(d,open(S+'capas.json','w'),ensure_ascii=False,separators=(',',':'))
    B=collections.defaultdict(list)
    for i,g in enumerate(G): B[min(15,int((g[1]+180)/22.5)),int((90-g[2])/22.5)].append(g+[cot[len(P)+i]])
    tot=0
    for f in os.listdir(S+'lugares'): os.remove(S+'lugares/'+f)
    for (x,y),v in B.items(): v.sort(key=lambda g:-g[3]); json.dump(v,open(f'{S}lugares/{x}-{y}.json','w'),ensure_ascii=False,separators=(',',':'))
    s=[os.path.getsize(S+'lugares/'+f) for f in os.listdir(S+'lugares')]; print('archivos',len(s),sum(s)/1e6,max(s)/1e6,'capas',os.path.getsize(S+'capas.json')/1e6,time.time()-t0)
    print({n:[q[6] for q in d['ciudades'] if q[0]==n][:1] for n in('Londres','Ámsterdam','Bangkok','Shanghái','Nueva York','Valparaíso','Concepción','Iquique','Puerto Montt','Miami','Venecia','Tokio','Buenos Aires')})

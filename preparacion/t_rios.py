import struct,json,math,os,sys,collections
# Ríos del mundo (Natural Earth 10 m) para las vistas lejanas: docs/rios.json
# Uso: t_rios.py carpeta_con_el_shapefile salida.json
N=sys.argv[1]+'/ne_10m_rivers_lake_centerlines_scale_rank'
def dbf(f):
    b=open(f,'rb').read(); n,h,r=struct.unpack('<IHH',b[4:12]); c=[]; p=32
    while b[p]!=13: c.append((b[p:p+11].split(b'\0')[0].decode(),b[p+16])); p+=32
    for i in range(n):
        o=h+i*r+1; d={}
        for k,l in c: d[k]=b[o:o+l].decode('utf8','replace').strip(); o+=l
        yield d
def shp(f):
    b=open(f,'rb').read(); p=100
    while p<len(b):
        n=struct.unpack('>i',b[p+4:p+8])[0]*2; q=p+8; t=struct.unpack('<i',b[q:q+4])[0]
        if t==0: yield []
        else:
            np,nv=struct.unpack('<ii',b[q+36:q+44]); a=struct.unpack(f'<{np}i',b[q+44:q+44+4*np])+(nv,); v=struct.unpack(f'<{2*nv}d',b[q+44+4*np:q+44+4*np+16*nv]); yield [[(v[2*i],v[2*i+1]) for i in range(a[k],a[k+1])] for k in range(np)]
        p=q+n
def dp(p,e):
    k=[0,len(p)-1]; st=[(0,len(p)-1)]
    while st:
        a,b=st.pop(); (x1,y1),(x2,y2)=p[a],p[b]; dx,dy=x2-x1,y2-y1; n=math.hypot(dx,dy); m,mi=0,-1
        for i in range(a+1,b):
            x,y=p[i]; d=abs(dy*(x-x1)-dx*(y-y1))/n if n else math.hypot(x-x1,y-y1)
            if d>m: m,mi=d,i
        if m>e: k.append(mi); st+=[(a,mi),(mi,b)]
    return [p[i] for i in sorted(k)]
if len(sys.argv)<3:
    c=collections.Counter(); e=[]
    for d,g in zip(dbf(N+'.dbf'),shp(N+'.shp')): c[(d['featurecla'],d['scalerank'])]+=1; e.append((float(d['strokeweig']),d['scalerank'],d['name'],d.get('name_es'),sum(map(len,g))))
    print(list(d),len(e),sum(x[4] for x in e)); print(c); e.sort(key=lambda x:-x[0]); print(e[:12],e[-5:]); print([x for x in e if x[2].startswith(('Amaz','Nile','Solim'))][:12]); sys.exit()
# tramos del mismo río, rango y grosor se unen por sus puntas
G=collections.defaultdict(list)
for d,g in zip(dbf(N+'.dbf'),shp(N+'.shp')):
    n=d['name_es'] or d['name']; n='' if n.isupper() and len(n)<4 else n
    for l in g:
        if len(l)>1: G[(n,int(float(d['scalerank'])),round(float(d['strokeweig'])*10),'Lake' in d['featurecla'])].append(l)
# Natural Earth corta el Amazonas donde su línea de costa entra por el estuario; el mapa mundial ahí muestra tierra
A=[k for k in G if k[0]=='Amazonas' and not k[3]]; k,l=max(((k,l) for k in A for l in G[k]),key=lambda t:t[1][-1][0]); print('fin del Amazonas',l[-1])
l+=[(-53.2,-1.85),(-52.55,-1.6),(-51.9,-1.45),(-51.55,-.95),(-51.15,-.35),(-50.85,.1),(-50.4,.55),(-50,.95)]
S=[]
for (n,r,w,lago),ls in G.items():
    ls=[list(l) for l in ls]; hecho=True
    while hecho and n:
        hecho=False; ini={l[0]:i for i,l in enumerate(ls)}
        for i,l in enumerate(ls):
            j=ini.get(l[-1])
            if j is not None and j!=i: ls[i]=l+ls[j][1:]; del ls[j]; hecho=True; break
    for l in ls:
        q=dp(l,.004 if r>6 else .003); z=[round(v*500) for v in q[0]]; s=[*z]
        for x,y in q[1:]:
            x,y=round(x*500),round(y*500)
            if (x,y)!=(z[0],z[1]): s+=[x-z[0],y-z[1]]; z=[x,y]
        if len(s)>2: S.append([n,r,w,int(lago),s])
S.sort(key=lambda s:(s[1],-s[2])); json.dump(S,open(sys.argv[2],'w'),ensure_ascii=False,separators=(',',':'))
print(len(S),sum(len(s[4]) for s in S)//2,os.path.getsize(sys.argv[2])/1e6,[s[0] for s in S[:40]])

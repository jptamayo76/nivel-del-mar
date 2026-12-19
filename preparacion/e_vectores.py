import json,os,math
# fronteras simplificadas (Douglas-Peucker) y ciudades con nombre en español
def dp(p,e):
    if len(p)<3: return p
    k=[0,len(p)-1]; st=[(0,len(p)-1)]
    while st:
        a,b=st.pop(); (x1,y1),(x2,y2)=p[a],p[b]; dx,dy=x2-x1,y2-y1; n=math.hypot(dx,dy); m,mi=0,-1
        for i in range(a+1,b):
            x,y=p[i]; d=abs(dy*(x-x1)-dx*(y-y1))/n if n else math.hypot(x-x1,y-y1)
            if d>m: m,mi=d,i
        if m>e: k.append(mi); st+=[(a,mi),(mi,b)]
    return [p[i] for i in sorted(k)]
B=[]
for f in json.load(open('ne/ne_50m_admin_0_boundary_lines_land.json'))['features']:
    g=f['geometry']
    for l in (g['coordinates'] if g['type']=='MultiLineString' else [g['coordinates']]):
        B.append([round(v,2) for q in dp([tuple(c[:2]) for c in l],.015) for v in q])
P=[]
for f in json.load(open('ne/pp_full.json'))['features']:
    p=f['properties']; P.append((p['SCALERANK'],-p['POP_MAX'],p.get('NAME_ES') or p['NAME'],round(p['LONGITUDE'],3),round(p['LATITUDE'],3),p['ADM0CAP'],p['ADM0_A3']))
P.sort(); n0=len(P); P=[q for q in P if q[0]<=7 or q[6]=='CHL']
C=[]
for f in json.load(open('ne/ne_10m_admin_0_countries.json'))['features']:
    p=f['properties']
    if p['LABELRANK']<=6: C.append([p['NAME_ES'],round(p['LABEL_X'],2),round(p['LABEL_Y'],2),p['LABELRANK']])
C.sort(key=lambda c:c[3])
json.dump({'fronteras':B,'ciudades':[[q[2],q[3],q[4],q[0],-q[1],q[5]] for q in P],'paises':C},open('sitio/capas.json','w'),ensure_ascii=False,separators=(',',':'))
print(n0,len(P),len(B),sum(map(len,B))//2,len(C),os.path.getsize('sitio/capas.json')); print([q[2] for q in P[:25]],[q[2] for q in P if q[6]=='CHL'][:40]); print([c[0] for c in C[:40]])

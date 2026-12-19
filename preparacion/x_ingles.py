# nombres en inglés de países, ciudades y ríos (Natural Earth) -> docs/en.json. Solo guarda los que cambian respecto del español.
# Uso: x_ingles.py carpeta (con los .dbf ne_10m_admin_0_countries, ne_10m_populated_places y ne_10m_rivers_lake_centerlines_scale_rank)
import struct,json,collections,sys,re,unicodedata,difflib,os
def dbf(f):
    b=open(f,'rb').read(); n,h,r=struct.unpack('<IHH',b[4:12]); c=[]; p=32
    while b[p]!=13: c.append((b[p:p+11].split(b'\0')[0].decode(),b[p+16])); p+=32
    for i in range(n):
        o=h+i*r+1; d={}
        for k,l in c: d[k]=re.sub(r'\s+',' ',b[o:o+l].decode('utf8','replace').replace('\0','')).strip(); o+=l
        yield d
N=sys.argv[1]+'/'; D=os.path.dirname(os.path.abspath(__file__))+'/../docs/'
ll=lambda s:unicodedata.normalize('NFD',s).encode('ascii','ignore').decode().lower().strip(); parec=lambda a,b:difflib.SequenceMatcher(None,ll(a),ll(b)).ratio()
capas=json.load(open(D+'capas.json')); cifras=json.load(open(D+'cifras.json')); rios={r[0] for r in json.load(open(D+'rios.json')) if r[0]}
# países: el nombre corto, o el largo si el corto viene abreviado
FIJO={"Côte d'Ivoire":'Ivory Coast','United States of America':'United States','eSwatini':'Eswatini','Macedonia':'North Macedonia','Vatican':'Vatican City','Congo':'Republic of the Congo','St-Martin':'Saint Martin','St-Barthélemy':'Saint Barthélemy','Heard I. and McDonald Is.':'Heard and McDonald Islands','Wallis and Futuna Is.':'Wallis and Futuna','Faeroe Is.':'Faroe Islands','Falkland Is.':'Falkland Islands (Malvinas)','São Tomé and Principe':'São Tomé and Príncipe','S. Geo. and the Is.':'South Georgia and the South Sandwich Islands'}
C=list(dbf(N+'ne_10m_admin_0_countries.dbf')); en=lambda p:FIJO.get(p['NAME']) or (p['NAME_LONG'] if '.' in p['NAME'] else p['NAME']); por={}; pa={}
L=[(float(p['LABEL_X']),float(p['LABEL_Y']),en(p)) for p in C]
for p in C: por.setdefault(p['NAME_ES'],en(p))
for i,(n,x,y,r) in enumerate(capas['paises']):   # por posición: los nombres españoles cambian de una versión a otra
    e=min(L,key=lambda t:abs(t[0]-x)+abs(t[1]-y)); assert abs(e[0]-x)+abs(e[1]-y)<.1 or por.get(n)==e[2],(n,x,y,e); por[n]=e[2]
    if e[2]!=n: pa[i]=e[2]
print('sin país',[q[0] for q in cifras['paises'] if q[0] not in por]); ci={q[0]:por[q[0]] for q in cifras['paises'] if por.get(q[0],q[0])!=q[0]}
# ciudades: NAME_EN trae errores; vale si se parece a algún otro nombre del mismo lugar
MANO={'Nueva York':'New York','Washington D. C.':'Washington, D.C.','Quebec':'Quebec City','San Petersburgo':'Saint Petersburg','Osaka':'Osaka','Odesa':'Odesa','Esmirna':'Izmir','Ciudad de Kumul':'Hami','Yarkanda':'Yarkant','Maradi':'Maradi','Montreal':'Montreal','Zúrich':'Zurich','Gaza':'Gaza','Cracovia':'Krakow','Reikiavik':'Reykjavik'}
HISPANOS=set('ESP MEX GTM HND SLV NIC CRI PAN CUB DOM PRI COL VEN ECU PER BOL CHL ARG URY PRY GNQ'.split())
def ciudad(p):
    n,e,s=p['NAME'],p['NAME_EN'],p['NAME_ES']
    if s and (ll(n)==ll(s) and p['ADM0_A3'] in HISPANOS or n==s): return s
    e=e if re.search(r' (City|County)$',n) else re.sub(r' (City|County)$','',e) if ll(re.sub(r' (City|County)$','',e))==ll(n) or parec(re.sub(r' (City|County)$','',e),n)>.8 else e
    if not e or ll(e)==ll(n): return n
    otros=[n,p['NAMEASCII'],p['NAME_FR'],p['NAME_DE'],p['NAME_IT'],p['NAME_NL'],p['NAME_PT'],p['NAME_ES'].replace('Ciudad de ','').replace('Ciudad ',''),*re.split(r'[|,]',p['NAMEALT'])]
    b=sum(parec(e,o)>=.62 for o in otros if o and ll(o)!=ll(e))+any(o and ll(o)==ll(e) for o in otros); return e if b else n
ix=collections.defaultdict(list); cs={}
for p in dbf(N+'ne_10m_populated_places.dbf'): ix[p['NAME_ES'] or p['NAME']].append((float(p['LONGITUDE']),float(p['LATITUDE']),p))
for i,q in enumerate(capas['ciudades']):
    p=min(ix[q[0]],key=lambda t:abs(t[0]-q[1])+abs(t[1]-q[2])); assert abs(p[0]-q[1])+abs(p[1]-q[2])<.02,q; e=MANO.get(q[0]) or ciudad(p[2])
    if e!=q[0]: cs[i]=e
# ríos: por nombre; si un mismo nombre español corresponde a varios ingleses, manda el que sea clara mayoría
MANOR={'Rojo':'Red River','Amarillo':'Yellow River','Blanco':'White River','Esclavos':'Slave River','de la Paz':'Peace River','del Oso':'Bear River','Gran del Oso':'Great Bear River','Plumas':'Feather River','Salmón':'Salmon River','Bravo':'Rio Grande','San Lorenzo':'St. Lawrence','Volta Negro':'Black Volta','Río Outaouais':'Ottawa','Río Stora Lule':'Stora Lule','Purificación':'Purificación','Sabinas':'Sabinas','Sir Daria':'Syr Darya','Amu Daria':'Amu Darya'}; rr=collections.defaultdict(collections.Counter); ri={}
for r in dbf(N+'ne_10m_rivers_lake_centerlines_scale_rank.dbf'): e=re.sub(r' (River|He)$','',r['name_en'] or r['name']); e=r['name_es'] if '\ufffd' in e or r['name']==r['name_es'] else e if any(parec(e,o)>.55 for o in(r['name'],r['name_es'],r['name_fr'],r['name_de'],r['name_it']) if o) else r['name']; rr[r['name_es'] or r['name']][e]+=1
for n in sorted(rios):
    c=rr[re.sub(r'\s+',' ',n)]
    (e,k),t=c.most_common(1)[0],sum(c.values()); e=MANOR.get(n) or (e if k>=.6*t else n)
    if e and e!=n: ri[n]=e
json.dump({'paises':pa,'cifras':ci,'ciudades':cs,'rios':ri},open(D+'en.json','w'),ensure_ascii=False,separators=(',',':'))
print(len(pa),len(ci),len(cs),len(ri),os.path.getsize(D+'en.json'))
if len(sys.argv)>2:
    print('PAÍSES',[(capas['paises'][i][0],e) for i,e in pa.items()]); print('CIUDADES',[(capas['ciudades'][i][0],e) for i,e in cs.items() if capas['ciudades'][i][3]<=5]); print('RÍOS',list(ri.items()))

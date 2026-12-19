import json,os,runpy
src=open('src/e_vectores.py').read().split('B=[]')[0]; exec(src)
B=[]
for f in json.load(open('ne/front10.json'))['features']:
    g=f['geometry']
    if not g: continue
    for l in (g['coordinates'] if g['type']=='MultiLineString' else [g['coordinates']]): B.append([round(v,3) for q in dp([tuple(c[:2]) for c in l],.002) for v in q])
o='docs/fronteras10.json'; json.dump(B,open(o,'w'),separators=(',',':')); print(len(B),sum(map(len,B))//2,os.path.getsize(o)/1e6)

# Junta los bloques de localidades chicos (<70 kB) en lugares/varios.json y anota la lista en capas.json,
# para no pasar de 512 archivos por versión del artifact. Se corre después de j_lugares.py.
import os, json, sys
P = sys.argv[1].rstrip('/') + '/'; L = P + 'lugares/'
t = {f[:-5]: os.path.getsize(L + f) for f in os.listdir(L) if f != 'varios.json'}
g = sorted([k for k in t if t[k] > 70000], key=lambda k: tuple(map(int, k.split('-')))); c = [k for k in t if k not in g]
json.dump({k: json.load(open(f'{L}{k}.json')) for k in c}, open(L + 'varios.json', 'w'), ensure_ascii=False, separators=(',', ':'))
for k in c: os.remove(f'{L}{k}.json')
d = json.load(open(P + 'capas.json')); d['bloques'] = g; d['sueltos'] = c
json.dump(d, open(P + 'capas.json', 'w'), ensure_ascii=False, separators=(',', ':'))

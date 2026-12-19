import numpy as np, json, glob, tifffile, time
from scipy import ndimage
t0 = time.time()
W, H = 21600, 10800
f = np.load('raw/f.npy'); t = np.load('raw/t.npy'); pais = np.load('raw/pais.npy')
P = json.load(open('raw/paises.json'))
fila = np.cos(np.radians(90 - (np.arange(H) + .5) / 60)) * (6371.0088 * np.pi / H) ** 2

# población 30" -> 1'
tif = glob.glob('pop/x/*.tif')[0]
with tifffile.TiffFile(tif) as T:
    p = T.pages[0]; tp = p.tags['ModelTiepointTag'].value; sc = p.tags['ModelPixelScaleTag'].value
    q = p.asarray(maxworkers=16)
q = np.where(q > 0, q, 0).astype(np.float64)
print(q.shape, tp[3], tp[4], sc[0], 'total', q.sum() / 1e9)
lat = tp[4] - (np.arange(q.shape[0]) + .5) * sc[1]; lon = tp[3] + (np.arange(q.shape[1]) + .5) * sc[0]
yi = np.clip(((90 - lat) * 60).astype(int), 0, H - 1); xi = ((lon + 180) * 60).astype(int) % W
pop = np.zeros((H, W))
ry = np.flatnonzero(np.diff(yi, prepend=-1)); tmp = np.add.reduceat(q, ry, axis=0)
col = np.zeros((tmp.shape[0], W))
o = np.argsort(xi, kind='stable'); u, st = np.unique(xi[o], return_index=True)
col[:, u] = np.add.reduceat(tmp[:, o], st, axis=1); pop[yi[ry]] += col
print('conservada', pop.sum() / 1e9, time.time() - t0)

# quien cae en celdas de mar o lago por resolución se asigna a la tierra más cercana
fuera = (t != 0) & (pop > 0)
ys, xs = np.nonzero(fuera)
idx = ndimage.distance_transform_edt(t != 0, return_distances=False, return_indices=True)
v = pop[ys, xs]; pop[ys, xs] = 0
np.add.at(pop, (idx[0][ys, xs], idx[1][ys, xs]), v)
print('reasignada', v.sum() / 1e6, 'M', time.time() - t0)

tierra = t == 0; oc = t == 1
A = np.broadcast_to(fila[:, None], (H, W))
ft = f[tierra].astype(int)
ha = np.bincount(ft, A[tierra], minlength=1700); hp = np.bincount(ft, pop[tierra], minlength=1700)
hb = np.bincount(-f[oc].astype(int), A[oc], minlength=1800)
# perdida[k] = superficie con cota < k ; ganada[k] = fondo con cota >= -k
perd = np.concatenate([[0], np.cumsum(ha)])[:1650]; gente = np.concatenate([[0], np.cumsum(hp)])[:1650]
gan = np.cumsum(hb)[:1750]
niv = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 20, 25, 30, 40, 50, 60, 66, 70, 80, 100, 125, 150, 200, 250, 300, 400, 500, 600, 800, 1000, 1300, 1649]
pi = pais[tierra]
# población sin país (costa): al país más cercano
sin = (pais == 0) & (pop > 0)
idx = ndimage.distance_transform_edt(pais == 0, return_distances=False, return_indices=True)
pa2 = pais.copy(); pa2[sin] = pais[idx[0][sin], idx[1][sin]]; pi = pa2[tierra]
m = np.bincount(pi.astype(np.int64) * 1700 + ft, pop[tierra], minlength=(len(P) + 1) * 1700).reshape(-1, 1700)
cu = np.concatenate([np.zeros((m.shape[0], 1)), np.cumsum(m, 1)], 1)
paises = []
for i, (n, a, _) in enumerate(P, 1):
    tot = m[i].sum()
    if tot > 5000: paises.append([n, round(tot / 1e3), [round(cu[i, k] / 1e3) for k in niv]])
paises.sort(key=lambda x: -x[1])
json.dump({'tierra': round(ha.sum()), 'oceano': round(hb.sum()), 'gente': round(hp.sum() / 1e3),
           'perdida': [round(x / 100) for x in perd], 'afectada': [round(x / 1e4) for x in gente], 'ganada': [round(x / 100) for x in gan],
           'niveles': niv, 'paises': paises}, open('sitio/cifras.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print('tierra', ha.sum() / 1e6, 'gente', hp.sum() / 1e9)
for L in (1, 2, 5, 7, 10, 20, 66, 100): print(L, 'km2', round(perd[L] / 1e6, 2), 'gente M', round(gente[L] / 1e6))
for k in (1, 10, 66): print(k, [(p[0], p[2][niv.index(k)]) for p in sorted(paises, key=lambda p: -p[2][niv.index(k)])[:6]])
import os; print(os.path.getsize('sitio/cifras.json'), time.time() - t0)

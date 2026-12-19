import re,numpy as np
t=np.load('raw/t.npy',mmap_mode='r'); cov=np.load('raw/tierra.npy',mmap_mode='r')
v=sorted(set(re.findall(r'ETOPO_2022_v1_15s_([NS])(\d\d)([EW])(\d{3})_surface\.tif',open('raw/lista15.html').read())))
out=[];lat=set()
for ns,a,ew,o in v:
    la=int(a)*(1 if ns=='N' else -1); lo=int(o)*(1 if ew=='E' else -1); lat.add(la)
    y0=(90-la)*60; x0=(lo+180)*60   # nombre = esquina superior izquierda
    if la<=-60 or y0>=10800: continue
    if (np.asarray(cov[y0:y0+900,x0:x0+900])>0).any(): out.append(f'ETOPO_2022_v1_15s_{ns}{a}{ew}{o}_surface.tif')
print(sorted(lat)); print(len(out)); open('raw/bajar15.txt','w').write('\n'.join(out)+'\n')

import tifffile, numpy as np, time
t=time.time()
with tifffile.TiffFile('raw/etopo.tif') as f:
    p=f.pages[0]; print(p.shape,p.dtype,p.compression,p.tags.get('ModelTiepointTag'),p.tags.get('ModelPixelScaleTag'))
    z=p.asarray(maxworkers=16)
print(z.shape,z.min(),z.max(),time.time()-t)
np.save('raw/z.npy',z.astype(np.float32))
def g(la,lo): return z[int((90-la)*60),int((lo+180)*60)]
for n,la,lo in [('Everest',27.99,86.92),('Caspio',42,50.5),('Mar Muerto',31.5,35.5),('Santiago',-33.45,-70.66),('Superior',47.5,-88),('Baikal',53.5,108),('Amsterdam',52.37,4.9),('Titicaca',-15.8,-69.4),('Antartida',-85,0)]: print(n,g(la,lo))

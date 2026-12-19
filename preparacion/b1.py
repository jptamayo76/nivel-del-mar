# reconstruye el modelo actual de 1' (z, cota, lago) desde los mosaicos de nivel 3
import numpy as np; from PIL import Image; from concurrent.futures import ThreadPoolExecutor as T
D='../docs/m/'; z=np.empty((10800,21600),np.int16); f=z.copy(); g=np.empty(z.shape,np.uint8)
def u(k):
    x,y=k%16,k//16; a=np.asarray(Image.open(f'{D}3-{x}-{y}.webp').convert('RGB')).astype(np.int32)[1:-1,1:-1]; s=(slice(y*1350,y*1350+1350),slice(x*1350,x*1350+1350))
    q=a[...,0]+(a[...,1]&15)*256-2048; z[s]=q; f[s]=q+(a[...,1]>>4&7)*256+a[...,2]; g[s]=a[...,1]>>7
with T(12) as e: list(e.map(u,range(128)))
import os; os.makedirs('raw',exist_ok=True); np.save('raw/z3.npy',z); np.save('raw/f3.npy',f); np.save('raw/g3.npy',g)
A=np.cos(np.radians(90-(np.arange(10800)+.5)/60))*(6371.0088*np.pi/10800)**2
print('tierra', ((f>=0)&(g==0)).sum(1)@A/1e6, 'oceano',(f<0).sum(1)@A/1e6, 'inund66',((f>=0)&(f<66)&(g==0)).sum(1)@A/1e6)
for n,la,lo in (('ross',-80,-175),('antartida',-85,0),('groenl',72,-40),('filchner',-80,-45),('wais',-79,-110)): j,i=int((90-la)*60),int((lo+180)*60); print(n,z[j,i],f[j,i])

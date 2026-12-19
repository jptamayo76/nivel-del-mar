# máscara de hielo a 4' (R: resto del mundo, G: Groenlandia) y cobertura a 1' de las zonas con hielo
import json,numpy as np; from PIL import Image,ImageDraw; Image.MAX_IMAGE_PIXELS=None
W,H=21600,10800
def pol(fs,flt=None):
    o=[]
    for f in fs:
        for t in json.load(open(f'ne/{f}.json'))['features']:
            if flt and not flt(t['properties']): continue
            g=t['geometry']
            if g: o+= g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']]
    o.sort(key=lambda p:-np.ptp(np.array(p[0])[:,0])*np.ptp(np.array(p[0])[:,1])); return o
def ras(ps):
    im=Image.new('L',(W,H),0); d=ImageDraw.Draw(im)
    for p in ps:
        for k,r in enumerate(p): a=np.array(r)[:,:2]; d.polygon(list(zip(((a[:,0]+180)*60-.5).tolist(),((90-a[:,1])*60-.5).tolist())),fill=0 if k else 1)
    return np.asarray(im)
h=ras(pol(['ne_10m_glaciated_areas','ne_10m_antarctic_ice_shelves_polys'])); g=ras(pol(['ne_10m_admin_0_countries'],lambda p:p['ADM0_A3']=='GRL'))
from scipy.ndimage import binary_dilation
g=binary_dilation(g>0,iterations=4); np.save('raw/hielo1.npy',h); np.save('raw/grl.npy',g)
m=lambda a:(a.reshape(2700,4,5400,4).mean((1,3))*255).round().astype(np.uint8)
R,G=m((h>0)&~g),m((h>0)&g); Image.fromarray(np.stack([R,G,R*0],2)).save('raw/hielo.webp',lossless=True,quality=90,method=6,exact=True); import os; print(os.path.getsize('raw/hielo.webp'),(R>0).mean(),(G>0).mean())

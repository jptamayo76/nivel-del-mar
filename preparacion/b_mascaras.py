import json,numpy as np,sys
from concurrent.futures import ProcessPoolExecutor
from PIL import Image,ImageDraw
Image.MAX_IMAGE_PIXELS=None
W,H=21600,10800
def polys(files,flt=None):
    out=[]
    for f in files:
        for ft in json.load(open(f'ne/{f}.json'))['features']:
            if flt and not flt(ft['properties']): continue
            g=ft['geometry']
            if not g: continue
            ps=g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']]
            for p in ps:
                r=np.array(p[0])[:,:2]; out.append((np.ptp(r[:,0])*np.ptp(r[:,1]),p))
    out.sort(key=lambda t:-t[0]); return [p for _,p in out]
def cov(files,name,ss=3,strips=10):
    ps=polys(files); res=np.zeros((H,W),np.uint8); h=H//strips
    for s in range(strips):
        y0=s*h; top=90-y0/60; bot=90-(y0+h)/60
        im=Image.new('L',(W*ss,h*ss),0); d=ImageDraw.Draw(im)
        for p in ps:
            e=np.array(p[0])[:,:2]
            if e[:,1].max()<bot or e[:,1].min()>top: continue
            for k,r in enumerate(p):
                a=np.array(r)[:,:2]; x=(a[:,0]+180)*60*ss-.5; y=((90-a[:,1])*60-y0)*ss-.5
                d.polygon(list(zip(x.tolist(),y.tolist())),fill=0 if k else 1)
        a=np.asarray(im).reshape(h,ss,W,ss).sum((1,3),dtype=np.uint8); res[y0:y0+h]=a
    np.save(f'raw/{name}.npy',res); return name,float((res>0).mean())
def paises():
    fs=json.load(open('ne/ne_10m_admin_0_countries.json'))['features']
    im=Image.new('I;16',(W,H),0); im=Image.new('I',(W,H),0); d=ImageDraw.Draw(im); L=[]
    items=[]
    for i,ft in enumerate(fs):
        L.append((ft['properties']['NAME_ES'],ft['properties']['ADM0_A3'],ft['properties']['POP_EST']))
        g=ft['geometry']; ps=g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']]
        for p in ps:
            r=np.array(p[0])[:,:2]; items.append((np.ptp(r[:,0])*np.ptp(r[:,1]),i+1,p[0]))
    items.sort(key=lambda t:-t[0])   # sin huecos: lo pequeño pisa a lo grande (Lesoto, Vaticano)
    for _,i,r in items:
        a=np.array(r)[:,:2]; d.polygon(list(zip(((a[:,0]+180)*60-.5).tolist(),((90-a[:,1])*60-.5).tolist())),fill=i)
    np.save('raw/pais.npy',np.asarray(im).astype(np.uint16)); json.dump(L,open('raw/paises.json','w')); return 'pais',len(L)
if __name__=='__main__':
    with ProcessPoolExecutor(4) as ex:
        fs=[ex.submit(cov,['ne_10m_land','ne_10m_minor_islands'],'tierra'),ex.submit(cov,['ne_10m_lakes'],'lagos'),
            ex.submit(cov,['ne_10m_glaciated_areas','ne_10m_antarctic_ice_shelves_polys'],'hielo'),ex.submit(paises)]
        for f in fs: print(f.result())
    for n in('tierra','lagos','hielo'):
        m=np.load(f'raw/{n}.npy',mmap_mode='r')
        print(n,{k:int(m[int((90-la)*60),int((lo+180)*60)]) for k,la,lo in [('caspio',42,50.5),('muerto',31.5,35.5),('negro',43,34),('maracaibo',9.8,-71.5),('amsterdam',52.37,4.9),('ross',-80,-175),('antartida',-85,0),('groenl',72,-40),('superior',47.5,-88)]})

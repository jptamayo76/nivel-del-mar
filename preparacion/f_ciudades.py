import numpy as np,json
f=np.load('raw/f.npy',mmap_mode='r');c=np.load('raw/c.npy',mmap_mode='r');t=np.load('raw/t.npy',mmap_mode='r')
d=json.load(open('sitio/capas.json')); m=0; out=[]
h=lambda k: k if abs(k)<=400 else int(round(np.sign(k)*400*np.exp((abs(k)-400)/400)))
for q in d['ciudades']:
    q=q[:6]; y,x=int((90-q[2])*60),int((q[1]+180)*60); best=None
    for dy in range(-3,4):
        for dx in range(-3,4):
            Y,X=min(max(y+dy,0),10799),(x+dx)%21600
            if t[Y,X]==0:
                k=(dy*dy+dx*dx,int(f[Y,X]))
                if best is None or k<best: best=k
    if best is None: m+=1; best=(0,0)
    q.append(h(best[1])); out.append(q)
d['ciudades']=out; json.dump(d,open('sitio/capas.json','w'),ensure_ascii=False,separators=(',',':'))
print('sin tierra cercana',m)
for n in('Tokio','Shanghái','Bangkok','Ámsterdam','Nueva York','Valparaíso','Santiago de Chile','Venecia','Miami','Daca','Londres','Buenos Aires','Concepción','Iquique'): print([ (q[0],q[4],q[6]) for q in out if q[0]==n][:1])

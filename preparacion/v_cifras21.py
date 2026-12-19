# cifras del hielo por nivel (0 a -120 m): superficie total y fondo marino emergido que queda debajo. Uso: v_cifras21.py area21.json
import sys,json,numpy as np; from PIL import Image; Image.MAX_IMAGE_PIXELS=None
D='../docs/'; a=np.array(Image.open(D+'m/0-0-0.webp').convert('RGB')).astype(int); H,W=a.shape[:2]; z=a[...,0]+(a[...,1]&15)*256-2048; f=z+(a[...,1]>>4&7)*256+a[...,2]
h=np.array(Image.open(D+'m/hielo21.webp').convert('RGB'))[:H*2].reshape(H,2,W,2,3).mean((1,3)); km=(np.cos(np.radians(90-(np.arange(H)+.5)/H*180))*(40075.017/W)*(20003.9/H))[:,None]*np.ones((1,W))/1e6
# glaciares de montaña, desde su atlas
i=json.load(open(D+'m/montana21.json')); A=np.array(Image.open(D+'m/montana21.webp').convert('L')); t=i['t']; M=np.zeros((i['h']*t,i['w']*t),np.uint8)
for k,n in enumerate(i['i']): y,x=divmod(n,i['w']); u,v=k//i['k']*(t+2)+1,k%i['k']*(t+2)+1; M[y*t:y*t+t,x*t:x*t+t]=A[u:u+t,v:v+t]
q=M.shape[0]//H; B=M.reshape(H,q,W,q).swapaxes(1,2).reshape(H*W,q*q); con=np.flatnonzero(B.max(1)>127); B=B[con]
def frac(n):
    o=np.zeros(H*W)
    if n>48: o[con]=(B>128+127*(120-n)/72).mean(1)
    return o.reshape(H,W)
area=json.load(open(sys.argv[1])); em,ba,tot,mon=[],[],[],[]
for n in range(121):
    e=(f<0)&(f>=-n); g=((h[...,0]>60+180*(1-n/120)-.5) if n<120 else (h[...,2]>127)).astype(float); m=frac(n); mon.append(float((m*km).sum())); em.append(float(km[e].sum())); ba.append(float((np.maximum(g,m)*km)[e].sum())); tot.append(round(area[n]+mon[-1],2))
c=json.load(open(D+'cifras.json')); print('montaña',[round(mon[n],2) for n in (50,60,90,119,120)],'total',[tot[n] for n in (0,30,60,90,120)],'fondo emergido a -120',em[120],'en el panel',c['ganada'][120]/1e4,'bajo hielo',ba[120],ba[60])
c['hielo21']={'area':tot,'fondo':[round(b/max(e,1e-9),4) for b,e in zip(ba,em)]}; json.dump(c,open(D+'cifras.json','w'),ensure_ascii=False,separators=(',',':'))

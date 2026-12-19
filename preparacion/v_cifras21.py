# cifras del hielo por nivel (0 a -120 m): superficie total y fondo marino emergido que queda debajo. Uso: v_cifras21.py area21.json
import sys,json,numpy as np; from PIL import Image
D='../docs/'; a=np.array(Image.open(D+'m/0-0-0.webp').convert('RGB')).astype(int); H,W=a.shape[:2]; z=a[...,0]+(a[...,1]&15)*256-2048; f=z+(a[...,1]>>4&7)*256+a[...,2]
h=np.array(Image.open(D+'m/hielo21.webp').convert('RGB'))[:H*2].reshape(H,2,W,2,3).mean((1,3)); km=(np.cos(np.radians(90-(np.arange(H)+.5)/H*180))*(40075.017/W)*(20003.9/H))[:,None]*np.ones((1,W))/1e6
em=[float(km[(f<0)&(f>=-n)].sum()) for n in range(121)]; ba=[float(km[(f<0)&(f>=-n)&((h[...,0]>60+180*(1-n/120)-.5) if n<120 else (h[...,2]>127))].sum()) for n in range(121)]
c=json.load(open(D+'cifras.json')); print('emergido a -120',em[120],'en el panel',c['ganada'][120]/1e4,'bajo hielo',ba[120],ba[60]); c['hielo21']={'area':json.load(open(sys.argv[1])),'fondo':[round(b/max(e,1e-9),4) for b,e in zip(ba,em)]}; json.dump(c,open(D+'cifras.json','w'),ensure_ascii=False,separators=(',',':'))

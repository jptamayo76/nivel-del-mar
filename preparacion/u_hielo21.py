# Hielos de la última glaciación: PaleoMIST 1.0 (Gowan y otros 2021, CC BY 4.0, doi.org/10.1594/PANGAEA.905800) -> docs/m/hielo21.webp
# R: nivel del mar al que desaparece el hielo (60 = -120 m, 240 = hoy, 255 = sigue hoy) · G: sombreado de su superficie · B: cobertura en el máximo
# docs/m/espesor21.webp: espesor en el máximo (20 m por unidad). Uso: u_hielo21.py carpeta salida
import sys,numpy as np,h5py,json; from PIL import Image,ImageDraw; from scipy import ndimage as nd
E,O=sys.argv[1:3]; T=[20000,17500,15000,12500,10000,7500,5000,2500,0]
# exceso de hielo respecto de hoy, en metros de nivel del mar (volume_sorted.txt), llevado a -120 m en el máximo
V={}
for r in ('North_America','Eurasia','Antarctica','Patagonia'):
    for l in open(f'{E}/i/{r}/volume_sorted.txt'): a=l.split(); V[int(a[0])]=V.get(int(a[0]),0)+float(a[3])
NIV=np.array([-120*(V[t]-V[0])/(V[20000]-V[0]) for t in T]); NIV[-1]=0; COD=60+180*(1+NIV/120); print('niveles',dict(zip(T,NIV.round(1))))
a,f=6378137.,1/298.257223563; e2=f*(2-f); e=e2**.5; rad=np.radians
def q_(s): return (1-e2)*(s/(1-e2*s*s)-np.log((1-e*s)/(1+e*s))/(2*e))
def laea(lo0,la0):
    qp=q_(1.); Rq=a*(qp/2)**.5; b0=np.arcsin(q_(np.sin(rad(la0)))/qp); D=1. if abs(la0)==90 else a*np.cos(rad(la0))/(1-e2*np.sin(rad(la0))**2)**.5/(Rq*np.cos(b0))
    def p(lo,la):
        b=np.arcsin(np.clip(q_(np.sin(rad(la)))/qp,-1,1)); d=rad(lo-lo0); B=Rq*(2/np.maximum(1e-9,1+np.sin(b0)*np.sin(b)+np.cos(b0)*np.cos(b)*np.cos(d)))**.5
        return B*D*np.cos(b)*np.sin(d),B/D*(np.cos(b0)*np.sin(b)-np.sin(b0)*np.cos(b)*np.cos(d))
    return p
def estereo(lo,la,ts=-71):
    t=lambda s:np.tan(np.pi/4-s/2)/((1-e*np.sin(s))/(1+e*np.sin(s)))**(e/2); c=rad(-ts); m=np.cos(c)/(1-e2*np.sin(c)**2)**.5; r=a*m*t(rad(-np.asarray(la,float)))/t(c); return r*np.sin(rad(lo)),r*np.cos(rad(lo))
REG={'North_America':(laea(-94,60),(-135,25)),'Eurasia':(laea(0,90),(-12,47)),'Antarctica':(estereo,None),'Patagonia':(laea(-73,-45),(-80,-57))}
W,H=5400,2700; LO=(np.arange(W)+.5)/W*360-180; LA=90-(np.arange(H)+.5)/H*180
R=np.zeros((H,W),np.float32); B=np.zeros((H,W),np.float32); G=np.full((H,W),1.,np.float32); ES=np.zeros((H,W),np.float32); P=2500. # malla de trabajo, m
for r,(pr,esq) in REG.items():
    h=h5py.File(f'{E}/d/{r}/esp_20000.nc'); es=h['z'][:]; su=h5py.File(f'{E}/i/{r}/20000.nc')['z'][:]; x0,y0=(float(h['x'][0]),float(h['y'][0])) if esq is None else pr(*map(float,esq)); ny,nx=es.shape; w,hh=(nx-1)*2+1,(ny-1)*2+1
    def masc(t):
        im=np.zeros((hh,w),bool)
        for b in open(f'{E}/d/{r}/{t}.gmt').read().split('>')[1:]:
            p=np.array([l.split()[:2] for l in b.split('\n') if l and l[0] not in '#'],float)
            if len(p)<3: continue
            X,Y=pr(p[:,0],p[:,1]); k=Image.new('1',(w,hh)); ImageDraw.Draw(k).polygon(list(zip(((X-x0)/P).tolist(),((Y-y0)/P).tolist())),fill=1); im^=np.asarray(k)
        return im
    M=[masc(t) for t in T]
    for k in range(len(T)-2,-1,-1): M[k]=M[k]|M[k+1]   # solo retroceso
    c=np.zeros((hh,w),np.float32); c[M[-1]]=255; fuera=nd.distance_transform_edt(~M[0])*P/1000; c[~M[0]]=np.maximum(0,60-fuera[~M[0]])
    for k in range(len(T)-1):
        z=M[k]&~M[k+1]
        if not z.any(): continue
        d=nd.distance_transform_edt(M[k]); s=nd.distance_transform_edt(~M[k+1]) if M[k+1].any() else np.full(d.shape,1e9)
        et,n=nd.label(M[k]); mx=nd.maximum(d,et,np.arange(n+1)); con=nd.maximum(M[k+1],et,np.arange(n+1)); s2=np.where(np.asarray(con)[et]>0,s,np.asarray(mx)[et]-d+.5); fr=d/(d+s2); c[z]=(COD[k]+(COD[k+1]-COD[k])*fr)[z]
    ice=np.kron(es>50,np.ones((2,2)))[:hh,:w]>0; print(r,'acuerdo margen/espesor',round((ice&M[0]).sum()/(ice|M[0]).sum(),3),'área',round(M[0].sum()*6.25e-6,2))
    su=nd.gaussian_filter(np.nan_to_num(su),2.5); es=nd.gaussian_filter(np.nan_to_num(es),2)
    lo,la=np.meshgrid(LO,LA); dentro=(la>24)&(la<89.9) if r!='Antarctica' and r!='Patagonia' else la<-50 if r=='Antarctica' else (la<-25)&(la>-58)&(lo>-85)&(lo<-55)
    if r=='North_America': dentro&=(lo<5)|(lo>170)
    if r=='Eurasia': dentro&=(la>45)
    yy,xx=np.nonzero(dentro); X,Y=pr(lo[yy,xx],la[yy,xx]); u,v=(X-x0)/P,(Y-y0)/P; s=lambda A,k=1:nd.map_coordinates(A.astype(np.float32),[v/k,u/k],order=1,cval=0)
    cob=s(nd.gaussian_filter(M[0].astype(np.float32),1.2)); g=cob>B[yy,xx]; B[yy,xx]=np.maximum(B[yy,xx],cob); R[yy,xx]=np.maximum(R[yy,xx],s(c)); SU=s(su,2); q=s(es,2); ES[yy,xx]=np.maximum(ES[yy,xx],np.where(cob>.3,q,0)); g&=cob>.02
    S=np.zeros((H,W),np.float32); S[yy,xx]=SU; m=np.cos(rad(LA))[:,None].clip(.15); tx=7413.; ex=9*(tx/1850)**.55/tx/2; gx=(np.roll(S,-1,1)-np.roll(S,1,1))*ex/m; gy=(np.roll(S,-1,0)-np.roll(S,1,0))*ex
    l=(.55*gx+.6*gy+.75)/.7637/np.sqrt(1+gx*gx+gy*gy); l/=.75/.7637; G[yy[g],xx[g]]=l[yy[g],xx[g]]
km=lambda m:float((m*(np.cos(rad(LA))[:,None]*(40075.017/W)*(20003.9/H))).sum())/1e6
niv=np.arange(0,121); area=[round(km(R>=60+180*(1-n/120)-.5) if n<120 else km(B),2) for n in niv]; print('área por nivel',area[0],area[10],area[30],area[60],area[90],area[120],'espesor máx',ES.max())
Image.fromarray(np.stack([R.round(),(G*128).clip(60,200)//2*2,(B*255).round()],2).astype(np.uint8)).save(f'{O}/hielo21.webp',lossless=True,quality=90,method=6,exact=True)
Image.fromarray((ES[:2700,:].reshape(675,4,1350,4).max((1,3))/20).round().clip(0,255).astype(np.uint8)).convert('RGB').save(f'{O}/espesor21.webp',lossless=True,quality=90,method=6,exact=True)
json.dump(area,open(f'{O}/area21.json','w')); import os; print({k:os.path.getsize(f'{O}/{k}') for k in os.listdir(O) if '21' in k})

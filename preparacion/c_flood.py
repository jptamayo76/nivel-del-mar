import numpy as np,ctypes,os,time
t0=time.time(); lib=ctypes.CDLL(os.path.abspath('src/flood.so'))
z=np.load('raw/z.npy');cov=np.load('raw/tierra.npy');lag=np.load('raw/lagos.npy')
c=np.empty(z.shape,np.int16);f=np.empty(z.shape,np.int16);t=np.empty(z.shape,np.uint8)
P=ctypes.c_void_p; lib.run(*[ctypes.c_void_p(a.ctypes.data) for a in(z,cov,lag,c,f,t)])
for n,a in(('c',c),('f',f),('t',t)): np.save(f'raw/{n}.npy',a)
print(time.time()-t0, c.min(),c.max(),f.min(),f.max(),(f.astype(int)-c).max())
ar=np.cos(np.radians(90-(np.arange(10800)+.5)/60))*(6371.0088*np.pi/10800)**2
A=lambda m:float((m.sum(1)*ar).sum()/1e6)
print('tierra',A(t==0),'lago',A(t==2),'oceano',A(t==1))
for L in(1,2,5,7,10,20,30,66,70,100): print(L,'inund',round(A((t==0)&(f<L)),2),'bathtub',round(A((t==0)&(c<L)),2))
for L in(-50,-120,-130,-200): print(L,'expuesto',round(A((t==1)&(c>=L)),2))
def g(M,la,lo): return int(M[int((90-la)*60),int((lo+180)*60)])
for n,la,lo in [('Caspio',42,50.5),('Mar Muerto',31.5,35.5),('Amsterdam',52.37,4.9),('Superior',47.5,-88),('Qattara',29.5,27.3),('Turpan',42.7,89.3),('Valle Muerte',36.2,-116.8),('Hudson',60,-85),('MarNegro',43,34),('Maracaibo',9.8,-71.5),('Flevoland',52.5,5.6),('NOLA',29.96,-90.05),('Titicaca',-15.8,-69.4)]: print(n,[g(M,la,lo) for M in(c,f,t)])

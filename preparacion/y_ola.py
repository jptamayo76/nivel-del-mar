# la ola del sitio: ícono (favicon.svg) e imagen para compartir (ola.svg, que después se pasa a JPG de 1200x630)
# Uso: y_ola.py carpeta_de_salida
import sys,math,random
B=[((-40,400),(60,372),(96,96),(282,84)),((372,78),(462,140),(452,246))]          # lomo: de la base a la punta del labio (los tramos se unen con una curva suave)
I=[((560,404),(400,436),(286,408),(256,334)),((228,262),(262,196),(330,184)),((384,176),(430,198),(452,246))]   # cara interior: de la hondonada a la punta
def muestra(segs,n=400):
    q=[]
    for a,b,c,d in segs:
        for i in range(n):
            t=i/n; q.append(tuple((1-t)**3*a[k]+3*(1-t)**2*t*b[k]+3*(1-t)*t*t*c[k]+t**3*d[k] for k in(0,1)))
    q.append(segs[-1][3]); s=[0]
    for p,r in zip(q,q[1:]): s.append(s[-1]+math.hypot(r[0]-p[0],r[1]-p[1]))
    r=[];j=0
    for i in range(n+1):
        d=s[-1]*i/n
        while j<len(s)-2 and s[j+1]<d: j+=1
        f=(d-s[j])/((s[j+1]-s[j]) or 1); r.append((q[j][0]+(q[j+1][0]-q[j][0])*f,q[j][1]+(q[j+1][1]-q[j][1])*f))
    return r
unir=lambda S:[S[0]]+[((2*p[3][0]-p[2][0],2*p[3][1]-p[2][1]) and (p[3],q[1],q[2],q[3])) for p,q in zip(S,S[1:])]
B=[B[0],(B[0][3],B[1][0],B[1][1],B[1][2])]; I=[I[0],(I[0][3],I[1][0],I[1][1],I[1][2]),(I[1][2],I[2][0],I[2][1],I[2][2])]
O,C=muestra(B),muestra(I); N=len(O)-1
mez=lambda t,w:(O[round(t*N)][0]*(1-w)+C[round(t*N)][0]*w,O[round(t*N)][1]*(1-w)+C[round(t*N)][1]*w)
P=lambda v:' '.join(f'{x:.1f},{y:.1f}' for x,y in v)
def veta(w,t0,t1,g,n=60):   # línea de agua que sigue la curva, gruesa al centro y fina en las puntas
    a=[];b=[]
    for i in range(n+1):
        u=i/n; t=t0+(t1-t0)*u; d=g*math.sin(math.pi*u)**.8/2; p=mez(t,w); q=mez(min(1,t+.004),w); r=mez(max(0,t-.004),w); x,y=q[0]-r[0],q[1]-r[1]; h=math.hypot(x,y) or 1; a.append((p[0]-y/h*d,p[1]+x/h*d)); b.append((p[0]+y/h*d,p[1]-x/h*d))
    return f'<polygon points="{P(a+b[::-1])}"/>'
def espuma(t0,ancho,rs,fin=1.0):   # franja blanca del lomo al labio con borde de burbujas
    n=80; ext=[O[round((t0+(fin-t0)*i/n)*N)] for i in range(n+1)]; w=lambda u:ancho*min(1,u*2.2)**.9; inn=[mez(t0+(fin-t0)*i/n,w(i/n)) for i in range(n+1)]
    s=f'<polygon points="{P(ext+inn[::-1])}"/>'; u=.06;k=0
    while u<1:
        r=rs[k%len(rs)]; x,y=mez(t0+(fin-t0)*u,w(u)); s+=f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r*min(1,.35+u*1.6):.1f}"/>'; u+=r*min(1,.35+u*1.6)*1.45/420; k+=1
    return s
def ola(vetas,esp): return f'<path d="M{P(O)} L{P(C[::-1])} L560,900 L-40,900Z" fill="url(#agua)"/><g fill="#5fb7dd">{vetas}</g><g fill="#fff">{esp}</g>'
GR='<linearGradient id="agua" x1="0" y1="80" x2="0" y2="512" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#1d78b0"/><stop offset=".55" stop-color="#125185"/><stop offset="1" stop-color="#0b2f52"/></linearGradient>'
punta=''.join(f'<circle cx="{x}" cy="{y}" r="{r}"/>' for x,y,r in [(452,246,20),(430,222,24),(404,206,18),(462,272,9)])
icono=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs>{GR}<clipPath id="c"><rect width="512" height="512" rx="112"/></clipPath></defs><g clip-path="url(#c)"><rect width="512" height="512" fill="#f3d58c"/><circle cx="356" cy="300" r="66" fill="#d8391f"/>{ola(veta(.42,.1,.9,20)+veta(.72,.16,.9,16),espuma(.4,.3,[22,30,24])+punta)}</g></svg>'
open(sys.argv[1]+'/favicon.svg','w').write(icono)
# ---- imagen para compartir: la misma ola, más detalle y un surfista en el tubo. Lo importante queda en el cuadrado central, que es lo que muestran algunos chats
random.seed(7)
def surfista(x,y,g,k):   # de pie sobre (x,y), inclinado g grados, hacia la izquierda de la ola
    t=lambda d,w:f'<path d="{d}" fill="none" stroke="#0a2238" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"/>'
    return (f'<g transform="translate({x:.1f} {y:.1f}) rotate({g}) scale({k})"><path d="M-40,-3 C-24,5 22,6 46,-7 C24,-5 -18,-6 -40,-3Z" fill="#fff" stroke="#0a2238" stroke-width="1.5"/>'
      +t('M-17,-5 L-14,-19 L-3,-25',6.5)+t('M15,-7 L12,-20 L-3,-25',6.5)+t('M-3,-26 L5,-45',9)+t('M4,-45 L-10,-41 L-23,-47',4.5)+t('M6,-45 L18,-40 L30,-46',4.5)+'<circle cx="10" cy="-56" r="6.5" fill="#0a2238"/></g>')
vet=''.join(veta(w,a,b,g) for w,a,b,g in [(.13,.06,.6,7),(.25,.02,.78,12),(.4,.1,.9,17),(.54,.04,.86,7),(.69,.14,.92,14),(.84,.2,.9,6)])
gota=''
for i in range(46):
    t=random.uniform(.5,1); x,y=O[round(t*N)]; d=random.uniform(6,46)*(1.25-abs(t-.8)); a=random.uniform(-2.3,-.5); gota+=f'<circle cx="{x+math.cos(a)*d:.1f}" cy="{y+math.sin(a)*d:.1f}" r="{random.uniform(1,3.6):.1f}"/>'
for i in range(16): gota+=f'<circle cx="{random.uniform(405,480):.1f}" cy="{random.uniform(262,330):.1f}" r="{random.uniform(1,3.2):.1f}"/>'
j=round(.3*N); sx,sy=C[j]; ang=math.degrees(math.atan2(C[j-4][1]-C[j+4][1],C[j-4][0]-C[j+4][0]))
lejos=''.join(f'<path d="M{x},{y} q{l/2},{-h} {l},0z"/>' for x,y,l,h in [(-200,402,110,11),(-118,402,80,7),(566,402,90,9),(650,402,120,12)])
brillo=''.join(f'<path d="M{x},{y} q{l/2},{-h} {l},0 q{-l/2},{-h*.35:.1f} {-l},0z"/>' for x,y,l,h in [(-150,440,130,9),(40,452,150,9),(250,458,170,10),(470,446,140,9),(620,470,120,8),(-60,484,120,8),(390,490,150,9),(160,496,130,8)])
grande=(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630"><defs>{GR}<linearGradient id="cielo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f0c565"/><stop offset=".8" stop-color="#fbeac0"/></linearGradient></defs>'
  f'<rect width="1200" height="630" fill="url(#cielo)"/><g transform="translate(236 -34) scale(1.32)"><circle cx="356" cy="292" r="84" fill="#d8391f"/><path d="M-400,401 H900 V700 H-400Z" fill="url(#agua)"/><g fill="#1a4f7d">{lejos}</g>'
  f'{ola(vet,espuma(.36,.3,[13,19,11,22,15,9,17])+punta+gota)}<g fill="#5fb7dd" opacity=".75">{brillo}</g>{surfista(sx,sy,round(ang,1),1.02)}</g></svg>')
open(sys.argv[1]+'/ola.svg','w').write(grande)

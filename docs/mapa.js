{
/* versión de los archivos, tomada de index.html */
const VER = new URL(document.currentScript?.src || location.href).search.replace(/^(?!\?v=).*/, '');
const $ = id => document.getElementById(id), MIN = -11000, MAX = 8900;
const nf = (v, d = 0) => v.toLocaleString('es-CL', { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: Math.abs(v) >= 1000 });
const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
const tope = (v, a, b) => Math.min(b, Math.max(a, v));

/* Alturas guardadas como código entero: lineal hasta ±400 m y logarítmico más allá. */
const cod = h => h >= -400 && h < 400 ? Math.floor(h) : h > 0 ? 400 + Math.floor(400 * Math.log(h / 400)) : -400 - Math.ceil(400 * Math.log(-h / 400));
const met = c => Math.abs(c) <= 400 ? c : Math.sign(c) * 400 * Math.exp((Math.abs(c) - 400) / 400);

/* Proyección de Miller. Mundo: x en 0..1, y en 0..ALTO (norte arriba). */
const YM = 1.25 * Math.asinh(Math.tan(.4 * Math.PI)), ALTO = YM / Math.PI, R = Math.PI / 180;
const px = lon => (lon + 180) / 360, py = lat => (YM - 1.25 * Math.asinh(Math.tan(.8 * tope(lat, -90, 90) * R))) / (2 * Math.PI);
const lonDe = x => ((x % 1 + 1) % 1) * 360 - 180, latDe = y => 1.25 * Math.atan(Math.sinh(.8 * (YM - y * 2 * Math.PI))) / R;

const ESC = [
  [-120, 'Última glaciación, hace unos 21.000 años'],
  [0, 'Hoy'],
  [1, 'Escenario de altas emisiones a 2100'],
  [7, 'Groenlandia sin hielo'],
  [66, 'Todo el hielo del planeta derretido']];
const PUENTES = [['Beringia', -170, 65, 5], ['Doggerland', 3, 54.5, 9], ['Sondalandia', 108, 2, 5], ['Sahul', 137, -10, 5], ['Plataforma patagónica', -64, -47, 5], ['Canal de la Mancha', -1.5, 50, 12], ['Estrecho de Bering', -169, 66, 12], ['Golfo Pérsico', 52, 27, 9]];

const HELADOS = [['Hielo de Norteamérica', -92, 57, 2.1], ['Hielo del norte de Europa', 25, 66, 3], ['Hielo de la Patagonia', -71, -46.5, 4.5], ['Glaciares de los Alpes', 10.5, 46.5, 20], ['Glaciares del Himalaya y el Tíbet', 86, 31.5, 11], ['Glaciares del este de Siberia', 150, 63, 4]];

/* ---------- estado ---------- */
/* Deshielo: desde qué nivel se muestra cada casquete sin hielo. */
const SIN_G = 7, SIN_A = 66;
let finoOk = !window.claude, finoBien = 0, finoMal = 0;
const zmax = () => finoOk ? 512 * 2 ** 16 : 86400 * 5;
let L = 66, meta = null, cx = px(-20), cy = .37, esc = 0, resalta = true, pt = null, cifras = null, capas = null, ciudades = [], W = 1, H = 1, D = 1, pend = false;
/* hielos de la última glaciación, visibles al bajar el mar */
let con21 = true, h21 = null, pide21 = null;
const glaciar = () => con21 && L < 0 && !!h21;
const estado = () => ({ L: meta ?? L, cx, cy, k: esc / escMin(), resalta, con21 });
const escMin = () => Math.max(W, H / ALTO);
const guarda = () => { try { localStorage.setItem('nivel-mar', JSON.stringify(estado())) } catch { } };
const pide = () => { if (!pend) { pend = true; requestAnimationFrame(dibuja) } };
const acota = () => { const m = escMin(); esc = tope(esc, m, zmax()); const h = H / esc / 2; cy = tope(cy, h, ALTO - h); if (h * 2 >= ALTO) cy = ALTO / 2; cx = (cx % 1 + 1) % 1; cpu?.mueve() };

/* ---------- WebGL ---------- */
const cv = $('gl'); let gl, cpu = null, prog, u = {}, texHielo = null;
const VS = `#version 300 es
uniform vec4 q; uniform float z; out vec2 p;
void main(){ vec2 a=vec2(gl_VertexID&1,gl_VertexID>>1); p=a; gl_Position=vec4(mix(q.xy,q.zw,a),z,1.); }`;
const FS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
in vec2 p; out vec4 o;
uniform sampler2D t, hielo; uniform vec4 geo; uniform vec2 my; uniform vec3 tam; uniform float L, Lm, marca, texel, cur; uniform vec2 sinh2; uniform sampler2D mascara; uniform vec4 enc; uniform float verLago; uniform sampler2D hielo21, mAtl, mIdx, mLo; uniform vec2 gla; uniform vec4 mg;
// geo: lon0, lon ancho, lat norte, lat alto · my: miller arriba y abajo · tam: ancho, alto, margen · cur: curvatura de los mosaicos Mercator (9 = no es Mercator), que traen la sombra en alfa
float som(ivec2 i){ return floor(texelFetch(t,i,0).a*255.+.5)/128.; }
const float PI=3.14159265;
float met(float c){ float a=abs(c); return a<=400.?c:sign(c)*400.*exp((a-400.)/400.); }
vec3 dec(ivec2 i){ int w=int(tam.x),h=int(tam.y); if(tam.z<.5) i.x=(i.x+w)%w; i=clamp(i,ivec2(0),ivec2(w-1,h-1));
  vec3 r=floor(texelFetch(t,i,0).rgb*255.+.5); float g=r.g, l=step(128.,g); g-=l*128.; float d=floor(g/16.); g-=d*16.;
  float z=r.r+g*256.-2048.; return vec3(z,z+d*256.+r.b,l); }
vec3 rampa(float v, vec3 a, vec3 b, vec3 c, vec3 d, vec3 e, vec4 s){
  vec3 k=mix(a,b,smoothstep(0.,s.x,v)); k=mix(k,c,smoothstep(s.x,s.y,v)); k=mix(k,d,smoothstep(s.y,s.z,v)); return mix(k,e,smoothstep(s.z,s.w,v)); }
void main(){
  float M=mix(my.x,my.y,p.y), lat=1.25*atan(sinh(.8*M)), v=cur<8.?p.y+cur*p.y*(1.-p.y):(geo.z-lat)/geo.w;
  vec2 c=vec2(p.x,v)*(tam.xy-2.*tam.z)+tam.z-.5, b=floor(c), f=c-b; ivec2 i=ivec2(b);
  float zm[16]; float zc=dec(i).x; float cz=0., agua=0., hoy=0., lago=0., fa=1e5, fb=-1e5;
  for(int y=0;y<4;y++)for(int x=0;x<4;x++){ vec3 k=dec(i+ivec2(x-1,y-1)); bool no=k.x<-2047.5; zm[y*4+x]=met(no?zc:k.x); if(!no){ fa=min(fa,k.y+.5); fb=max(fb,k.y+.5); }
    if(x>0&&x<3&&y>0&&y<3){ if(no) discard; float w=(x==1?1.-f.x:f.x)*(y==1?1.-f.y:f.y);
      cz+=w*k.x; agua+=w*clamp((k.y+.5-L)/4.,-1.,1.); hoy+=w*clamp((k.y+.5)/4.,-1.,1.); lago+=w*k.z; } }
  vec2 g=vec2(0.);
  for(int y=0;y<2;y++)for(int x=0;x<2;x++){ int n=(y+1)*4+x+1; float w=(x==0?1.-f.x:f.x)*(y==0?1.-f.y:f.y); g+=w*.5*vec2(zm[n+1]-zm[n-1],zm[n+4]-zm[n-4]); }
  g.x/=max(.15,cos(lat)); float h=met(cz), moj=1.-step(0.,agua), pro=max(0.,Lm-h), dl=lat/PI*180.;
  vec2 gs=g/texel*(moj>.5?3.:9.)*(texel<1850.?.42:pow(texel/1850.,.55)); vec3 nr=normalize(vec3(-gs.x,-gs.y,1.)); float luz=dot(nr,normalize(vec3(-.55,-.6,.75)))/.69;
  if(cur<8.) luz=mix(mix(som(i),som(i+ivec2(1,0)),f.x),mix(som(i+ivec2(0,1)),som(i+ivec2(1,1)),f.x),f.y);
  vec2 hu=vec2((geo.x+p.x*geo.y)/(2.*PI)+.5,.5-lat/PI); vec2 hi=texture(hielo,hu).rg; float ice=sinh2.y>.5?0.:hi.r+(sinh2.x>.5?0.:hi.g);
  vec3 mar=rampa(pro,vec3(.60,.83,.87),vec3(.34,.67,.80),vec3(.15,.45,.67),vec3(.07,.29,.50),vec3(.03,.14,.29),vec4(60.,900.,4200.,7500.));
  vec3 tie=rampa(h,vec3(.66,.75,.55),vec3(.83,.81,.62),vec3(.80,.68,.46),vec3(.62,.47,.35),mix(vec3(.95,.94,.93),vec3(.72,.60,.48),gla.x*clamp(-Lm/30.,0.,1.)),vec4(350.,1200.,2800.,5600.));
  tie=mix(tie,vec3(.955,.975,.985),smoothstep(.3,.6,ice));
  lago*=verLago;
  /* máscara de detalle.js: agua dulce, ciudad y edificios */
  vec2 mu=gl_FragCoord.xy*enc.zw+enc.xy; vec3 ms=enc.z==0.||any(lessThan(mu,vec2(0.)))||any(greaterThan(mu,vec2(1.)))?vec3(0.):texture(mascara,mu).rgb;
  vec3 k;
  if(agua<0.){ k=mar*mix(1.,clamp(luz,.6,1.35),.55);
    if(hoy>0.&&marca>.5&&lago<.5) k=mix(mix(vec3(.96,.36,.25),vec3(.60,.10,.16),smoothstep(0.,130.,pro))*mix(1.,clamp(luz,.7,1.3),.5)*(1.-.16*ms.g-.2*ms.b),k,ms.r); }
  else if(lago>.5) k=vec3(.29,.59,.77);
  else { if(hoy<0.&&marca>.5) tie=mix(vec3(.97,.87,.60),vec3(.80,.60,.30),smoothstep(0.,1.,log(1.+max(0.,-h))/9.)); k=mix(mix(mix(tie,vec3(.80,.73,.72),ms.g*.62)*mix(clamp(luz,.45,1.28),1.,ms.g*.35),vec3(.62,.54,.53),ms.b*.75),vec3(.29,.59,.77),ms.r); }
  float a=1.-smoothstep(.3,1.3,abs(hoy)/max(fwidth(hoy),1e-4)); if(abs(L)>.5) k=mix(k,vec3(1.),a*.75*step(abs(hoy),.95)*step(fa*fb,0.));
  a=1.-smoothstep(.2,1.2,abs(agua)/max(fwidth(agua),1e-4)); k=mix(k,vec3(.05,.17,.26),a*.6*step(abs(agua),.95)*step((fa-L)*(fb-L),0.));
  // mg: umbral según el nivel, peso de la vista lejana, lado de la baldosa, columnas del atlas
  if(mg.x<254.5){ vec2 ng=vec2(textureSize(mIdx,0)), gc=hu*ng*mg.z; ivec2 ti=clamp(ivec2(floor(gc/mg.z)),ivec2(0),ivec2(ng)-1); vec3 sl=floor(texelFetch(mIdx,ti,0).rgb*255.+.5); float v=0.;
    if(sl.b>.5){ float n=sl.r+sl.g*256.; v=textureLod(mAtl,(vec2(mod(n,mg.w),floor(n/mg.w))*(mg.z+2.)+1.+gc-vec2(ti)*mg.z)/vec2(textureSize(mAtl,0)),0.).r*255.; }
    float an=max(fwidth(v),4.), q=mix(clamp((v-mg.x)/an+.5,0.,1.),min(1.,texture(mLo,hu).r*255./190.)*(255.-mg.x)/127.,mg.y), hoyM=agua>=0.?smoothstep(.3,.6,ice):0.;
    k=mix(k,min(vec3(1.),vec3(.933,.96,.98)*mix(1.,clamp(luz,.45,1.28),.42)),q*.93*(1.-hoyM));
    k=mix(k,vec3(.28,.51,.68),.4*(1.-mg.y)*(1.-smoothstep(.3,1.3,abs(v-mg.x)/an))*step(.5,v)); }
  if(gla.x>.5){ vec3 g2=texture(hielo21,hu).rgb; float q=gla.y<60.8?g2.b:smoothstep(gla.y-1.,gla.y+1.,g2.r*255.), hoyH=agua>=0.?smoothstep(.3,.6,ice):0.;
    k=mix(k,min(vec3(1.),vec3(.894,.941,.973)*(.5+g2.g*255./256.)),q*.9*(1.-hoyH));
    k=mix(k,vec3(.28,.51,.68),.65*(1.-smoothstep(.3,1.3,abs(q-.5)/max(fwidth(q),1e-4)))*step(abs(q-.5),.49)); }
  o=vec4(k,1.); }`;
function inicia() {
  /* Sin GPU real se dibuja con el procesador (cpu.js); ?gl fuerza WebGL para pruebas. */
  gl = cv.getContext('webgl2', { antialias: false, alpha: false, depth: true, failIfMajorPerformanceCaveat: location.search !== '?gl' });
  if (!gl) { cpu = MotorCPU(cv, { YM, cod, met, listo: pide }); return }
  const sh = (t, s) => { const k = gl.createShader(t); gl.shaderSource(k, s); gl.compileShader(k); if (!gl.getShaderParameter(k, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error(gl.getShaderInfoLog(k)); return k };
  prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog); gl.useProgram(prog);
  for (const n of ['q', 'z', 't', 'hielo', 'geo', 'my', 'tam', 'L', 'Lm', 'marca', 'texel', 'cur', 'sinh2', 'mascara', 'enc', 'verLago', 'hielo21', 'gla', 'mAtl', 'mIdx', 'mLo', 'mg']) u[n] = gl.getUniformLocation(prog, n);
  gl.bindVertexArray(gl.createVertexArray()); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  texHielo = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, texHielo); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array(3));
}
const mapaBits = async b => { try { return await createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }) } catch { return createImageBitmap(b) } };
function texturaDe(d, w, h) { const t = textura(null, gl.NEAREST); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); return t }
function textura(bm, filtro) {
  const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t);
  if (bm) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bm);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filtro); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filtro);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}

/* ---------- mosaicos: 0 = mundo entero; 1..3 = 4x2, 8x4, 16x8 (hasta 1,8 km); 4 = 16x8 de 900 m en tierra; 5 = 32x16 de 450 m en
   costas y tierras bajas; 6..9 = roca bajo Groenlandia (norte) y la Antártida (sur), de 14,8 a 1,8 km; 19..22 = relieve fino de fino.js
   en Mercator, zoom 9 a 12. En 4..9 el negro es «sin dato»: se ve la capa de abajo ---------- */
const COLS = [1, 4, 8, 16, 16, 32, 1, 2, 4, 8], FILAS = [1, 2, 4, 8, 8, 16, 2, 2, 2, 4], METROS = [14826, 7413, 3706, 1853, 926.6, 463.3, 14826, 7413, 3706, 1853], FINO = 5, ZF = 19;
let finos = new Set(), hielos = new Set(), sinG = false, sinA = false;
const metros = l => METROS[l] || 100, falta0 = -2048, esHielo = l => l > 5 && l < 10, sur = (l, y) => y >= FILAS[l] / 2;
const TT = new Map(); let bajando = 0, bajandoF = 0, cuadro = 0;
const cols = l => COLS[l] || 2 ** (l - 11), filas = l => FILAS[l] || 2 ** (l - 11), orden = l => l < 6 ? l : l >= ZF ? l - ZF + 6 : l + 4;
/* fila (con decimales) de una latitud en cada capa, y la latitud del borde de una fila */
const merc = lat => (1 - Math.asinh(Math.tan(tope(lat, -85, 85) * R)) / Math.PI) / 2, filaDe = (l, lat) => (l >= ZF ? merc(lat) : (90 - lat) / 180) * filas(l);
const latFila = (l, y) => l >= ZF ? Math.atan(Math.sinh(Math.PI * (1 - 2 * y / filas(l)))) / R : 90 - y * 180 / filas(l);
const hayFino = (l, y) => { const a = latFila(l, y + .5); return a < 80 && a > -60 };
/* obreros del relieve fino: se crean al primer acercamiento */
let obF = null, sigF = 0; const espF = new Map();
const pideFino = async (zz, x, y) => {
  obF ??= fetch('costa/indice.txt' + VER).then(r => { if (!r.ok) throw Error(r.status); return r.text() }).then(indice => [0, 1].map(() => { const o = new Worker('fino.js' + VER); o.postMessage({ finos: [...finos], indice }); o.onmessage = ({ data }) => { const [ok, mal] = espF.get(data.id); espF.delete(data.id); data.error ? mal(Error(data.error)) : ok(data) }; return o }));
  const o = await obF.catch(e => { obF = null; throw e }); return new Promise((ok, mal) => { const id = ++sigF; espF.set(id, [ok, mal]); o[(x + y) % 2].postMessage({ id, zz, x, y, gl: !cpu }) });
};
async function traeFino(l, x, y) {
  const id = `${l}-${x}-${y}`, t = { l, x, y, id, tex: null, uso: cuadro }; TT.set(id, t); bajandoF++;
  try { const d = await pideFino(l - 10, x, y); finoBien++; finoMal = 0; if (cpu) Object.assign(t, { w: d.w, h: d.h, z: d.z, f: d.f, s: d.s, tex: true }); else { t.w = d.w; t.h = d.h; t.tex = texturaDe(d.t, d.w, d.h) } }
  catch (e) { console.warn('relieve fino', id, e); if (++finoMal > 5 && !finoBien) { finoOk = false; acota(); notaFino() } else setTimeout(() => { TT.delete(id); pide() }, 4000) }
  bajandoF--; pide();
}
const notaFino = () => { for (const e of document.querySelectorAll('.fino')) e.hidden = !finoOk };
async function trae(l, x, y) {
  const id = `${l}-${x}-${y}`, t = { l, x, y, tex: null, uso: cuadro, n: 0 }; TT.set(id, t); bajando++;
  try {
    const r = await fetch(`m/${id}.webp`); if (!r.ok) throw Error(r.status);
    let b;
    if (l === 0 && r.body) {
      const rd = r.body.getReader(), tr = []; let n = 0;
      for (;;) { const { done, value } = await rd.read(); if (done) break; tr.push(value); n += value.length; $('barra').value = Math.min(1, n / 2442364) }
      b = new Blob(tr, { type: 'image/webp' });
    } else b = await r.blob();
    t.id = id;
    if (cpu) { const d = await cpu.decodifica(await b.arrayBuffer(), { la0: 90 - y * 180 / filas(l), alto: 180 / filas(l), m: l ? 1 : 0, texel: metros(l) }); Object.assign(t, { w: d.w, h: d.h, z: d.z, f: d.f, s: d.s, tex: true }) }
    else { const bm = await mapaBits(b); t.w = bm.width; t.h = bm.height; t.tex = textura(bm, gl.NEAREST); bm.close?.() }
    if (l === 0) $('carga').hidden = true;
  } catch (e) {
    if (l === 0) $('carga').textContent = 'No se pudo cargar el relieve. Recarga la página para reintentar.';
    else setTimeout(() => { TT.delete(id); pide() }, 4000);
  }
  bajando--; pide();
}
function visibles(l) {
  const c = cols(l), f = filas(l), x0 = cx - W / esc / 2, x1 = cx + W / esc / 2, y0 = Math.max(0, cy - H / esc / 2), y1 = Math.min(ALTO, cy + H / esc / 2), s = [];
  const f0 = tope(Math.floor(filaDe(l, latDe(y0))), 0, f - 1), f1 = tope(Math.floor(filaDe(l, latDe(y1))), 0, f - 1);
  for (let y = f0; y <= f1; y++) for (let x = Math.floor(x0 * c); x <= Math.floor(x1 * c); x++) s.push([(x % c + c) % c, y, x]);
  return s;
}
const nivelMosaico = () => { const w = esc * D; return w < 3600 ? 0 : w < 7600 ? 1 : w < 15500 ? 2 : w < 36000 || !finos.size ? 3 : w < 1e5 || !finoOk ? FINO : ZF + tope(Math.round(Math.log2(w / 256)) - 9, 0, 3) };

function pintaMapa() {
  cuadro++; const obj = nivelMosaico(), falta = [], lista = [], meta1 = meta ?? L;
  const mira = (l, x, y, xr, quiero) => {
    const t = TT.get(`${l}-${x}-${y}`); if (!t) { if (quiero) falta.push([l, x, y, Math.abs((xr + .5) / cols(l) - cx) + Math.abs(py((latFila(l, y) + latFila(l, y + 1)) / 2) - cy)]); return false }
    t.uso = cuadro; if (t.tex) lista.push({ t, xr, c: cols(l), f: filas(l) }); return !!t.tex;
  };
  /* Sin hielo: la roca va encima de todo. El blanco se quita recién cuando esa capa está lista; se pide antes si el nivel va hacia allá. */
  sinG = sinA = false;
  if (hielos.size) for (const [umbral, s] of [[SIN_G, false], [SIN_A, true]]) {
    if (Math.max(L, meta1) < umbral) continue; const n = lista.length, l0 = 6 + Math.min(3, obj); let listo = false;
    for (let l = l0; l > 5 && !listo; l--) { listo = true; for (const [x, y, xr] of visibles(l)) if (sur(l, y) === s && hielos.has(`${l}-${x}-${y}`) && !mira(l, x, y, xr, l === l0 || l === 6)) listo = false }
    if (!listo || L < umbral) lista.length = n; else if (s) sinA = true; else sinG = true;
  }
  for (let l = obj; l >= 0; l--) {
    if (l >= 6 && l < ZF) l = FINO;
    let completo = true;
    for (const [x, y, xr] of visibles(l)) {
      if (l >= ZF ? !hayFino(l, y) : l > 3) { completo = false; if (l >= ZF || !finos.has(`${l}-${x}-${y}`)) continue }
      if (!mira(l, x, y, xr, l === obj || l === 0 || (l > 2 && l <= FINO && obj >= FINO))) completo = false;
    }
    if (completo && TT.has('0-0-0')) break;
  }
  lista.sort((a, b) => orden(b.t.l) - orden(a.t.l));
  if (cpu) { if (lista.length) cpu.pinta(lista.reverse(), { cx, cy, esc: esc * D, L, marca: resalta, w: cv.width, h: cv.height, sinG, sinA, det, caja: det && encaja(det).map(v => v * D), sinLago: aguaOSM(), glaciar: glaciar() }) } else pintaGL(lista);
  falta.sort((a, b) => orden(a[0]) - orden(b[0]) || a[3] - b[3]);
  for (const [l, x, y] of falta) if (!TT.has(`${l}-${x}-${y}`)) { if (l >= ZF) { if (bajandoF < 6) traeFino(l, x, y) } else if (bajando < 6) trae(l, x, y) }
  /* Memoria: se sueltan los mosaicos menos usados al pasar de ~90 millones de celdas. */
  let peso = 0; for (const t of TT.values()) peso += (t.w || 0) * (t.h || 0);
  if (peso > 9e7) for (const [id, t] of [...TT].sort((a, b) => a[1].uso - b[1].uso)) { if (peso <= 7e7) break; if (t.l && t.tex && t.uso < cuadro - 2) { peso -= t.w * t.h; if (gl) gl.deleteTexture(t.tex); TT.delete(id) } }
}
function pintaMon() {
  const m = glaciar() && h21.m; gl.uniform4f(u.mg, m ? umbralM() : 255, tope(Math.log2(10800 / (esc * D)), 0, 1), m ? m.t : 1, m ? m.k : 1); [u.mAtl, u.mIdx, u.mLo].forEach((v, i) => gl.uniform1i(v, 4 + i));
  if (m) m.tex.forEach((t, i) => { gl.activeTexture(gl.TEXTURE4 + i); gl.bindTexture(gl.TEXTURE_2D, t) });
}
function pintaGL(lista) {
  gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(.07, .25, .4, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.useProgram(prog); gl.uniform1i(u.t, 0); gl.uniform1i(u.hielo, 1); gl.uniform1i(u.mascara, 2); gl.uniform1i(u.hielo21, 3); gl.uniform2f(u.gla, glaciar() && h21.tex ? 1 : 0, 60 + 1.5 * (120 + Math.max(-120, L))); if (h21?.tex) { gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, h21.tex) } pintaMon(); gl.uniform1f(u.verLago, aguaOSM() ? 0 : 1); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texHielo);
  if (det) { gl.activeTexture(gl.TEXTURE2); if (det.tex) gl.bindTexture(gl.TEXTURE_2D, det.tex); else { if (texMas) gl.deleteTexture(texMas); texMas = det.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, texMas); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, det.mk); for (const [p, q] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, p, q) } const [x, y, w, h] = encaja(det); gl.uniform4f(u.enc, -x / w, (H - y) / h, 1 / (w * D), -1 / (h * D)) } else gl.uniform4f(u.enc, 0, 0, 0, 0); gl.activeTexture(gl.TEXTURE0);
  gl.uniform1f(u.L, cod(L)); gl.uniform1f(u.Lm, L); gl.uniform1f(u.marca, resalta ? 1 : 0); gl.uniform2f(u.sinh2, sinG ? 1 : 0, sinA ? 1 : 0);
  const X = v => ((v - cx) * esc) / W * 2, Y = v => -((v - cy) * esc) / H * 2;
  for (const { t, xr, c, f } of lista) {
    const la0 = latFila(t.l, t.y), la1 = latFila(t.l, t.y + 1), me = t.l >= ZF, cur = me ? (filaDe(t.l, latDe((py(la0) + py(la1)) / 2)) - t.y - .5) * 4 : 9;
    gl.bindTexture(gl.TEXTURE_2D, t.tex);
    gl.uniform4f(u.q, X(xr / c), Y(py(la0)), X((xr + 1) / c), Y(py(la1))); gl.uniform1f(u.z, -orden(t.l) * .06); gl.uniform1f(u.cur, cur);
    gl.uniform4f(u.geo, t.x / c * 2 * Math.PI - Math.PI, 2 * Math.PI / c, la0 * R, 180 / f * R);
    gl.uniform2f(u.my, YM - py(la0) * 2 * Math.PI, YM - py(la1) * 2 * Math.PI); gl.uniform3f(u.tam, t.w, t.h, t.l ? 1 : 0); gl.uniform1f(u.texel, metros(t.l));
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}

/* ---------- ríos, ciudades y calles (detalle.js): llega una imagen por vista y mientras tanto se estira la anterior ---------- */
let det = null, texMas = null, obD = null, detK = '', detT = 0, detR = 0, detN = 0;
const encaja = d => { let a = d.cx - cx; a -= Math.round(a); const f = esc / d.esc; return [a * esc + W / 2 - d.w * f / 2, (d.cy - cy) * esc + H / 2 - d.h * f / 2, d.w * f, d.h * f] };
/* de cerca, cuando el agua de OpenStreetMap ya cubre la vista, reemplaza a los lagos deducidos del relieve */
const aguaOSM = () => { if (!det?.ext || det.faltan || nivelMosaico() < ZF) return false; const [x, y, w, h] = encaja(det); return x <= 0 && y <= 0 && x + w >= W && y + h >= H };
async function creaDetalle() {
  /* dentro de claude.ai el trabajador solo puede crearse desde un blob y no hay acceso a otros sitios */
  const u = window.claude ? URL.createObjectURL(new Blob([await fetch('detalle.js' + VER).then(r => r.text())], { type: 'text/javascript' })) : 'detalle.js' + VER, o = new Worker(u);
  o.onerror = e => console.warn('detalle', e.message); o.onmessage = ({ data }) => { if (det) { det.mk.close(); det.vi?.close() } det = data; det.n = ++detN; pintaFuente(); pide() };
  o.postMessage({ base: new URL('.', location.href).href, ver: VER, externo: !window.claude }); return o;
}
function pideDetalle() {
  const k = [cx, cy, esc, W, H, D].join(); if (k === detK) return; clearTimeout(detR);
  const t = performance.now(), va = () => { detK = [cx, cy, esc, W, H, D].join(); detT = performance.now(); (obD ??= creaDetalle()).then(o => o.postMessage({ cx, cy, esc, w: W, h: H, D })).catch(() => { }) };
  if (t - detT > 160) va(); else detR = setTimeout(va, 170 - (t - detT));
}
/* dice de dónde sale lo que se está viendo */
let fuente = '';
function pintaFuente() {
  const cerca = nivelMosaico() >= ZF, fino = cerca && [...TT.values()].some(t => t.l >= ZF && t.tex && t.uso >= cuadro - 1), s = [];
  if (det?.ext) s.push('Calles y ríos: © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>, por <a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a>'); else s.push('Ríos: Natural Earth');
  s.push(fino ? 'Relieve de 30 m: <a href="https://registry.opendata.aws/terrain-tiles/" target="_blank" rel="noopener">Terrain Tiles</a>' : 'Relieve: NOAA');
  if (det?.falla) s.push('<b>Sin conexión con OpenStreetMap</b>'); else if (det?.faltan || bajandoF) s.push('cargando más detalle…');
  const h = s.join(' · '); if (h !== fuente) $('fuente').innerHTML = fuente = h;
}

/* Lee la celda exacta bajo un punto desde la textura más fina que esté cargada. */
function lee(lon, lat) {
  for (const l of [9, 8, 7, 6, 22, 21, 20, 19, 5, 4, 3, 2, 1, 0]) {
    const c = cols(l), f = filas(l), gx = (lon + 180) / 360 * c, gy = filaDe(l, lat), roca = esHielo(l); if (roca && !(lat < 0 ? sinA : sinG)) continue; const x = Math.min(c - 1, Math.floor(gx)), y = tope(Math.floor(gy), 0, f - 1), t = TT.get(`${l}-${x}-${y}`);
    if (!t?.tex) continue;
    const m = l ? 1 : 0, i = tope(Math.floor((gx - x) * (t.w - 2 * m)) + m, 0, t.w - 1), j = tope(Math.floor((gy - y) * (t.h - 2 * m)) + m, 0, t.h - 1);
    if (cpu) { const n = j * t.w + i; if (t.z[n] === falta0) continue; return { z: t.z[n], f: t.f[n], lago: t.s[n] & 1, roca } }
    const fb = gl.createFramebuffer(), b = new Uint8Array(4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0);
    gl.readPixels(i, j, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb);
    const z = b[0] + (b[1] & 15) * 256 - 2048; if (z === falta0) continue; return { z, f: z + (b[1] >> 4 & 7) * 256 + b[2], lago: b[1] > 127, roca };
  }
}

/* ---------- hielos de la última glaciación (PaleoMIST 1.0). R: nivel al que desaparecen; G: sombra; B: cobertura en el máximo ----------
   Glaciares de montaña (GLACIMONTIS): atlas de baldosas no vacías; el valor sube de 128 en el borde a 255 en lo más alto, que es lo último en derretirse. */
const trae21 = () => pide21 ??= Promise.all(['hielo21.webp', 'espesor21.webp', 'montana21.webp', 'montana21.json'].map(f => fetch(`m/${f}${VER}`).then(r => { if (!r.ok) throw Error(r.status); return f.endsWith('json') ? r.json() : r.blob() }))).then(async ([a, b, c, mi]) => {
  const pix = async (b, f) => { const m = await mapaBits(b), w = m.width, h = m.height, c = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', { willReadFrequently: true }); c.drawImage(m, 0, 0); const d = c.getImageData(0, 0, w, h).data, r = f.map(() => new Uint8Array(w * h)); for (let i = 0; i < w * h; i++) f.forEach((k, j) => r[j][i] = d[4 * i + k]); return { m, w, h, r } };
  const e = await pix(b, [0]); let x, y;
  if (cpu) { [x, y] = await Promise.all([a, c].map(async k => cpu.decodifica(await k.arrayBuffer()))); const m = montana(mi, y.s, y.w); cpu.pon21(x, m); h21 = { w: x.w, h: x.h, r: x.s, b: x.b, m } } else { y = await pix(c, [0]); const m = montana(mi, y.r[0], y.w); x = await pix(a, [0, 2]); h21 = { w: x.w, h: x.h, r: x.r[0], b: x.r[1], m, tex: textura(x.m, gl.LINEAR) };
    const gris = (d, w, h) => { const q = textura(null, gl.LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, d); return q }, ix = new Uint8Array(m.w * m.h * 4); m.slot.forEach((v, i) => { if (v >= 0) ix.set([v & 255, v >> 8, 255, 255], i * 4) }); m.tex = [textura(y.m, gl.LINEAR), texturaDe(ix, m.w, m.h), gris(m.lo, m.lw, m.lh)] }
  h21.e = e; pintaPanel(); pide();
}).catch(() => { setTimeout(() => { pide21 = null }, 5000) });
function montana({ w, h, t, k, i: lista }, a, aw) {
  const slot = new Int16Array(w * h).fill(-1), filas = new Uint8Array(h), W = w * t, H = h * t, q = W / 2700, lw = 2700, lh = 1350, lo = new Uint8Array(lw * lh);
  lista.forEach((n, i) => { slot[n] = i; const ty = Math.floor(n / w), tx = n % w; filas[ty] = 1; const oy = Math.floor(i / k) * (t + 2) + 1, ox = i % k * (t + 2) + 1, b = t / q;
    for (let y = 0; y < b; y++) for (let x = 0; x < b; x++) { let s = 0; for (let v = 0; v < q; v++) for (let u = 0, p = (oy + y * q + v) * aw + ox + x * q; u < q; u++) s += a[p + u]; lo[(ty * b + y) * lw + tx * b + x] = s / q / q } });
  return { w, h, t, k, W, H, slot, filas, a, aw, lo, lw, lh };
}
const umbralM = () => 128 + 127 * (120 + Math.max(-120, L)) / 72;
const enMontana = (lon, lat) => { const m = glaciar() && h21.m; if (!m) return false; const x = Math.floor((((lon + 180) / 360) % 1 + 1) % 1 * m.W), y = tope(Math.floor((90 - lat) / 180 * m.H), 0, m.H - 1), s = m.slot[Math.floor(y / m.t) * m.w + Math.floor(x / m.t)]; return s >= 0 && m.a[(Math.floor(s / m.k) * (m.t + 2) + 1 + y % m.t) * m.aw + s % m.k * (m.t + 2) + 1 + x % m.t] > umbralM() };
const en = (m, d, lon, lat) => d[Math.min(m.h - 1, Math.max(0, Math.floor((90 - lat) / 180 * m.h))) * m.w + Math.floor(((lon + 180) / 360 % 1 + 1) % 1 * m.w)];
/* ¿había hielo aquí con este nivel? */
const helado = (lon, lat) => glaciar() && (L < -119.5 ? en(h21, h21.b, lon, lat) > 127 : en(h21, h21.r, lon, lat) >= 60 + 1.5 * (120 + L));
const MANTOS = [['Manto Laurentino', -84, 57, 0], ['Manto Fenoescandinavo', 21, 65, 0], ['Manto Patagónico', -73, -47.5, 0], ['Manto Cordillerano', -127, 57, 1.6], ['Manto de Barents y Kara', 48, 76, 1.2], ['Manto Innuitiano', -92, 79, 2], ['Manto Británico-Irlandés', -5, 56.5, 3]];
/* nombre, lon, lat, acercamiento mínimo */
const SIERRAS = [['Glaciares del Himalaya', 85, 28.6, 2], ['Glaciares de los Alpes', 10, 46.7, 3], ['Glaciares de Verjoyansk', 130, 66.5, 1.8], ['Glaciares de Kamchatka', 159, 55.5, 2], ['Glaciares de Koriakia', 172, 61.8, 2.4], ['Glaciares de Chukotka', -177, 67, 3], ['Glaciares de Putorana', 94, 69, 2.4], ['Glaciares del Altái', 88, 49.6, 3], ['Glaciares del Baikal', 112, 56.5, 3], ['Glaciares del Cáucaso', 43.5, 43, 5], ['Glaciares de los Pirineos', .6, 42.6, 6], ['Glaciares de Nueva Zelanda', 170, -43.8, 4], ['Glaciares del Karakórum', 76, 35.8, 5]];

/* ---------- capa de fronteras, nombres y punto ---------- */
const ct = $('capa').getContext('2d'); let trazo = null, trazo10 = null;
/* líneas guardadas como diferencias, en milésimas de grado */
const dif = l => { const s = [0, 0]; return l.map((d, i) => (s[i % 2] += d) / 1000) };
const traza = v => { const t = new Path2D(); for (const l of v) for (let i = 0; i < l.length; i += 2) t[i ? 'lineTo' : 'moveTo'](px(l[i]), py(l[i + 1])); return t };
/* Localidades de GeoNames en bloques de 22,5°: [nombre, lon, lat, habitantes, cota], de mayor a menor. */
const LU = new Map(); let bloques = new Set(), sueltos = new Set(), varios = null; // los bloques chicos van juntos en varios.json
const bloque = id => { if (!LU.has(id)) { LU.set(id, []); if (sueltos.has(id)) return (varios ??= fetch('lugares/varios.json').then(r => r.json())).then(v => { LU.set(id, v[id]); pide() }).catch(() => { varios = null; LU.delete(id) }); if (bloques.has(id)) return fetch(`lugares/${id}.json`).then(r => r.json()).then(v => { LU.set(id, v); pide() }).catch(() => { LU.delete(id) }) } return Promise.resolve() };
const minimo = k => k < 12 ? 1 / 0 : k < 20 ? 1e5 : k < 36 ? 2e4 : k < 65 ? 5000 : k < 110 ? 1000 : 0;
function pintaCapa() {
  ct.setTransform(D, 0, 0, D, 0, 0); ct.clearRect(0, 0, W, H); if (!capas) return;
  const X = x => (x - cx) * esc + W / 2, Y = y => (y - cy) * esc + H / 2, k0 = Math.floor(cx - W / esc / 2), k1 = Math.floor(cx + W / esc / 2), k = esc / 1000;
  for (let n = k0; n <= k1; n++) { ct.setTransform(D * esc, 0, 0, D * esc, D * X(n), D * Y(0)); ct.lineWidth = (k < 12 ? .9 : 1.6) / esc; ct.strokeStyle = k < 12 ? 'rgba(50,38,44,.5)' : 'rgba(60,20,50,.6)'; ct.stroke(k < 12 ? trazo : trazo10 || trazo) }
  if (det?.vi) { const [x, y, w, h] = encaja(det); ct.setTransform(D, 0, 0, D, 0, 0); ct.drawImage(det.vi, x, y, w, h) }
  if (k >= 10 && !trazo10 && trazo10 !== 0) { trazo10 = 0; fetch('fronteras10.json' + VER).then(r => r.json()).then(v => { trazo10 = traza(v.map(dif)); pide() }).catch(() => { }) }
  ct.setTransform(D, 0, 0, D, 0, 0); ct.textAlign = 'center'; ct.textBaseline = 'middle'; ct.lineJoin = 'round';
  const oc = [[0, 0, 320, 68]]; oc.push([W - 68, 0, W, 156]);
  const cabe = (a, b, c, d) => { if (a < 2 || b < 2 || c > W - 2 || d > H - 2) return false; for (const r of oc) if (a < r[2] && c > r[0] && b < r[3] && d > r[1]) return false; oc.push([a, b, c, d]); return true };
  const texto = (s, x, y, col, halo) => { ct.lineWidth = 3; ct.strokeStyle = halo; ct.strokeText(s, x, y); ct.fillStyle = col; ct.fillText(s, x, y) };
  const cada = (lon, fn) => { const x = px(lon); for (let n = k0; n <= k1; n++) fn(X(x + n)) };
  if (k < 40 && glaciar()) { ct.font = 'italic 600 15px "Barlow Semi Condensed",Barlow,sans-serif'; for (const [n, lo, la, m] of [...k < 14 ? MANTOS : [], ...L < -50 ? SIERRAS : []]) { if (k < m || MANTOS.some(q => q[0] === n) && !helado(lo, la)) continue; const w = ct.measureText(n).width / 2 + 5, y = Y(py(la)); cada(lo, x => { if (cabe(x - w, y - 10, x + w, y + 10)) texto(n, x, y, '#155078', 'rgba(255,255,255,.85)') }) } }
  if (k < 9) { ct.font = '600 15px "Barlow Semi Condensed",Barlow,sans-serif'; const mx = k < 1.1 ? 2 : k < 2 ? 3 : k < 4 ? 4 : 6;
    for (const [n, lo, la, r] of capas.paises) { if (r > mx) break; const w = ct.measureText(n).width / 2 + 5, y = Y(py(la)); cada(lo, x => { if (cabe(x - w, y - 10, x + w, y + 10)) texto(n, x, y, '#1d2b33', 'rgba(255,255,255,.75)') }) } }
  const mr = k < 1.1 ? -1 : k < 1.8 ? 0 : k < 3 ? 1 : k < 5 ? 2 : k < 8 ? 3 : k < 13 ? 4 : k < 22 ? 6 : k < 40 ? 7 : 10;
  ct.font = '500 14px Barlow,sans-serif'; ct.textAlign = 'left';
  for (const c of ciudades) { if (c[3] > mr) break; const y = Y(py(c[2])); if (y < 0 || y > H) continue; const bajo = c[6] < L;
    cada(c[1], x => { if (x < 0 || x > W) return; const w = ct.measureText(c[0]).width; if (!cabe(x - 6, y - 9, x + 10 + w, y + 9)) return;
      ct.beginPath(); ct.arc(x, y, 3.5, 0, 7); ct.fillStyle = bajo ? '#fff' : '#12212b'; ct.fill(); ct.lineWidth = 1.5; ct.strokeStyle = bajo ? '#7a0f18' : '#fff'; ct.stroke();
      texto(c[0], x + 8, y, bajo ? '#7a0f18' : '#12212b', 'rgba(255,255,255,.85)') }) }
  /* nombres de ríos, barrios y calles, siguiendo su dirección */
  const vistos = new Set(), puestos = new Map(), ROT = { rio: ['italic 600 14px Barlow', '#0d4a78'], lago: ['italic 500 13px Barlow', '#0d4a78'], arroyo: ['italic 500 12px Barlow', '#0d4a78'], barrio: ['600 13px "Barlow Semi Condensed",Barlow', '#54424e'], avenida: ['500 12px Barlow', '#43342b'], calle: ['500 11px Barlow', '#43342b'] };
  const rotulos = agua => { if (!det) return; ct.textAlign = 'center'; for (const o of det.nom) { if ((o.t === 'rio' || o.t === 'lago') !== agua || vistos.has(o.n)) continue; const pu = puestos.get(o.n); const [f, col] = ROT[o.t]; let d = o.x - cx; d -= Math.round(d); const x = d * esc + W / 2, y = Y(o.y); if (x < 0 || y < 0 || x > W || y > H || pu?.some(p => Math.hypot(p[0] - x, p[1] - y) < (agua ? 480 : 240))) continue; ct.font = f + ',sans-serif'; const w = o.m ??= ct.measureText(o.n).width, c = Math.abs(Math.cos(o.a)), s = Math.abs(Math.sin(o.a)), a = w / 2 * c + 7 * s + 2, b = w / 2 * s + 7 * c + 1; if (!cabe(x - a, y - b, x + a, y + b)) continue; pu ? pu.push([x, y]) : puestos.set(o.n, [[x, y]]);
    ct.save(); ct.translate(x, y); ct.rotate(o.a); texto(o.n, 0, 0, col, agua ? 'rgba(235,246,252,.85)' : 'rgba(255,253,248,.85)'); ct.restore() } ct.textAlign = 'left' };
  rotulos(true);
  const mp0 = minimo(k);
  if (mp0 < 1 / 0) {
    const x0 = cx - W / esc / 2, x1 = cx + W / esc / 2, n0 = latDe(cy - H / esc / 2), n1 = latDe(cy + H / esc / 2);
    for (let by = tope(Math.floor((90 - n0) / 22.5), 0, 7); by <= tope(Math.floor((90 - n1) / 22.5), 0, 7); by++) for (let bx = Math.floor(x0 * 16); bx <= Math.floor(x1 * 16); bx++) {
      const id = `${(bx % 16 + 16) % 16}-${by}`, v = LU.get(id), vu = Math.floor(bx / 16); if (!v) { bloque(id); continue }
      for (const c of v) { if (c[3] < mp0) break; if (c[2] > n0 || c[2] < n1) continue; const x = X(px(c[1]) + vu); if (x < 0 || x > W) continue;
        const y = Y(py(c[2])), bajo = c[4] < L; ct.font = `500 ${c[3] >= 2e4 ? 14 : 13}px Barlow,sans-serif`; const w = c[5] ??= ct.measureText(c[0]).width; if (!cabe(x - 5, y - 8, x + 9 + w, y + 8)) continue;
        vistos.add(c[0]);
        ct.beginPath(); ct.arc(x, y, 2.5, 0, 7); ct.fillStyle = bajo ? '#fff' : '#12212b'; ct.fill(); ct.lineWidth = 1.2; ct.strokeStyle = bajo ? '#7a0f18' : '#fff'; ct.stroke();
        texto(c[0], x + 7, y, bajo ? '#7a0f18' : '#12212b', 'rgba(255,255,255,.85)') }
    }
  }
  rotulos(false);
  /* escala gráfica en la latitud del centro */
  const kmpx = 40075 * Math.cos(latDe(cy) * R) / esc; if (k > 3) { const km = [2000, 1000, 500, 200, 100, 50, 20, 10, 5, 2, 1, .5, .2].find(v => v / kmpx < 130) || .2, a = km / kmpx; ct.font = '600 13px Barlow,sans-serif'; ct.lineWidth = 5; ct.strokeStyle = 'rgba(255,255,255,.85)'; const tr = () => { ct.beginPath(); ct.moveTo(14, H - 20); ct.lineTo(14, H - 14); ct.lineTo(14 + a, H - 14); ct.lineTo(14 + a, H - 20); ct.stroke() }; tr(); ct.lineWidth = 2; ct.strokeStyle = '#12212b'; tr(); texto(km < 1 ? `${nf(km * 1000)} m` : `${nf(km)} km`, 18, H - 27, '#12212b', 'rgba(255,255,255,.85)') }
  if (pt) cada(pt.lon, x => { const y = Y(py(pt.lat)); ct.beginPath(); ct.arc(x, y, 8, 0, 7); ct.lineWidth = 4; ct.strokeStyle = '#fff'; ct.stroke(); ct.lineWidth = 2; ct.strokeStyle = '#0b2233'; ct.stroke() });
}

/* ---------- punto consultado ---------- */
const gr = (v, a, b) => `${nf(Math.abs(v), esc > 2e5 ? 4 : 2)}° ${v < 0 ? b : a}`;
let masHielo = null;
const valHielo = (c, lon, lat) => masHielo ? masHielo[c][Math.min(masHielo.h - 1, Math.floor((90 - lat) / 180 * masHielo.h)) * masHielo.w + Math.floor(((lon + 180) / 360 % 1 + 1) % 1 * masHielo.w)] : 0, hieloG = (lon, lat) => valHielo('g', lon, lat) > 127, hayHielo = (lon, lat) => valHielo('o', lon, lat) > 127 || hieloG(lon, lat);
function pintaPunto() {
  const c = $('punto'); if (!pt) { c.hidden = true; return }
  const d = lee(pt.lon, pt.lat); if (!d) return;
  const z = Math.round(met(d.z)), f = met(d.f), moj = d.f < cod(L), mar = d.f < 0, pr = Math.round(L - z);
  let a, b;
  if (mar) { a = `Fondo marino a ${nf(-z)} m de profundidad`; b = moj ? `Con este nivel: ${nf(Math.max(1, pr))} m bajo el agua` : `Con este nivel: emerge ${nf(Math.max(0, -pr))} m` }
  else { a = d.lago ? 'Lago' : `${nf(z)} m sobre el mar de hoy`; if (!d.lago && z < 0) a = `${nf(-z)} m bajo el mar de hoy, en seco`; b = moj ? (d.lago ? 'Con este nivel: unido al océano' : `Con este nivel: ${nf(Math.max(1, pr))} m bajo el agua`) : `El mar llega al pasar de +${nf(Math.round(f))}\u00a0m` }
  if (!d.roca && !mar && !d.lago && hayHielo(pt.lon, pt.lat)) { const n = hieloG(pt.lon, pt.lat) ? SIN_G : SIN_A; if (L < n) { a = `Hielo a ${nf(z)} m sobre el mar de hoy`; b = `En el mapa desaparece desde +${n}\u00a0m` } }
  if (enMontana(pt.lon, pt.lat)) b = L < -119.5 ? 'Bajo un glaciar de montaña' : 'Con este nivel, aún bajo un glaciar de montaña';
  if (helado(pt.lon, pt.lat)) { const e = Math.round(en(h21.e, h21.e.r[0], pt.lon, pt.lat) / 5) * 100; b = (L < -119.5 ? 'Bajo el hielo' : 'Con este nivel, aún bajo el hielo') + (e >= 100 ? `: ${L < -119.5 ? '' : 'en el máximo, '}unos ${nf(e)} m de espesor` : '') }
  if (d.roca) { a = z < 0 ? `Roca a ${nf(-z)} m bajo el mar de hoy` : `Roca a ${nf(z)} m sobre el mar de hoy`; b = `Sin el hielo. ${b}` }
  c.replaceChildren(...[['b', a], ['span', b], ['span', `${gr(pt.lat, 'N', 'S')}, ${gr(pt.lon, 'E', 'O')}`], ['button', '×']].map(([t, s]) => Object.assign(document.createElement(t), { textContent: s })));
  const x = c.lastChild; x.setAttribute('aria-label', 'Cerrar'); x.onclick = () => { pt = null; pide() }; c.hidden = false;
  let dx = px(pt.lon) - cx; dx -= Math.round(dx); const X = dx * esc + W / 2, Y = (py(pt.lat) - cy) * esc + H / 2; if (X < 0 || X > W || Y < 0 || Y > H) { c.hidden = true; return }
  c.style.left = tope(X - 118, 8, Math.max(8, W - 244)) + 'px'; c.style.top = (Y > c.offsetHeight + 80 ? Y - c.offsetHeight - 16 : Math.min(Y + 18, H - c.offsetHeight - 8)) + 'px';
}

function dibuja() { pend = false; if (!cpu && (!gl || gl.isContextLost())) return; if (con21 && (L < 0 || meta < 0)) trae21(); pideDetalle(); pintaMapa(); pintaCapa(); pintaPunto(); pintaFuente() }

/* ---------- regla de marea: escala que se comprime lejos de cero ---------- */
const rg = $('regla'), sv = rg.firstChild, S = 8; let rh = 100, rw = 92;
const aY = v => { const a = 26, m = rh * .5, h = m - a; return v >= 0 ? m - h * Math.asinh(v / S) / Math.asinh(MAX / S) : m + h * Math.asinh(-v / S) / Math.asinh(-MIN / S) };
const deY = y => { const a = 26, m = rh * .5, h = m - a, t = (m - y) / h; return t >= 0 ? S * Math.sinh(t * Math.asinh(MAX / S)) : -S * Math.sinh(-t * Math.asinh(-MIN / S)) };
const paso = v => Math.abs(v) < 100 ? 1 : Math.abs(v) < 1000 ? 10 : 100;
const redon = v => { const p = paso(v); return tope(Math.round(v / p) * p, MIN, MAX) || 0 };
function pintaRegla() {
  const y = aY(L), an = 14, marcas = [8000, 3000, 1000, 300, 100, 30, 10, 3, 0, -3, -10, -30, -100, -300, -1000, -3000, -10000].filter((m, i, v) => !m || Math.abs(aY(m) - aY(0)) > 17); let s = '';
  s += `<rect x="0" y="${y}" width="${rw}" height="${Math.max(0, rh - y)}" fill="var(--mar)" opacity=".28"/>`;
  for (let i = 0; i < marcas.length - 1; i++) { const a = aY(marcas[i]), b = aY(marcas[i + 1]); s += `<rect x="0" y="${a}" width="${i % 2 ? an : an / 2}" height="${b - a}" fill="${marcas[i] > 0 ? 'var(--roja)' : 'var(--staff)'}"/>` }
  for (const m of marcas) { const b = aY(m); s += `<path d="M0 ${b}H${an + 5}" stroke="var(--staff)" stroke-width="${m ? 1 : 3}"/>`; if (Math.abs(b - y) > 24) s += `<text x="${rw - 8}" y="${b + 5}" text-anchor="end" fill="currentColor">${m > 0 ? '+' : ''}${m ? nf(m).replace('-', '−') : 'Hoy'}</text>` }
  s += `<path d="M${an + 1} ${y}l12-16H${rw}v32H${an + 13}z" fill="var(--mar)"/><text x="${rw - 8}" y="${y + 5}" text-anchor="end" style="fill:light-dark(#fff,#06202f);font-weight:700">${L > 0 ? '+' : ''}${nf(Math.round(L)).replace('-', '−')}</text>`;
  sv.innerHTML = s; rg.setAttribute('aria-valuenow', Math.round(L)); rg.setAttribute('aria-valuetext', `${Math.round(L)} metros respecto de hoy`);
}

/* ---------- panel ---------- */
/* [cifra, unidad] para superficie y personas */
const area = k => k >= 1e6 ? [nf(k / 1e6, 1), 'millones de km²'] : [nf(Math.round(k / 1000) * 1000), 'km²'];
const gente = k => k >= 1e6 ? [nf(k / 1e6), 'millones de personas'] : [nf(Math.round(k / 1000) * 1000), 'personas'];
const corto = k => k >= 1e6 ? nf(k / 1e6, k < 1e7 ? 1 : 0) + ' mill.' : nf(Math.round(k / 1000) * 1000);
const inter = (n, v, x) => { if (x >= n.at(-1)) return v.at(-1); let i = 0; while (n[i + 1] <= x) i++; return v[i] + (v[i + 1] - v[i]) * (x - n[i]) / (n[i + 1] - n[i]) };
const ve = (lon, lat, k) => vuela(px(lon), py(lat), k);
function pintaPanel() {
  const v = Math.round(L), n = $('nivel'); if (document.activeElement !== n) n.value = (v > 0 ? '+' : v < 0 ? '−' : '') + nf(Math.abs(v)); n.style.width = Math.max(2, n.value.length) + .3 + 'ch';
  document.querySelectorAll('#esc button').forEach((b, i) => b.setAttribute('aria-pressed', ESC[i][0] === (meta ?? v)));
  if (!cifras) return;
  const c = cod(v), sube = v > 0, baja = v < 0; $('panel').classList.toggle('baja', baja); $('cifras').hidden = $('sl').hidden = !v; $('sp').hidden = !sube; $('op21').hidden = !baja;
  if (!v) { $('frase').textContent = 'Así está hoy. Mueve la regla para subir o bajar el agua, o toca el mapa para ver la altura de un lugar.'; return }
  if (sube) {
    const hh = cifras.hielo, i = Math.min(c, cifras.perdida.length - 1), p = (cifras.perdida[i] + (hh && v >= SIN_G ? hh.g.d[i] : 0) + (hh && v >= SIN_A ? hh.a.d[i] : 0)) * 100, g = cifras.afectada[Math.min(c, cifras.afectada.length - 1)] * 1e4;
    $('frase').textContent = `El mar sube ${nf(v)} m. En rojo, la tierra que queda bajo el agua.${hh && v >= SIN_G ? ` ${v >= SIN_A ? 'Groenlandia y la Antártida se ven' : 'Groenlandia se ve'} sin hielo: otros ${area(hh.g.mar + (v >= SIN_A ? hh.a.mar : 0)).join(' ')} pasan a ser mar, porque su roca ya está bajo el nivel de hoy.` : ''}`;
    $('c1').textContent = area(p)[0]; $('t1').textContent = `${area(p)[1]} de tierra inundada, el ${nf(p / cifras.tierra * 100, p / cifras.tierra < .1 ? 1 : 0)} % de la actual`;
    $('c2').textContent = gente(g)[0]; $('t2').textContent = `${gente(g)[1]} viven hoy ahí, el ${nf(g / cifras.gente / 10, g / cifras.gente < 100 ? 1 : 0)} % del mundo`;
    const top = cifras.paises.map(q => [q[0], q[1], inter(cifras.niveles, q[2], c)]).sort((a, b) => b[2] - a[2]).slice(0, 5), mx = top[0][2] || 1;
    $('paises').replaceChildren(...top.map(([n, t, a]) => { const d = document.createElement('div'), x = document.createElement('span'), y = document.createElement('b'), i = document.createElement('i'); x.textContent = n; y.textContent = `${corto(a * 1e3)} (${nf(a / t * 100)} %)`; i.style.setProperty('--w', a / mx * 100 + '%'); d.append(x, y, i); return d }));
  } else {
    const p = cifras.ganada[Math.min(-c, cifras.ganada.length - 1)] * 100;
    const hi = con21 && h21 && cifras.hielo21, ai = hi && hi.area[Math.min(120, -v)], bajo = hi ? hi.fondo[Math.min(120, -v)] : 0;
    $('frase').textContent = `El mar baja ${nf(-v)} m. En color arena, el fondo marino que queda al aire.${!hi ? '' : v <= -120 ? ` En blanco, los hielos en el máximo de la última glaciación: unos ${nf(ai)} millones de km², contra 15 de hoy.` : ` En blanco, el hielo que quedaba cuando el mar estaba a este nivel, durante el deshielo: unos ${nf(ai)} millones de km².`}`;
    $('c1').textContent = area(p)[0]; $('t1').textContent = `${area(p)[1]} de fondo marino emergen, el ${nf(p / cifras.oceano * 100, p / cifras.oceano < .1 ? 1 : 0)} % del océano${bajo > .01 ? `; ${area(p * bajo).join(' ')} estaban bajo el hielo` : ''}`;
    $('c2').textContent = '+' + nf(p / cifras.tierra * 100, p / cifras.tierra < .1 ? 1 : 0) + ' %'; $('t2').textContent = 'de superficie terrestre respecto de hoy';
  }
  pintaLugares(v, sube);
}
function pintaLugares(v, sube) {
  if (!capas) return;
  let l, extra = '';
  if (sube) { const b = porGente.filter(c => c[6] < v); $('hl').textContent = b.length ? 'Grandes ciudades alcanzadas' : 'Ninguna ciudad grande alcanzada'; l = b.slice(0, 7).map(c => [c[0], c[1], c[2], finoOk ? 500 : 60]); if (b.length > 7) extra = `y otras ${nf(b.length - 7)} ciudades del mapa` }
  else { $('hl').textContent = 'Dónde se nota más'; l = con21 ? [...HELADOS, ...PUENTES] : PUENTES }
  $('lugares').replaceChildren(...l.map(([n, lo, la, k]) => { const b = document.createElement('button'); b.textContent = n; b.onclick = () => ve(lo, la, k); return b }));
  if (extra) $('lugares').append(Object.assign(document.createElement('p'), { id: 'mas', textContent: extra }));
}
let porGente = [], animN = 0, animV = 0;
const refresca = () => { pintaRegla(); pintaPanel(); pide() };
function fija(v) { cancelAnimationFrame(animN); meta = null; L = redon(v); refresca(); guarda() }
function anima(v) {
  cancelAnimationFrame(animN); if (quieto) return fija(v);
  meta = v; const a = Math.asinh(L / S), b = Math.asinh(v / S), t0 = performance.now(), dur = 1400;
  const f = t => { const s = tope((t - t0) / dur, 0, 1), e = s * s * (3 - 2 * s); if (s >= 1) return fija(v); L = S * Math.sinh(a + (b - a) * e); refresca(); animN = requestAnimationFrame(f) };
  animN = requestAnimationFrame(f);
}
/* k = ancho visible del mundo respecto de 1000 px */
function vuela(x, y, k) {
  cancelAnimationFrame(animV); let d = x - cx; d -= Math.round(d); const x0 = cx, y0 = cy, e0 = esc, e1 = Math.max(escMin(), k * 1000), t0 = performance.now(), dur = quieto ? 1 : 1100;
  const f = t => { const s = tope((t - t0) / dur, 0, 1), e = s * s * (3 - 2 * s); esc = e0 * (e1 / e0) ** e; const w = Math.abs(e1 - e0) < 1 ? e : (1 / e0 - 1 / esc) / (1 / e0 - 1 / e1); cx = x0 + d * w; cy = y0 + (y - y0) * w; acota(); pide(); if (s < 1) animV = requestAnimationFrame(f); else guarda() };
  animV = requestAnimationFrame(f);
}

/* ---------- controles ---------- */
$('esc').innerHTML = ESC.map(([v, t]) => `<li><button type="button"><b>${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)} m</b><span>${t}</span></button></li>`).join('');
document.querySelectorAll('#esc button').forEach((b, i) => b.onclick = () => anima(ESC[i][0]));
const repite = (b, s) => { let t; const fin = () => clearTimeout(t); b.onclick = e => { if (!e.detail) fija(L + s * paso(L)) };
  b.onpointerdown = e => { if (e.button) return; let n = 0; const f = () => { const p = Math.abs(L) === 100 && s * L < 0 ? 1 : paso(L); fija(L + s * p); t = setTimeout(f, n++ ? 70 : 420) }; f() }; b.onpointerup = b.onpointerleave = b.onpointercancel = fin };
repite($('sube'), 1); repite($('baja'), -1);
const num = $('nivel'), lee1 = () => { const v = parseFloat(num.value.replace(/[−–]/g, '-').replace(/[^\d,.-]/g, '').replace(/\.(?=\d{3}\b)/g, '').replace(',', '.')); if (isFinite(v)) { cancelAnimationFrame(animN); meta = null; L = tope(Math.round(v), MIN, MAX); guarda() } refresca() };
num.onfocus = () => num.select(); num.onblur = lee1; num.onkeydown = e => { if (e.key === 'Enter') num.blur(); else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); fija(L + (e.key === 'ArrowUp' ? 1 : -1) * paso(L)); num.value = L } };
let dy = null;
rg.onpointerdown = e => { rg.setPointerCapture(e.pointerId); const y = e.clientY - rg.getBoundingClientRect().top, a = aY(L); dy = Math.abs(y - a) < 22 ? y - a : 0; fija(deY(y - dy)) };
rg.onpointermove = e => { if (dy !== null) fija(deY(tope(e.clientY - rg.getBoundingClientRect().top - dy, 26, rh - 26))) };
rg.onpointerup = rg.onpointercancel = () => dy = null;
rg.onkeydown = e => { const p = paso(L), k = { ArrowUp: L + p, ArrowRight: L + p, ArrowDown: L - p, ArrowLeft: L - p, PageUp: L + 10 * p, PageDown: L - 10 * p, Home: 0, End: 66 }[e.key]; if (k !== undefined) { e.preventDefault(); fija(k) } };
$('h21').onchange = e => { con21 = e.target.checked; refresca(); guarda() };
$('resalta').onchange = e => { resalta = e.target.checked; pide(); guarda() };

const mp = $('mapa'), dedos = new Map(); let mov = 0, dist = 0;
const lugar = e => { const r = mp.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] };
const acerca = (f, x = W / 2, y = H / 2) => { cancelAnimationFrame(animV); const wx = cx + (x - W / 2) / esc, wy = cy + (y - H / 2) / esc; esc = tope(esc * f, escMin(), zmax()); cx = wx - (x - W / 2) / esc; cy = wy - (y - H / 2) / esc; acota(); pide(); guarda() };
mp.addEventListener('pointerdown', e => { if (e.target.closest('.caja,#fuente')) return; cancelAnimationFrame(animV); mp.setPointerCapture(e.pointerId); dedos.set(e.pointerId, lugar(e)); if (dedos.size === 1) mov = 0; if (dedos.size === 2) { const [a, b] = [...dedos.values()]; dist = Math.hypot(a[0] - b[0], a[1] - b[1]) } $('res').hidden = true });
mp.addEventListener('pointermove', e => { const a = dedos.get(e.pointerId); if (!a) return; const b = lugar(e), n = dedos.size; mov += Math.hypot(b[0] - a[0], b[1] - a[1]); dedos.set(e.pointerId, b); if (mov > 5) mp.classList.add('mueve');
  cx -= (b[0] - a[0]) / esc / n; cy -= (b[1] - a[1]) / esc / n; if (n === 2) { const [p, q] = [...dedos.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (dist) acerca(d / dist, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); dist = d } acota(); pide() });
const suelta = e => { if (!dedos.delete(e.pointerId)) return; mp.classList.remove('mueve'); if (e.type === 'pointerup' && mov <= 5 && !dedos.size) { const [x, y] = lugar(e), wy = cy + (y - H / 2) / esc; pt = { lon: lonDe(cx + (x - W / 2) / esc), lat: latDe(wy) }; pide() } guarda() };
mp.addEventListener('pointerup', suelta); mp.addEventListener('pointercancel', suelta);
mp.addEventListener('wheel', e => { if (e.target.closest('.caja,#fuente')) return; e.preventDefault(); const [x, y] = lugar(e); acerca(Math.exp(-tope(e.deltaY * (e.deltaMode ? 20 : 1), -240, 240) * (e.ctrlKey ? .01 : .0022)), x, y) }, { passive: false });
mp.addEventListener('dblclick', e => { if (e.target.closest('.caja,#fuente')) return; pt = null; const [x, y] = lugar(e); acerca(2, x, y) });
$('mas1').onclick = () => acerca(1.7); $('men1').onclick = () => acerca(1 / 1.7); $('todo').onclick = () => vuela(px(-20), .37, 0);

/* buscador */
const llano = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); let hall = [], sel = 0;
let pidiendo = false, completos = false;
const todosLugares = async () => { if (pidiendo) return; pidiendo = true; const c = [...bloques, ...sueltos].filter(b => !LU.has(b)); await Promise.all([0, 1, 2, 3, 4, 5].map(async () => { while (c.length) await bloque(c.pop()) })); completos = true; if (document.activeElement === q && q.value) busca() };
const q = $('q'), res = $('res'), ir = i => { const h = hall[i]; if (!h) return; res.hidden = true; q.value = h[0]; q.blur(); pt = h[3] > 10 ? { lon: h[1], lat: h[2] } : null; ve(h[1], h[2], h[3]) };
function busca() {
  const s = llano(q.value.trim()); if (!capas || !s) { res.hidden = true; return }
  const p = capas.paises.map(c => [c[0], c[1], c[2], 5, 'país', 1e9]), t = ciudades.map(c => [c[0], c[1], c[2], finoOk ? c[4] > 3e6 ? 700 : c[4] > 5e5 ? 1100 : 1800 : c[4] > 1e6 ? 45 : 80, '', c[4], c[7]]);
  if (s.length > 2) { for (const v of LU.values()) for (const c of v) if (llano(c[0]).includes(s)) t.push([c[0], c[1], c[2], finoOk ? c[3] > 5e5 ? 1100 : c[3] > 5e4 ? 1800 : 3000 : 130, `${nf(c[3])} hab.`, c[3]]); todosLugares() }
  /* primero lo que empieza igual y, dentro de eso, lo más poblado; c[6] es el nombre original */
  const em = c => llano(c[0]).startsWith(s) || (c[6] && llano(c[6]).startsWith(s)) ? 1 : 0;
  hall = [...p, ...t].filter(c => llano(c[0]).includes(s) || (c[6] && llano(c[6]).includes(s))).sort((a, b) => em(b) - em(a) || b[5] - a[5]).slice(0, 6); sel = 0;
  res.replaceChildren(...(hall.length ? hall.map((h, i) => { const l = document.createElement('li'), b = document.createElement('button'); b.type = 'button'; b.textContent = h[0] + (h[4] ? ` (${h[4]})` : ''); b.setAttribute('aria-selected', i === sel); b.onclick = () => ir(i); l.append(b); return l }) : [Object.assign(document.createElement('li'), { textContent: s.length > 2 && !completos ? 'Buscando en todas las localidades…' : 'Sin resultados', style: 'padding:8px 14px' })])); res.hidden = false;
}
q.oninput = busca; q.onfocus = () => { q.select(); busca() };
q.onkeydown = e => { if (e.key === 'Escape') res.hidden = true; if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return; e.preventDefault(); sel = tope(sel + (e.key === 'ArrowDown' ? 1 : -1), 0, hall.length - 1); res.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-selected', i === sel)) };
$('busca').onsubmit = e => { e.preventDefault(); if (!res.hidden) ir(sel) };

/* ---------- arranque ---------- */
function mide() {
  const r = mp.getBoundingClientRect(), k = esc ? esc / escMin() : 1; W = Math.max(1, r.width); H = Math.max(1, r.height); D = Math.min(devicePixelRatio || 1, 2); esc = Math.max(escMin(), k * escMin());
  for (const c of [cv, $('capa')]) { c.width = Math.round(W * D); c.height = Math.round(H * D) }
  const g = rg.getBoundingClientRect(); rh = g.height; rw = g.width; acota(); pintaRegla(); pintaPanel(); if (!pend) { pend = true; dibuja() }
}
async function arranca(previo) {
  let s = previo; if (!s || s.L === undefined) try { s = JSON.parse(localStorage.getItem('nivel-mar')) } catch { }
  if (matchMedia('(max-width:600px)').matches) cx = px(-75);
  if (s && Number.isFinite(s.L)) { L = tope(s.L, MIN, MAX); con21 = s.con21 !== false; $('h21').checked = con21; resalta = s.resalta !== false; $('resalta').checked = resalta; if (Number.isFinite(s.cx) && Number.isFinite(s.cy)) { cx = s.cx; cy = s.cy } }
  inicia();
  const r = mp.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height); esc = escMin() * (s && Number.isFinite(s.k) ? Math.max(1, s.k) : 1);
  const tam = new ResizeObserver(mide); tam.observe(mp); tam.observe(rg); mide();
  cv.addEventListener('webglcontextlost', e => e.preventDefault()); cv.addEventListener('webglcontextrestored', () => { TT.clear(); texMas = null; h21 = pide21 = null; if (det) det.tex = null; inicia(); hielo(); pide() });
  hielo(); notaFino();
  const [a, b] = await Promise.all(['capas.json', 'cifras.json'].map(f => fetch(f + VER).then(r => r.json()).catch(() => null)));
  cifras = b;
  if (a) { trazo = traza(a.fronteras); finos = new Set(a.finos); hielos = new Set(a.hielos); bloques = new Set(a.bloques); sueltos = new Set(a.sueltos); capas = a; ciudades = a.ciudades; porGente = [...ciudades].filter(c => c[4] >= 1e5).sort((x, y) => y[4] - x[4]) }
  refresca(); for (const f of ['500 14px Barlow', '600 15px "Barlow Semi Condensed"']) document.fonts?.load(f, 'áñ').then(pide, () => { });
}
const hielo = () => fetch('m/hielo.webp').then(r => r.blob()).then(async b => { if (cpu) { const h = await cpu.decodifica(await b.arrayBuffer()); cpu.pon(h); masHielo = { w: h.w, h: h.h, o: h.s, g: h.g } }
  else { const m = await mapaBits(b), w = m.width >> 1, h = m.height >> 1, c = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', { willReadFrequently: true }); c.drawImage(m, 0, 0, w, h); const p = c.getImageData(0, 0, w, h).data, o = new Uint8Array(w * h), g = new Uint8Array(w * h); for (let i = 0; i < o.length; i++) { o[i] = p[4 * i]; g[i] = p[4 * i + 1] } masHielo = { w, h, o, g }; texHielo = textura(m, gl.LINEAR) } pide() }).catch(() => { });
window.claude?.hot?.snapshot?.(estado);
window.claude?.hot?.ready ? window.claude.hot.ready(arranca) : arranca(window.claude?.hot?.data);
}

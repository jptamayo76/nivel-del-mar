/* Ríos, manchas urbanas, edificios y calles. Corre en segundo plano: de lejos usa los ríos propios del sitio (Natural Earth) y de
   cerca los mosaicos vectoriales de OpenFreeMap (OpenStreetMap). Por cada vista devuelve dos imágenes un poco más grandes que la
   pantalla: una máscara (rojo = agua dulce, verde = ciudad, azul = edificio) que el mapa mezcla con el relieve y la inundación, y
   otra con las calles. Devuelve también los nombres con su lugar y ángulo. */
const R = Math.PI / 180, YM = 1.25 * Math.asinh(Math.tan(.4 * Math.PI)), MARGEN = .16, DESDE = 16000, SERV = 'https://tiles.openfreemap.org/planet';
const miller = lat => (YM - 1.25 * Math.asinh(Math.tan(.8 * lat * R))) / (2 * Math.PI), tope = (v, a, b) => Math.min(b, Math.max(a, v));
const latDe = y => 1.25 * Math.atan(Math.sinh(.8 * (YM - y * 2 * Math.PI))) / R, merc = lat => (1 - Math.asinh(Math.tan(tope(lat, -85, 85) * R)) / Math.PI) / 2, latM = y => Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) / R;
/* valor según el acercamiento: pares [zoom, valor] */
const curva = (z, ...p) => { if (z <= p[0][0]) return p[0][1]; for (let i = 1; i < p.length; i++) if (z <= p[i][0]) { const [a, u] = p[i - 1], [b, v] = p[i]; return u * (v / u) ** ((z - a) / (b - a)) } return p.at(-1)[1] };
let base = '', ver = '', externo = true, vista = null, ing = false, EN = null, reloj = 0, plantilla = null, mal = 0, bien = 0, bajando = 0, RIOS = null;

/* ---------- ríos del mundo ---------- */
const traeRios = () => RIOS ??= fetch(base + 'rios.json' + ver).then(r => r.json()).then(v => {
  const lin = v.map(([n, r, w, lago, d]) => { const q = new Float64Array(d.length); let x = 0, y = 0, x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (let i = 0; i < d.length; i += 2) { x += d[i]; y += d[i + 1]; const a = q[i] = (x / 500 + 180) / 360, b = q[i + 1] = miller(y / 500); x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b) } return { n, r, w: w / 10, lago, q, x0, x1, y0, y1 } });
  /* para los nombres se unen los tramos seguidos de un mismo río */
  const g = new Map(), pt = (q, i) => q[i].toFixed(7) + ',' + q[i + 1].toFixed(7); for (const l of lin) if (l.n) (g.get(l.n) || g.set(l.n, []).get(l.n)).push({ ...l });
  const nom = []; for (const ls of g.values()) { for (let k = 0; k < ls.length; k++) for (let j = 0; j < ls.length; j++) { if (j === k || !ls[j] || !ls[k]) continue; const a = ls[k], b = ls[j]; if (pt(a.q, a.q.length - 2) !== pt(b.q, 0)) continue; const q = new Float64Array(a.q.length + b.q.length - 2); q.set(a.q); q.set(b.q.subarray(2), a.q.length); Object.assign(a, { q, r: Math.min(a.r, b.r), x0: Math.min(a.x0, b.x0), x1: Math.max(a.x1, b.x1), y0: Math.min(a.y0, b.y0), y1: Math.max(a.y1, b.y1) }); ls[j] = null; j = -1 } nom.push(...ls.filter(Boolean)) }
  RIOS.v = { lin, nom: nom.sort((a, b) => a.r - b.r) }; programa();
}).catch(() => { RIOS = null });

/* ---------- mosaicos vectoriales: lo justo del formato MVT ---------- */
const letras = new TextDecoder();
function lector(b) { const o = { p: 0, v() { let r = 0, m = 1, c; do { c = b[o.p++]; r += (c & 127) * m; m *= 128 } while (c > 127); return r }, s(w) { if (w === 0) o.v(); else if (w === 2) { const n = o.v(); o.p += n } else o.p += w === 1 ? 8 : 4 }, t() { const n = o.v(), s = b.subarray(o.p, o.p + n); o.p += n; return s } }; return o }
function capa(b) {
  const r = lector(b), c = { n: '', k: [], v: [], f: [], e: 4096 };
  while (r.p < b.length) { const t = r.v(), k = t >> 3; if (k === 5 && !(t & 7)) { c.e = r.v(); continue } if ((t & 7) !== 2) { r.s(t & 7); continue } const s = r.t();
    if (k === 1) c.n = letras.decode(s); else if (k === 2) c.f.push(s); else if (k === 3) c.k.push(letras.decode(s)); else if (k === 4) { const q = lector(s), a = q.v() >> 3; c.v.push(a === 1 ? letras.decode(q.t()) : a > 3 ? q.v() : 0) } }
  return c;
}
/* recorre los elementos de una capa: fn(tipo, propiedades, líneas en coordenadas del mosaico) */
function cada(c, Y, quiero, fn) {
  const k = 4096 / c.e;
  for (const b of c.f) { const r = lector(b), p = {}; let tipo = 0, g = null;
    while (r.p < b.length) { const t = r.v(), n = t >> 3; if (n === 3) tipo = r.v(); else if (n === 2) { const fin = r.v() + r.p; while (r.p < fin) { const a = r.v(); p[c.k[a]] = c.v[r.v()] } } else if (n === 4) g = r.t(); else r.s(t & 7) }
    if (!g || !quiero(p, tipo)) continue;
    const q = lector(g); let ls = [], x = 0, y = 0, l = null;
    while (q.p < g.length) { const m = q.v(), op = m & 7; let n = m >> 3; if (op === 7) { if (l) l.push(l[0], l[1]); continue } while (n--) { const a = q.v(), d = q.v(); x += a % 2 ? -(a + 1) / 2 : a / 2; y += d % 2 ? -(d + 1) / 2 : d / 2; if (op === 1) ls.push(l = []);
      /* los puntos se repiten en los mosaicos vecinos: vale solo el que cae dentro del propio */
      if (tipo === 1 && (x < 0 || y < 0 || x >= c.e || y >= c.e)) { ls.pop(); continue } l.push(x * k, Y(y * k)) } }
    fn(tipo, p, ls) }
}
/* fila de mosaicos Mercator → proyección del mapa, en 4096 partes por mosaico */
const filasY = new Map();
function tablaY(z, y) {
  const id = `${z}/${y}`; let t = filasY.get(id); if (t) return t; if (filasY.size > 60) filasY.clear(); const n = 2 ** z, y0 = miller(latM(y / n)), a = new Float32Array(5121); for (let i = 0; i < a.length; i++) a[i] = (miller(latM(tope((y + (i - 512) / 4096) / n, 0, 1))) - y0) * n * 4096;
  const f = v => { const u = tope(v + 512, 0, 5119.99), i = Math.floor(u); return a[i] + (a[i + 1] - a[i]) * (u - i) }; f.y0 = y0; filasY.set(id, f); return f;
}
const CIUDAD = new Set(['residential', 'suburb', 'quarter', 'neighbourhood', 'commercial', 'retail', 'industrial']), VIA = { motorway: 0, trunk: 0, primary: 1, secondary: 1, tertiary: 2, minor: 3, busway: 3, service: 4, track: 4, path: 5, rail: 6, transit: 6, runway: 7 };
/* [nombre en español, en inglés] o, si no hay, el local escrito con letras latinas */
const latino = s => s && /\p{Script=Latin}/u.test(s) ? s : '', nombre = p => { const l = latino(p.name) || latino(p['name:latin']), e = latino(p['name:en']) || latino(p.name_en), es = p['name:es'] || l || e; return es ? [es, e || l || es] : null };
function lee(b, z, y) {
  const Y = tablaY(z, y), t = { agua: new Path2D(), rio: [new Path2D(), new Path2D(), new Path2D()], urb: new Path2D(), edif: new Path2D(), vias: [], nom: [], y0: Y.y0 }, r = lector(b);
  const enAgua = []; const traza = (c, ls) => { for (const l of ls) { c.moveTo(l[0], l[1]); for (let i = 2; i < l.length; i += 2) c.lineTo(l[i], l[i + 1]) } }, nombra = (c, n, ls) => { for (const q of ls) t.nom.push({ c, n, q }) };
  while (r.p < b.length) { const k = r.v(); if (k >> 3 !== 3) { r.s(k & 7); continue } const c = capa(r.t());
    if (c.n === 'water') cada(c, Y, (p, g) => g === 3 && p.class !== 'ocean' && p.class !== 'swimming_pool', (g, p, ls) => traza(t.agua, ls));
    else if (c.n === 'waterway') cada(c, Y, (p, g) => g === 2 && p.brunnel !== 'tunnel', (g, p, ls) => { const j = p.class === 'river' ? 0 : p.class === 'canal' ? 1 : 2; traza(t.rio[j], ls); if (nombre(p)) nombra(j ? 'arroyo' : 'rio', nombre(p), ls) });
    else if (c.n === 'landuse') cada(c, Y, (p, g) => g === 3 && CIUDAD.has(p.class), (g, p, ls) => traza(t.urb, ls));
    else if (c.n === 'building') cada(c, Y, (p, g) => g === 3, (g, p, ls) => traza(t.edif, ls));
    else if (c.n === 'transportation' || c.n === 'aeroway') cada(c, Y, (p, g) => g === 2 && p.class in VIA && p.brunnel !== 'tunnel', (g, p, ls) => { let j = VIA[p.class]; if (p.ramp && j < 2) j = 2; traza(t.vias[j] ??= new Path2D(), ls) });
    else if (c.n === 'transportation_name') cada(c, Y, (p, g) => g === 2 && p.class in VIA && VIA[p.class] < 6 && nombre(p), (g, p, ls) => nombra(VIA[p.class] < 2 ? 'avenida' : 'calle', nombre(p), ls));
    else if (c.n === 'water_name') cada(c, Y, p => p.class === 'lake' && nombre(p), (g, p, ls) => enAgua.push(nombre(p), g === 1 ? ls : ls.map(l => { const m = (l.length >> 2) * 2; return [l[m], l[m + 1]] })));
    else if (c.n === 'place') cada(c, Y, p => /^(suburb|quarter|neighbourhood)$/.test(p.class) && nombre(p), (g, p, ls) => nombra('barrio', nombre(p), ls)) }
  /* hay «lagos» con nombre en medio del mar: vale el que cae sobre agua dulce */
  for (let i = 0; i < enAgua.length; i += 2) for (const q of enAgua[i + 1]) if (medida.isPointInPath(t.agua, q[0], q[1])) t.nom.push({ c: 'lago', n: enAgua[i], q });
  return t;
}
const TT = new Map(); let cuadro = 0;
async function trae(z, x, y) {
  const id = `${z}/${x}/${y}`, t = { uso: cuadro, d: null }; TT.set(id, t); bajando++;
  try {
    plantilla ??= fetch(SERV).then(r => { if (!r.ok) throw Error(r.status); return r.json() }).then(j => j.tiles[0]).catch(e => { plantilla = null; throw e });
    const r = await fetch((await plantilla).replace('{z}', z).replace('{x}', x).replace('{y}', y)); if (!r.ok && r.status !== 404) throw Error(r.status);
    t.d = lee(r.ok ? new Uint8Array(await r.arrayBuffer()) : new Uint8Array(0), z, y); bien++; mal = 0;
  } catch (e) { mal++; console.warn('detalle', id, String(e)); setTimeout(() => { TT.delete(id); programa() }, Math.min(30000, 2000 * mal)) }
  bajando--; programa(60);
}

/* ---------- dibujo ---------- */
const programa = (ms = 0) => { if (!reloj) reloj = setTimeout(() => { reloj = 0; if (vista) pinta(vista) }, ms) };
const medida = new OffscreenCanvas(1, 1).getContext('2d'); medida.font = '500 13px sans-serif';
/* Busca en una línea (en píxeles) tramos casi rectos donde quepa el texto. Devuelve hasta `max` opciones [x, y, ángulo], de mejor a peor. */
function acomoda(q, n, ancho, dentro, max) {
  const s = [0]; for (let i = 1; i < n; i++) s.push(s[i - 1] + Math.hypot(q[2 * i] - q[2 * i - 2], q[2 * i + 1] - q[2 * i - 1])); const tot = s[n - 1]; if (tot < ancho * 1.05) return [];
  let a = 0, b = 0, m = 0; const op = [], en = (d, i) => { while (i < n - 2 && s[i + 1] < d) i++; const f = (d - s[i]) / (s[i + 1] - s[i] || 1); return [i, q[2 * i] + (q[2 * i + 2] - q[2 * i]) * f, q[2 * i + 1] + (q[2 * i + 3] - q[2 * i + 1]) * f] }, paso = Math.max(12, (tot - ancho) / (max > 1 ? 160 : 40));
  for (let d = 0; d <= tot - ancho; d += paso) { const A = en(d, a), B = en(d + ancho, b), C = en(d + ancho / 2, m); a = A[0]; b = B[0]; m = C[0]; const mx = (A[1] + B[1]) / 2, my = (A[2] + B[2]) / 2; if (!dentro(mx, my)) continue;
    const rec = Math.hypot(B[1] - A[1], B[2] - A[2]) / ancho, fl = Math.hypot(C[1] - mx, C[2] - my); if (rec < .93 || fl > 7) continue; const v = rec - fl / 60 - Math.abs(d + ancho / 2 - tot / 2) / tot * .03; let g = Math.atan2(B[2] - A[2], B[1] - A[1]); if (g > Math.PI / 2) g -= Math.PI; else if (g <= -Math.PI / 2) g += Math.PI; op.push([(mx + C[1]) / 2, (my + C[2]) / 2, g, v]) }
  op.sort((a, b) => b[3] - a[3]); const r = []; for (const o of op) { if (r.length >= max) break; if (!r.some(p => Math.hypot(p[0] - o[0], p[1] - o[1]) < 40)) r.push(o) } return r;
}
const ANCHO = [[[6, .9], [8, 1.3], [10, 2], [12, 3.2], [14, 6], [16, 17]], [[8, .7], [10, 1.2], [12, 2.2], [14, 4.8], [16, 14]], [[10, .7], [12, 1.4], [14, 3.6], [16, 11]], [[11, .5], [12, .7], [13, 1.2], [14, 2.4], [16, 9]], [[13, .6], [14, 1], [16, 4]], [[14, .7], [16, 1.6]], [[9, .6], [14, 1.2], [16, 2.2]], [[9, 1.2], [12, 3], [14, 8], [16, 30]]];
function pinta(v) {
  cuadro++; const { cx, cy, esc, D } = v, w = Math.ceil(v.w * (1 + 2 * MARGEN)), h = Math.ceil(v.h * (1 + 2 * MARGEN)), pw = Math.round(w * D), ph = Math.round(h * D), e = esc * D, zc = Math.log2(esc / 512), X0 = cx - w / esc / 2, Y0 = cy - h / esc / 2, X1 = X0 + w / esc, Y1 = Y0 + h / esc;
  const mk = new OffscreenCanvas(pw, ph), c = mk.getContext('2d', { alpha: false }), nom = [], px = x => (x - X0) * esc, py = y => (y - Y0) * esc, dentro = (x, y) => x > 0 && y > 0 && x < w && y < h; let vi = null, faltan = 0, usados = 0;
  c.globalCompositeOperation = 'lighter'; c.lineJoin = c.lineCap = 'round';
  const usaExt = externo && esc >= DESDE, lista = [], falta = [];
  if (usaExt) {
    const z = tope(Math.round(zc + .3), 6, 14), n = 2 ** z, ya = tope(Math.floor(merc(latDe(Math.max(0, Y0))) * n), 0, n - 1), yb = tope(Math.floor(merc(latDe(Math.min(YM / Math.PI, Y1))) * n), 0, n - 1), puestos = new Set(), pon = (z, x, y, vx, rec) => { const k = `${z}/${x}/${y}/${vx}`; if (rec || !puestos.has(k)) { if (!rec) puestos.add(k); lista.push({ z, x, vx, rec, t: TT.get(`${z}/${x}/${y}`) }) } };
    for (let y = ya; y <= yb; y++) for (let x = Math.floor(X0 * n); x <= Math.floor(X1 * n); x++) {
      const xi = (x % n + n) % n, vx = Math.floor(x / n), t = TT.get(`${z}/${xi}/${y}`); if (t) t.uso = cuadro; if (t?.d) { pon(z, xi, y, vx); usados++; continue }
      faltan++; if (!t) falta.push([z, xi, y, Math.hypot((x + .5) / n - cx, miller(latM((y + .5) / n)) - cy)]);
      /* mientras llega: lo que haya de un acercamiento menor o mayor */
      let hay = false; const rec = [x / n, miller(latM(y / n)), (x + 1) / n, miller(latM((y + 1) / n))];
      for (let d = 1; d < 6 && !hay && z - d > 5; d++) { const t = TT.get(`${z - d}/${xi >> d}/${y >> d}`); if (t?.d) { t.uso = cuadro; pon(z - d, xi >> d, y >> d, vx, rec); hay = true } }
      if (!hay && z < 14) for (let i = 0; i < 4; i++) { const a = xi * 2 + i % 2, b = y * 2 + (i >> 1), t = TT.get(`${z + 1}/${a}/${b}`); if (t?.d) { t.uso = cuadro; pon(z + 1, a, b, vx); hay = true } }
      if (hay) usados++;
    }
    falta.sort((a, b) => a[3] - b[3]); for (const [z, x, y] of falta) { if (bajando >= 8) break; trae(z, x, y) }
    if (TT.size > 170) for (const [k, t] of [...TT].sort((a, b) => a[1].uso - b[1].uso)) { if (TT.size <= 130) break; if (t.d && t.uso < cuadro - 2) TT.delete(k) }
  }
  /* ríos propios: de lejos, o de respaldo cuando no hay nada de OpenStreetMap que mostrar */
  if (!usaExt || !usados) {
    const V = RIOS?.v; if (!V) traeRios(); else {
      const mr = zc < 1.7 ? 2 : zc < 2.4 ? 3 : zc < 3.1 ? 5 : zc < 3.8 ? 6 : zc < 4.5 ? 8 : 12, g = curva(zc, [1.2, 1.7], [2.2, 2], [3.5, 2.4], [5, 2.9], [9, 5]), minimo = curva(zc, [1.2, 1.15], [3, 1.05], [5, 1.1]);
      for (let n = Math.floor(X0); n <= Math.floor(X1); n++) for (const l of V.lin) { if (l.r > mr) break; if (l.x1 + n < X0 || l.x0 + n > X1 || l.y1 < Y0 || l.y0 > Y1) continue; const q = l.q, s = .6 / e; let a = q[0], b = q[1]; c.beginPath(); c.moveTo((a + n - X0) * e, (b - Y0) * e);
        for (let i = 2; i < q.length; i += 2) if (i === q.length - 2 || Math.abs(q[i] - a) + Math.abs(q[i + 1] - b) > s) { a = q[i]; b = q[i + 1]; c.lineTo((a + n - X0) * e, (b - Y0) * e) }
        c.strokeStyle = '#f00'; c.lineWidth = Math.max(minimo, l.w * g) * D; c.stroke() }
      const mn = zc < 1.7 ? 1 : mr - 1; for (let n = Math.floor(X0); n <= Math.floor(X1); n++) for (const l of V.nom) { if (l.r > mn) break; if (l.x1 + n < X0 || l.x0 + n > X1 || l.y1 < Y0 || l.y0 > Y1) continue; const q = new Float64Array(l.q.length); for (let i = 0; i < q.length; i += 2) { q[i] = px(l.q[i] + n); q[i + 1] = py(l.q[i + 1]) } rotula('rio', ing && EN?.v?.[l.n] || l.n, q, l.r) }
    }
  }
  function rotula(t, n, q, p) {
    const a = medida.measureText(n).width * (t === 'calle' ? .9 : 1) + 4, pone = (x, y, g) => { if (nom.some(o => o.n === n && Math.hypot(o.px - x, o.py - y) < (t === 'rio' ? 60 : 260))) return; nom.push({ t, n, px: x, py: y, x: X0 + x / esc, y: Y0 + y / esc, a: g }) };
    if (q.length === 2) { if (dentro(q[0], q[1])) pone(q[0], q[1], 0); return } for (const m of acomoda(q, q.length / 2, a, dentro, t === 'rio' ? 6 : 1)) pone(m[0], m[1], m[2]);
  }
  if (lista.length) {
    vi = new OffscreenCanvas(pw, ph); const k = vi.getContext('2d'); k.lineJoin = 'round'; k.lineCap = 'round';
    const con = (c, o, fn) => { const n = 2 ** o.z, s = e / n / 4096; c.save(); if (o.rec) { c.beginPath(); c.rect((o.rec[0] - X0) * e, (o.rec[1] - Y0) * e, (o.rec[2] - o.rec[0]) * e, (o.rec[3] - o.rec[1]) * e); c.clip() } c.setTransform(s, 0, 0, s, (o.x / n + o.vx - X0) * e, (o.t.d.y0 - Y0) * e); fn(o.t.d, D / s); c.restore() };
    const ar = curva(zc, [5, 1], [8, 1.3], [11, 2], [14, 3.5], [16, 6]);
    for (const o of lista) con(c, o, (d, u) => {
      c.fillStyle = '#0f0'; c.fill(d.urb); if (zc > 12.2) { c.fillStyle = '#00f'; c.fill(d.edif) } c.fillStyle = '#f00'; c.fill(d.agua); c.strokeStyle = '#f00';
      c.lineWidth = ar * u; c.stroke(d.rio[0]); c.lineWidth = ar * .6 * u; c.stroke(d.rio[1]); c.lineWidth = ar * .4 * u; c.stroke(d.rio[2]);
    });
    /* calles: primero los bordes y después el relleno, de menor a mayor */
    for (const borde of [true, false]) for (const j of [5, 4, 3, 2, 7, 6, 1, 0]) {
      const a = curva(zc, ...ANCHO[j]); if (borde && (j === 6 || j === 5 || (j > 1 && a < 1.3 && j !== 7))) continue; if (zc < ANCHO[j][0][0] - .6) continue;
      k.strokeStyle = borde ? j ? 'rgb(148,122,98)' : 'rgb(140,94,34)' : j === 0 ? '#ffd977' : j === 6 ? '#6b5f66' : j === 5 ? '#e9dccb' : j === 7 ? '#b9b6b8' : '#fffdf8'; if (j === 6) k.lineCap = 'butt'; else k.lineCap = 'round';
      for (const o of lista) if (o.t.d.vias[j]) con(k, o, (d, u) => { k.lineWidth = (a + (borde ? a < 2 ? .9 : 1.5 : 0)) * u; k.stroke(d.vias[j]) });
    }
    const ver = { rio: 5, lago: 9, arroyo: 12.5, barrio: 11.3, avenida: 13, calle: 14.2 }, pr = { rio: 1, lago: 1, barrio: 2, avenida: 3, arroyo: 4, calle: 5 };
    for (const t of ['rio', 'lago', 'barrio', 'avenida', 'arroyo', 'calle']) if (zc >= ver[t]) for (const o of lista) { const n = 2 ** o.z, d = o.t.d, f = esc / n / 4096, ax = px(o.x / n + o.vx), ay = py(d.y0); for (const { c, n: s, q } of d.nom) { if (c !== t) continue; const r = new Float64Array(q.length); for (let i = 0; i < r.length; i += 2) { r[i] = ax + q[i] * f; r[i + 1] = ay + q[i + 1] * f } rotula(t, s[+ing], r, pr[t]); if (nom.length > 400) break } }
  }
  const a = mk.transferToImageBitmap(), b = vi?.transferToImageBitmap() || null;
  postMessage({ cx, cy, esc, w, h, mk: a, vi: b, nom: nom.map(({ t, n, x, y, a }) => ({ t, n, x, y, a })), ext: usaExt && usados > 0, quiere: usaExt, faltan: usaExt ? faltan : 0, falla: usaExt && mal > 2 && !usados }, b ? [a, b] : [a]);
}
onmessage = ({ data: d }) => { if (d.base) { base = d.base; ver = d.ver; externo = d.externo; return } vista = d; ing = d.ing; if (ing) EN ??= fetch(base + 'en.json' + ver).then(r => r.json()).then(v => { EN.v = v.rios; programa() }).catch(() => { EN = null }); programa() };

/* Relieve fino (hasta ~30 m). Corre en segundo plano: junta el relieve público Terrain Tiles con la costa de OpenStreetMap
   y con las capas propias del sitio, calcula por dónde puede entrar el agua y devuelve un mosaico en proyección Mercator. */
const N = 512, M = 24, V = N + 2 * M, R = Math.PI / 180, CE = 2.8125, QE = 30000;
/* Dos nombres del mismo servicio: el navegador abre 6 conexiones por cada uno. */
const URL_T = ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/', 'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/'];
const cod = h => h >= -400 && h < 400 ? Math.floor(h) : h > 0 ? 400 + Math.floor(400 * Math.log(h / 400)) : -400 - Math.ceil(400 * Math.log(-h / 400));
const met = c => Math.abs(c) <= 400 ? c : Math.sign(c) * 400 * Math.exp((Math.abs(c) - 400) / 400), MT = new Float32Array(4096).map((_, i) => met(i - 2048));
let finos = new Set(), indice = null;

/* Memoria de lo último usado; guarda promesas para no pedir dos veces lo mismo. */
const memo = (max, peso, hace) => { const m = new Map(); let p = 0; return k => { let v = m.get(k); if (v) { m.delete(k); m.set(k, v); return v } v = hace(k); m.set(k, v); p += peso(k); v.catch(() => { if (m.get(k) === v) { m.delete(k); p -= peso(k) } }); for (const q of m.keys()) { if (p <= max || q === k) break; m.delete(q); p -= peso(q) } return v } };
async function pixeles(url) {
  const r = await fetch(url); if (!r.ok) throw Error(`${r.status} ${url}`); const b = await r.blob(); let bm;
  try { bm = await createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }) } catch { bm = await createImageBitmap(b) }
  const c = new OffscreenCanvas(bm.width, bm.height).getContext('2d', { willReadFrequently: true }); c.drawImage(bm, 0, 0); return c.getImageData(0, 0, bm.width, bm.height);
}
const relieve = memo(160, () => 1, async k => { const { data: d } = await pixeles(`${URL_T[k.split('/').reduce((a, b) => a + +b, 0) % 2]}${k}.png`), h = new Float32Array(65536); for (let i = 0, j = 0; i < 65536; i++, j += 4) h[i] = d[j] * 256 + d[j + 1] + d[j + 2] / 256 - 32768; return h });
const CO = { 3: [16, 8], 4: [16, 8], 5: [32, 16] };
const propio = memo(24, k => k[0] === '3' ? 1.8 : 7.3, async k => { const { data: d, width: w, height: h } = await pixeles(`m/${k}.webp`), n = w * h, z = new Int16Array(n), f = new Int16Array(n), l = new Uint8Array(n);
  for (let i = 0, j = 0; i < n; i++, j += 4) { const g = d[j + 1]; z[i] = d[j] + (g & 15) * 256 - 2048; f[i] = z[i] + (g >> 4 & 7) * 256 + d[j + 2]; l[i] = g >> 7 } return { w, h, z, f, l } });
const costa = memo(30, () => 1, async k => { const r = await fetch(`costa/${k}.bin`); if (!r.ok) throw Error(r.status); const b = new Uint8Array(await r.arrayBuffer()); let p = 0;
  const u = () => { let v = 0, s = 0, c; do { c = b[p++]; v |= (c & 127) << s; s += 7 } while (c & 128); return v & 1 ? -(v + 1 >> 1) : v >> 1 };
  const n = u(), an = []; for (let a = 0; a < n; a++) { const m = u(), q = new Int32Array(m * 2); let x = 0, y = 0, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < m; i++) { x += u(); y += u(); q[i * 2] = x; q[i * 2 + 1] = y; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y } an.push({ q, x0, x1, y0, y1 }) } return an });

/* Mar de hoy según OpenStreetMap: 1 donde hay agua. */
async function mar(X0, Y0, T) {
  const lo0 = X0 / T * 360 - 180, lo1 = (X0 + V) / T * 360 - 180, la = y => Math.atan(Math.sinh(Math.PI * (1 - 2 * y / T))) / R, a0 = la(Y0), a1 = la(Y0 + V);
  const c = new OffscreenCanvas(V, V).getContext('2d', { willReadFrequently: true }); c.fillStyle = '#fff'; const pide = [];
  for (let cy = Math.max(0, Math.floor((90 - a0) / CE)); cy <= Math.min(63, Math.floor((90 - a1) / CE)); cy++) for (let cx = Math.floor((lo0 + 180) / CE); cx <= Math.floor((lo1 + 180) / CE); cx++) { const ix = (cx % 128 + 128) % 128; pide.push({ cx, cy, t: indice[cy * 128 + ix], d: indice[cy * 128 + ix] === '2' ? costa(`${ix}-${cy}`) : null }) }
  for (const { cx, cy, t, d } of pide) {
    const kx = CE / 360 * T / QE, ox = cx * CE / 360 * T - X0, yy = q => { const l = (90 - (cy + q / QE) * CE) * R; return (1 - Math.asinh(Math.tan(l)) / Math.PI) / 2 * T - Y0 };
    if (t === '1') { c.fillRect(ox, yy(0), QE * kx, yy(QE) - yy(0)); continue } if (t !== '2') continue;
    const q0 = Math.floor(((90 - a0) / CE - cy) * QE) - 40, q1 = Math.ceil(((90 - a1) / CE - cy) * QE) + 40, p0 = -ox / kx - 40, p1 = (V - ox) / kx + 40; let hay = false;
    const Y = new Map(), fy = q => { let v = Y.get(q); if (v === undefined) Y.set(q, v = yy(q)); return v };
    c.beginPath(); for (const a of await d) { if (a.x1 < p0 || a.x0 > p1 || a.y1 < q0 || a.y0 > q1) continue; hay = true; const q = a.q; let fuera = 0;
      for (let i = 0; i < q.length; i += 2) { const x = q[i], y = q[i + 1], f = x < p0 ? 1 : x > p1 ? 2 : y < q0 ? 3 : y > q1 ? 4 : 0;
        /* tramos largos fuera de cuadro y del mismo lado: basta con sus extremos */
        if (f && f === fuera && i + 2 < q.length) { const g = q[i + 2] < p0 ? 1 : q[i + 2] > p1 ? 2 : q[i + 3] < q0 ? 3 : q[i + 3] > q1 ? 4 : 0; if (g === f) continue }
        fuera = f; c[i ? 'lineTo' : 'moveTo'](x * kx + ox, fy(y)) } c.closePath() }
    if (hay) c.fill();
  }
  const d = c.getImageData(0, 0, V, V).data, m = new Uint8Array(V * V); for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] > 127 ? 1 : 0; return m;
}

/* Capas propias del sitio llevadas a una malla de 15″: altura (m), cota de inundación y lago. */
async function grueso(gx, gy, nx, ny) {
  const ca = [];
  for (const l of [5, 4, 3]) { const [c, f] = CO[l], k = 86400 / c, s = new Map(); for (const y of [gy, gy + ny]) for (const x of [gx, gx + nx]) { const tx = (Math.floor(x / k) % c + c) % c, ty = Math.max(0, Math.min(f - 1, Math.floor(y / k))), id = `${l}-${tx}-${ty}`; if (l === 3 || finos.has(id)) s.set(`${tx}-${ty}`, propio(id)) } const r = new Map(); for (const [a, b] of s) r.set(a, await b); ca.push({ c, f, k, r }) }
  const n = nx * ny, Z = new Float32Array(n), C = new Int16Array(n), F = new Int16Array(n), L = new Uint8Array(n);
  for (let j = 0, o = 0; j < ny; j++) for (let i = 0; i < nx; i++, o++) for (const { c, f, k, r } of ca) {
    const ux = (gx + i + .5) / k, uy = Math.max(0, Math.min(f - 1e-6, (gy + j + .5) / k)), tx = Math.floor(ux), ty = Math.floor(uy), t = r.get(`${(tx % c + c) % c}-${ty}`); if (!t) continue;
    const px = (ux - tx) * (t.w - 2) + .5, py = (uy - ty) * (t.h - 2) + .5, a = Math.floor(px), b = Math.floor(py), fx = px - a, fy = py - b, q = b * t.w + a, z = t.z, A = z[q], B = z[q + 1], D = z[q + t.w], E = z[q + t.w + 1]; if (A === -2048 || B === -2048 || D === -2048 || E === -2048) continue;
    Z[o] = (MT[A + 2048] * (1 - fx) + MT[B + 2048] * fx) * (1 - fy) + (MT[D + 2048] * (1 - fx) + MT[E + 2048] * fx) * fy; const m = (fy < .5 ? b : b + 1) * t.w + (fx < .5 ? a : a + 1); C[o] = t.z[m]; F[o] = t.f[m]; L[o] = t.l[m]; break;
  }
  return { Z, C, F, L };
}

/* Media de cajas de radio r solo sobre tierra; quita el ruido del radar en zonas planas. */
function suaviza(h, agua, r) {
  const n = V * V, S = new Float32Array(n), K = new Float32Array(n), s = new Float32Array(n), k = new Float32Array(n);
  for (let y = 0; y < V; y++) { let a = 0, b = 0; const o = y * V; for (let x = -r; x < V; x++) { if (x + r < V && !agua[o + x + r]) { a += h[o + x + r]; b++ } if (x - r - 1 >= 0 && !agua[o + x - r - 1]) { a -= h[o + x - r - 1]; b-- } if (x >= 0) { S[o + x] = a; K[o + x] = b } } }
  for (let x = 0; x < V; x++) { let a = 0, b = 0; for (let y = -r; y < V; y++) { if (y + r < V) { a += S[(y + r) * V + x]; b += K[(y + r) * V + x] } if (y - r - 1 >= 0) { a -= S[(y - r - 1) * V + x]; b -= K[(y - r - 1) * V + x] } if (y >= 0) { s[y * V + x] = a; k[y * V + x] = b } } }
  for (let i = 0; i < n; i++) s[i] = k[i] > .5 ? s[i] / k[i] : h[i]; return s;
}

async function mosaico(zz, tx, ty, gl) {
  const T = 256 * 2 ** zz, X0 = tx * N - M, Y0 = ty * N - M, n = V * V, nt = 2 ** zz, pid = [];
  for (let y = Math.floor(Y0 / 256); y <= Math.floor((Y0 + V - 1) / 256); y++) for (let x = Math.floor(X0 / 256); x <= Math.floor((X0 + V - 1) / 256); x++) if (y >= 0 && y < nt) pid.push([x, y, relieve(`${zz}/${(x % nt + nt) % nt}/${y}`)]);
  const lat = new Float64Array(V).map((_, j) => Math.atan(Math.sinh(Math.PI * (1 - 2 * (Y0 + j + .5) / T))) / R), gX = (X0 + .5) / T * 86400, pX = 86400 / T, gx = Math.floor(gX - .5) - 1, gy = Math.floor((90 - lat[0]) * 240 - .5) - 1, nx = Math.ceil(V * pX) + 4, ny = Math.ceil((lat[0] - lat[V - 1]) * 240) + 4;
  const [agua, G] = await Promise.all([mar(X0, Y0, T), grueso(gx, gy, nx, ny)]), h = new Float32Array(n);
  for (const [x, y, p] of pid) { const t = await p, ox = x * 256 - X0, oy = y * 256 - Y0; for (let j = Math.max(0, -oy); j < 256 && j + oy < V; j++) { const a = Math.max(0, -ox), b = Math.min(256, V - ox); h.set(t.subarray(j * 256 + a, j * 256 + b), (j + oy) * V + a + ox) } }

  /* lagos: superficies perfectamente planas conectadas con un lago conocido */
  const lago = new Uint8Array(n), cer = new Int32Array(n), q = new Int32Array(n); let nl = 0, cub = 0;
  for (let j = 0, o = 0; j < V; j++) { const b = Math.min(ny - 1, Math.max(0, Math.floor((90 - lat[j]) * 240) - gy)) * nx; for (let i = 0; i < V; i++, o++) { const c = b + Math.min(nx - 1, Math.max(0, Math.floor(gX + i * pX) - gx)); cer[o] = c; if (G.L[c] && !agua[o]) nl++ } }
  const plano = o => { const v = h[o]; return Math.abs(h[o - 1] - v) < .05 && Math.abs(h[o + 1] - v) < .05 && Math.abs(h[o - V] - v) < .05 && Math.abs(h[o + V] - v) < .05 }, den = o => { const x = o % V; return x > 0 && x < V - 1 && o >= V && o < n - V };
  if (nl) {
    let a = 0, b = 0;
    for (let o = 0; o < n; o++) if (G.L[cer[o]] && !agua[o] && den(o) && plano(o)) { lago[o] = 1; q[b++] = o } cub = b;
    while (a < b) { const o = q[a++]; for (const d of [-1, 1, -V, V]) { const p = o + d; if (!lago[p] && !agua[p] && den(p) && Math.abs(h[p] - h[o]) < .05) { lago[p] = 1; if (plano(p)) q[b++] = p } } }
    /* manchas planas sueltas en la orilla: no son lago */
    const visto = new Uint8Array(n); for (let s0 = 0; s0 < n; s0++) if (lago[s0] && !visto[s0]) { let a = 0, b = 0, borde = false; q[b++] = s0; visto[s0] = 1; while (a < b) { const o = q[a++]; if (!den(o) || !den(o - 1) || !den(o + 1) || !den(o - V) || !den(o + V)) { borde = true; continue } for (const d of [-1, 1, -V, V]) { const p = o + d; if (lago[p] && !visto[p]) { visto[p] = 1; q[b++] = p } } } if (b < 150 && !borde) for (let i = 0; i < b; i++) lago[q[i]] = 0 }
    if (cub < nl * .5) { /* el relieve no trae el lago plano: se usa la forma gruesa, redondeada */
      const B = new Float32Array(nx * ny); for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const k = j * nx + i; B[k] = (G.L[k] * 4 + (G.L[k - 1] + G.L[k + 1] + G.L[k - nx] + G.L[k + nx]) * 2 + G.L[k - nx - 1] + G.L[k - nx + 1] + G.L[k + nx - 1] + G.L[k + nx + 1]) / 16 }
      for (let j = 0, o = 0; j < V; j++) { const v = Math.max(0, (90 - lat[j]) * 240 - .5 - gy), b = Math.min(ny - 2, Math.floor(v)), fy = v - b; for (let i = 0; i < V; i++, o++) { const u = Math.max(0, gX + i * pX - .5 - gx), a = Math.min(nx - 2, Math.floor(u)), fx = u - a, k = b * nx + a; lago[o] = !agua[o] && (B[k] * (1 - fx) + B[k + 1] * fx) * (1 - fy) + (B[k + nx] * (1 - fx) + B[k + nx + 1] * fx) * fy > .5 ? 1 : 0 } }
    }
  }

  /* El relieve fino mide techos y copas de árboles; ETOPO 2022 es de suelo limpio. En tierras bajas se toma de ETOPO la altura
     media de cada celda de 450 m y del fino solo el detalle, así la inundación calza con la que se ve de lejos. */
  {
    const ng = nx * ny, su = new Float64Array(ng), tn = new Int32Array(ng), tt = new Int32Array(ng), lo = new Float32Array(ng).fill(1e9), hi = new Float32Array(ng).fill(-1e9), D = new Float32Array(ng), W = new Float32Array(ng), ss = (a, b, v) => { const u = Math.min(1, Math.max(0, (v - a) / (b - a))); return u * u * (3 - 2 * u) };
    for (let o = 0; o < n; o++) { const g = cer[o]; tt[g]++; if (agua[o] || lago[o]) continue; const v = h[o]; su[g] += v; tn[g]++; if (v < lo[g]) lo[g] = v; if (v > hi[g]) hi[g] = v }
    for (let g = 0; g < ng; g++) if (tn[g] && tn[g] >= tt[g] * .85 && G.F[g] >= 0 && !G.L[g]) { const p = (1 - ss(60, 200, G.Z[g])) * (1 - ss(25, 80, hi[g] - lo[g])); if (p > 0) { W[g] = p; D[g] = Math.max(-30, Math.min(12, G.Z[g] + .5 - su[g] / tn[g])) } }
    const A = new Float32Array(ng); let hay = false;
    for (let j = 0, g = 0; j < ny; j++) for (let i = 0; i < nx; i++, g++) { let a = 0, b = 0; for (let y = Math.max(0, j - 2); y <= Math.min(ny - 1, j + 2); y++) for (let x = Math.max(0, i - 2); x <= Math.min(nx - 1, i + 2); x++) { const q = y * nx + x, w = W[q] && (4 - Math.abs(x - i) - Math.abs(y - j) + .5); if (w > 0) { a += w * D[q] * W[q]; b += w } } if (b) { A[g] = a / b; if (A[g]) hay = true } }
    if (hay) for (let j = 0, o = 0; j < V; j++) { const v = Math.max(0, (90 - lat[j]) * 240 - .5 - gy), b = Math.min(ny - 2, Math.floor(v)), fy = v - b; for (let i = 0; i < V; i++, o++) if (!agua[o]) { const u = Math.max(0, gX + i * pX - .5 - gx), a = Math.min(nx - 2, Math.floor(u)), fx = u - a, k = b * nx + a; h[o] += (A[k] * (1 - fx) + A[k + 1] * fx) * (1 - fy) + (A[k + nx] * (1 - fx) + A[k + nx + 1] * fx) * fy } }
  }

  /* alturas: en el mar, la batimetría propia interpolada; en tierra, el relieve fino con las zonas planas alisadas */
  const r = zz > 10 ? 2 : zz > 9 ? 1 : 0;
  if (r) { const s = suaviza(h, agua, r), d = r + 1, t = new Float32Array(h); for (let j = 0, o = 0; j < V; j++) for (let i = 0; i < V; i++, o++) { if (agua[o] || lago[o]) continue; const xa = i < d ? o : o - d, xb = i >= V - d ? o : o + d, ya = j < d ? o : o - d * V, yb = j >= V - d ? o : o + d * V, g = Math.max(Math.abs(s[xb] - s[xa]), Math.abs(s[yb] - s[ya])), u = Math.min(1, Math.max(0, (g - 2) / 9)), w = u * u * (3 - 2 * u); t[o] = s[o] + (h[o] - s[o]) * w } h.set(t) }
  for (let j = 0, o = 0; j < V; j++) { const v = Math.max(0, (90 - lat[j]) * 240 - .5 - gy), b = Math.min(ny - 2, Math.floor(v)), fy = v - b; for (let i = 0; i < V; i++, o++) if (agua[o] || h[o] < -12000) { const u = Math.max(0, gX + i * pX - .5 - gx), a = Math.min(nx - 2, Math.floor(u)), fx = u - a, k = b * nx + a, z = (G.Z[k] * (1 - fx) + G.Z[k + 1] * fx) * (1 - fy) + (G.Z[k + nx] * (1 - fx) + G.Z[k + nx + 1] * fx) * fy; h[o] = agua[o] ? Math.min(-1, z) : z } }

  /* cota de inundación: el paso más bajo desde el mar; en el borde manda el modelo mundial */
  const c = new Int16Array(n), f = new Int16Array(n).fill(32767), sig = new Int32Array(n), cab = new Int32Array(4096).fill(-1); for (let o = 0; o < n; o++) c[o] = cod(h[o]);
  const pon = (o, v) => { f[o] = v; sig[o] = cab[v]; cab[v] = o }, vec = (o, fn) => { const x = o % V, y = (o - x) / V; for (let b = y ? -1 : 0; b <= (y < V - 1 ? 1 : 0); b++) for (let a = x ? -1 : 0; a <= (x < V - 1 ? 1 : 0); a++) if (a || b) fn(o + b * V + a) };
  for (let o = 0; o < n; o++) if (agua[o]) f[o] = c[o];
  for (let o = 0; o < n; o++) if (agua[o]) { const x = o % V, y = (o - x) / V; if (x && x < V - 1 && y && y < V - 1 && agua[o - 1] && agua[o + 1] && agua[o - V] && agua[o + V] && agua[o - V - 1] && agua[o - V + 1] && agua[o + V - 1] && agua[o + V + 1]) continue; vec(o, p => { if (f[p] === 32767) pon(p, Math.max(0, c[p])) }) }
  const borde = o => { if (f[o] !== 32767) return; let v = Math.max(0, c[o]); const g = cer[o]; if (G.F[g] - G.C[g] >= 2 && G.F[g] > v) v = G.F[g]; pon(o, v) }; for (let i = 0; i < V; i++) { borde(i); borde(n - V + i); borde(i * V); borde(i * V + V - 1) }
  for (let k = 0; k < 4096; k++) while (cab[k] >= 0) { const o = cab[k]; cab[k] = sig[o]; vec(o, p => { if (f[p] === 32767) pon(p, Math.max(k, c[p])) }) }

  /* sombreado desde las alturas sin redondear */
  const w = N + 2, z = new Int16Array(w * w), F = new Int16Array(w * w), s = new Uint8Array(w * w);
  for (let j = 0, p = 0; j < w; j++) { const tex = 40075017 * Math.cos(lat[j + M - 1] * R) / T, ex = .42 * Math.pow(tex / 463, .35) / tex / 2; for (let i = 0; i < w; i++, p++) {
    const o = (j + M - 1) * V + i + M - 1, k = agua[o] ? 4 * ex : 9 * ex, gx = (h[o + 1] - h[o - 1]) * k, gy = (h[o + V] - h[o - V]) * k, l = (.55 * gx + .6 * gy + .75) / .7637 / Math.sqrt(1 + gx * gx + gy * gy);
    z[p] = c[o]; F[p] = f[o]; s[p] = Math.max(0, Math.min(254, l * 128)) & 254 | lago[o] } }
  if (!gl) return { w, h: w, z, f: F, s };
  const t = new Uint8Array(w * w * 4); for (let i = 0, j = 0; i < w * w; i++, j += 4) { const a = z[i] + 2048, d = Math.min(2047, F[i] - z[i]); t[j] = a & 255; t[j + 1] = a >> 8 | d >> 8 << 4 | (s[i] & 1) << 7; t[j + 2] = d & 255; t[j + 3] = s[i] } return { w, h: w, t };
}

onmessage = async ({ data: d }) => {
  if (d.finos) { finos = new Set(d.finos); indice = d.indice; return }
  try { const r = await mosaico(d.zz, d.x, d.y, d.gl); postMessage({ id: d.id, ...r }, (r.t ? [r.t] : [r.z, r.f, r.s]).map(a => a.buffer)) } catch (e) { postMessage({ id: d.id, error: String(e) }) }
};

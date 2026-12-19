/* Motor de dibujo sin GPU. Guarda por píxel altura, cota de inundación y sombra; al mover el nivel solo recolorea. */
function MotorCPU(lienzo, { YM, cod, met, listo }) {
  const ctx = lienzo.getContext('2d', { alpha: false }), R = Math.PI / 180, aux = document.createElement('canvas'), cAux = aux.getContext('2d', { alpha: false });

  /* Decodifica en segundo plano: rgb -> altura, cota de inundación y sombreado con marca de lago. */
  const tarea = () => {
    const met = c => Math.abs(c) <= 400 ? c : Math.sign(c) * 400 * Math.exp((Math.abs(c) - 400) / 400), M = new Float32Array(4096).map((_, i) => met(i - 2048));
    onmessage = async ({ data: { id, buf, geo } }) => {
      try {
        const blob = new Blob([buf]); let bm; try { bm = await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }) } catch { bm = await createImageBitmap(blob) }
        const w = bm.width, h = bm.height, c = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true }); c.drawImage(bm, 0, 0);
        const d = c.getImageData(0, 0, w, h).data, n = w * h;
        if (!geo) { const s = new Uint8Array(n), g = new Uint8Array(n), b = new Uint8Array(n); for (let i = 0; i < n; i++) { s[i] = d[i * 4]; g[i] = d[i * 4 + 1]; b[i] = d[i * 4 + 2] } postMessage({ id, w, h, s, g, b }, [s.buffer, g.buffer, b.buffer]); return }
        const z = new Int16Array(n), f = new Int16Array(n), s = new Uint8Array(n);
        for (let i = 0, j = 0; i < n; i++, j += 4) { const g = d[j + 1]; z[i] = d[j] + (g & 15) * 256 - 2048; f[i] = z[i] + (g >> 4 & 7) * 256 + d[j + 2] }
        const ex = (geo.texel < 1850 ? .42 : Math.pow(geo.texel / 1850, .55)) / geo.texel / 2;
        for (let y = 0; y < h; y++) {
          const la = geo.la0 - (y + .5 - geo.m) / (h - 2 * geo.m) * geo.alto, ix = 1 / Math.max(.15, Math.cos(la * Math.PI / 180)), a = y ? -w : 0, b = y < h - 1 ? w : 0;
          for (let x = 0, i = y * w; x < w; x++, i++) {
            if (z[i] === -2048) continue;
            const iz = x ? i - 1 : geo.m ? i : i + w - 1, de = x < w - 1 ? i + 1 : geo.m ? i : i - w + 1, k = f[i] < 0 ? 4 * ex : 9 * ex;
            const v = q => M[(z[q] === -2048 ? z[i] : z[q]) + 2048], gx = (v(de) - v(iz)) * ix * k, gy = (v(i + b) - v(i + a)) * k, l = (.55 * gx + .6 * gy + .75) / .7637 / Math.sqrt(1 + gx * gx + gy * gy);
            s[i] = Math.max(0, Math.min(254, l * 128)) & 254 | d[i * 4 + 1] >> 7;
          }
        }
        postMessage({ id, w, h, z, f, s }, [z.buffer, f.buffer, s.buffer]);
      } catch (e) { postMessage({ id, error: String(e) }) }
    };
  };
  const url = URL.createObjectURL(new Blob([`(${tarea})()`], { type: 'text/javascript' })), obreros = [0, 1, 2].map(() => new Worker(url)), espera = new Map(); let sig = 0;
  for (const o of obreros) o.onmessage = ({ data }) => { const [ok, mal] = espera.get(data.id); espera.delete(data.id); data.error ? mal(Error(data.error)) : ok(data) };
  const decodifica = (buf, geo) => new Promise((ok, mal) => { const id = ++sig; espera.set(id, [ok, mal]); obreros[id % 3].postMessage({ id, buf, geo }, [buf]) });

  /* Las cotas se interpolan en escala comprimida para que los acantilados no corran la costa. */
  const gc = v => Math.sign(v) * Math.log1p(Math.abs(v) / 4), G = new Float32Array(4096).map((_, i) => gc(i - 2047.5));
  let hielo = null, h21 = null, ir, ig, ib, hay21 = false, mon = null, mv, mc, hayMon = false, pl = 0, filo = 8, n = 0, gw = 0, gh = 0, fg, zg, sg, hg, img, pix, mq = null, claveM = '', lz = null, clave = '', ult = 0, reloj = 0, tintas = '', T;
  const reserva = (w, h) => { if (gw === w && gh === h) return; gw = w; gh = h; n = w * h; fg = new Float32Array(n); zg = new Int16Array(n); sg = new Uint8Array(n); hg = new Uint8Array(n); ir = new Float32Array(n); ig = new Uint8Array(n); ib = new Uint8Array(n); mv = new Uint8Array(n); mc = new Uint8Array(n); img = new ImageData(w, h); pix = new Uint32Array(img.data.buffer) };

  /* columnas de una imagen mundial de ancho W que toca cada píxel: izquierda, derecha y fracción */
  const columnas = (w, cx, esc, W) => { const a = new Int32Array(w), b = new Int32Array(w), f = new Float32Array(w); for (let i = 0; i < w; i++) { let u = cx + (i + .5 - w / 2) / esc; u = (u - Math.floor(u)) * W - .5; if (u < 0) u += W; a[i] = u; f[i] = u - a[i]; b[i] = (a[i] + 1) % W } return [a, b, f] };
  function muestrea(lista, cx, cy, esc, fino, sinG, sinA, glaciar) {
    const w = gw, h = gh, col = new Int32Array(w), co2 = new Int32Array(w), cf = new Float32Array(w), fila = new Float64Array(h), filaM = new Float64Array(h);
    for (let j = 0; j < h; j++) fila[j] = 90 - 1.25 * Math.atan(Math.sinh(.8 * (YM - (cy + (j + .5 - h / 2) / esc) * 2 * Math.PI))) / R;
    for (let j = 0; j < h; j++) filaM[j] = (1 - Math.asinh(Math.tan(Math.max(-85, Math.min(85, 90 - fila[j])) * R)) / Math.PI) / 2;
    for (const { t, xr, c, f } of lista) {
      const m = t.l ? 1 : 0, iw = t.w - 2 * m, ih = t.h - 2 * m, i0 = Math.max(0, Math.ceil((xr / c - cx) * esc + w / 2 - .5)), i1 = Math.min(w, Math.ceil(((xr + 1) / c - cx) * esc + w / 2 - .5));
      for (let i = i0; i < i1; i++) { const u = ((cx + (i + .5 - w / 2) / esc) * c - xr) * iw + m - (fino ? .5 : 0), b = Math.floor(u); cf[i] = u - b; col[i] = m ? Math.min(t.w - 1, Math.max(0, b)) : (b + t.w) % t.w; co2[i] = m ? Math.min(t.w - 1, Math.max(0, b + 1)) : (b + 1 + t.w) % t.w }
      const { z, f: F, s } = t;
      for (let j = 0; j < h; j++) {
        const v = (t.l > 18 ? filaM[j] : fila[j] / 180) * f - t.y; if (v < 0 || v >= 1) continue;
        const q = v * ih + m - (fino ? .5 : 0), b = Math.floor(q), fy = q - b, A = Math.min(t.h - 1, Math.max(0, b)) * t.w, B = Math.min(t.h - 1, Math.max(0, b + 1)) * t.w;
        let o = j * w + i0;
        if (!fino) for (let i = i0; i < i1; i++, o++) { const k = A + col[i]; if (z[k] === -2048) continue; fg[o] = G[F[k] + 2048]; zg[o] = z[k]; sg[o] = s[k] }
        else for (let i = i0; i < i1; i++, o++) {
          const k = A + col[i], l = A + co2[i], p = B + col[i], r = B + co2[i]; if (z[k] === -2048 || z[l] === -2048 || z[p] === -2048 || z[r] === -2048) continue;
          const fx = cf[i], a1 = (1 - fx) * (1 - fy), a2 = fx * (1 - fy), a3 = (1 - fx) * fy, a4 = fx * fy;
          fg[o] = G[F[k] + 2048] * a1 + G[F[l] + 2048] * a2 + G[F[p] + 2048] * a3 + G[F[r] + 2048] * a4;
          zg[o] = z[k] * a1 + z[l] * a2 + z[p] * a3 + z[r] * a4; const la = (s[k] & 1) * a1 + (s[l] & 1) * a2 + (s[p] & 1) * a3 + (s[r] & 1) * a4;
          sg[o] = s[k] * a1 + s[l] * a2 + s[p] * a3 + s[r] * a4 & 254 | (la > .5 ? 1 : 0);
        }
      }
    }
    /* hielos de la última glaciación: nivel al que desaparecen, sombra y cobertura en el máximo */
    hay21 = false;
    if (h21 && glaciar) {
      const { w: W, h: H, s: S, g: Gg, b: Bb } = h21, filas = h21.filas ??= Uint8Array.from({ length: H }, (_, y) => { for (let i = y * W, f = i + W; i < f; i++) if (S[i] || Bb[i]) return 1; return 0 }); ir.fill(0); ib.fill(0);
      const [ca, cb, cf] = columnas(w, cx, esc, W);
      for (let j = 0; j < h; j++) {
        const q = Math.max(0, Math.min(H - 1.001, fila[j] / 180 * H - .5)), b = Math.floor(q), fy = q - b, A = b * W, B = A + W; if (!filas[b] && !filas[b + 1]) continue; hay21 = true; let o = j * w;
        if (!fino) { const C = fy > .5 ? B : A; for (let i = 0; i < w; i++, o++) { const p = C + (cf[i] > .5 ? cb[i] : ca[i]); if (S[p] | Bb[p]) { ir[o] = S[p]; ig[o] = Gg[p]; ib[o] = Bb[p] } } continue }
        for (let i = 0; i < w; i++, o++) { const a = ca[i], c = cb[i], fx = cf[i], p = A + a, r = A + c, s = B + a, t = B + c; if (!(S[p] | S[r] | S[s] | S[t])) continue;
          const k1 = (1 - fx) * (1 - fy), k2 = fx * (1 - fy), k3 = (1 - fx) * fy, k4 = fx * fy; ir[o] = S[p] * k1 + S[r] * k2 + S[s] * k3 + S[t] * k4; ig[o] = Gg[p] * k1 + Gg[r] * k2 + Gg[s] * k3 + Gg[t] * k4; ib[o] = Bb[p] * k1 + Bb[r] * k2 + Bb[s] * k3 + Bb[t] * k4 }
      }
    }
    /* glaciares de montaña de entonces: de cerca, las baldosas de 1,8 km; de lejos, su promedio */
    hayMon = false;
    if (mon && glaciar) {
      const { W, H, t: T, w: tw, k: K, slot, a: At, aw, lo, lw, lh, filas } = mon, e1 = esc * (fino ? 1 : 2), [ca, cb, cf] = columnas(w, cx, esc, lw), tc = new Int32Array(w), xc = new Float32Array(w); pl = Math.min(1, Math.max(0, Math.log2(10800 / e1))); if (!fino) pl = Math.round(pl); filo = Math.min(128, Math.max(4, 128 * W / esc)); mv.fill(0); mc.fill(0);
      for (let i = 0; i < w; i++) { let u = cx + (i + .5 - w / 2) / esc; u -= Math.floor(u); tc[i] = Math.min(tw - 1, Math.floor(u * tw)); xc[i] = u * W - .5 - tc[i] * T }
      for (let j = 0; j < h; j++) {
        const fy0 = fila[j] / 180, ty = Math.min(mon.h - 1, Math.max(0, Math.floor(fy0 * mon.h))); if (!filas[ty]) continue; hayMon = true;
        if (pl < 1) { const y = fy0 * H - .5 - ty * T, yb = Math.floor(y), fy = y - yb, yn = Math.round(y);
          for (let i = 0, o = j * w; i < w; i++, o++) { const q = slot[ty * tw + tc[i]]; if (q < 0) continue; const x = xc[i], b0 = Math.floor(q / K) * (T + 2) + 1, c0 = q % K * (T + 2) + 1; if (!fino) { mv[o] = At[(b0 + yn) * aw + c0 + Math.round(x)]; continue }
            const xb = Math.floor(x), fx = x - xb, p = (b0 + yb) * aw + c0 + xb; mv[o] = (At[p] * (1 - fx) + At[p + 1] * fx) * (1 - fy) + (At[p + aw] * (1 - fx) + At[p + aw + 1] * fx) * fy + .5 } }
        if (pl > 0) { const y = Math.max(0, Math.min(lh - 1.001, fy0 * lh - .5)), yb = Math.floor(y), fy = y - yb, A = yb * lw, B = A + lw; let o = j * w;
          if (!fino) { const C = fy > .5 ? B : A; for (let i = 0; i < w; i++, o++) mc[o] = lo[C + (cf[i] > .5 ? cb[i] : ca[i])] }
          else for (let i = 0; i < w; i++, o++) { const p = A + ca[i], q = A + cb[i], r = B + ca[i], t = B + cb[i]; if (!(lo[p] | lo[q] | lo[r] | lo[t])) continue; const fx = cf[i]; mc[o] = (lo[p] * (1 - fx) + lo[q] * fx) * (1 - fy) + (lo[r] * (1 - fx) + lo[t] * fx) * fy } }
      }
    }
    if (!hielo || sinA) { hg.fill(0); return }
    const { w: W, h: H } = hielo, S = sinG ? hielo.s : hielo.t ??= hielo.s.map((v, i) => Math.min(255, v + hielo.g[i]));
    const [ha, hb, hf] = columnas(w, cx, esc, W);
    for (let j = 0, o = 0; j < h; j++) {
      const q = Math.max(0, Math.min(H - 1.001, fila[j] / 180 * H - .5)), b = Math.floor(q), fy = q - b, A = b * W, B = A + W;
      for (let i = 0; i < w; i++, o++) { const a = ha[i], c = hb[i], fx = hf[i]; hg[o] = (S[A + a] * (1 - fx) + S[A + c] * fx) * (1 - fy) + (S[B + a] * (1 - fx) + S[B + c] * fx) * fy }
    }
  }

  const ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t) }, mz = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
  const rampa = (v, c, s) => { let k = c[0]; s.forEach((b, i) => k = mz(k, c[i + 1], ss(i ? s[i - 1] : 0, b, v))); return k };
  const MAR = [[.60, .83, .87], [.34, .67, .80], [.15, .45, .67], [.07, .29, .50], [.03, .14, .29]], TIE = [[.66, .75, .55], [.83, .81, .62], [.80, .68, .46], [.62, .47, .35], [.95, .94, .93]];
  /* con los hielos a la vista, las grandes alturas van en pardo: así lo blanco es solo hielo */
  function tinta(L, gla) {
    const TI = [...TIE.slice(0, 4), mz(TIE[4], [.72, .60, .48], gla ? Math.min(1, -L / 30) : 0)];
    const t = [0, 1, 2, 3].map(() => new Uint8Array(4096 * 3)), pon = (a, i, k) => { for (let j = 0; j < 3; j++) a[i * 3 + j] = k[j] * 255 };
    for (let i = 300; i < 3700; i++) { const h = met(i - 2048), p = Math.max(0, L - h); pon(t[0], i, rampa(p, MAR, [60, 900, 4200, 7500])); pon(t[1], i, rampa(h, TI, [350, 1200, 2800, 5600])); pon(t[2], i, mz([.96, .36, .25], [.60, .10, .16], ss(0, 130, p))); pon(t[3], i, mz([.97, .87, .60], [.80, .60, .30], ss(0, 1, Math.log1p(Math.max(0, -h)) / 9))) }
    return t;
  }
  const lim = (a, b) => v => Math.min(b, Math.max(a, v)), sT = new Uint8Array(256).map((_, i) => lim(58, 164)(i)), sA = new Uint8Array(256).map((_, i) => 128 + (lim(77, 173)(i) - 128) * .5);
  function colorea(L, marca, sinLago, glaciar) {
    const k = `${L}${glaciar}`; if (k !== tintas) { T = tinta(L, glaciar); tintas = k }
    const [mar, tie, roj, are] = T, gl = gc(cod(L)), w = gw, otra = Math.abs(L) > .5, kl = sinLago ? 0 : 1, c21 = 60 + 1.5 * (120 + L), max21 = L < -119.5, cob = hay21 && L < 0 ? o => { if (max21) return ib[o] / 255; const t = (ir[o] - c21 + 1) / 2; return t <= 0 ? 0 : t >= 1 ? 1 : t } : null, um = 128 + 127 * (120 + Math.max(-120, L)) / 72, conM = hayMon && um < 254.5, resto = pl * (255 - um) / 127 / 190, nit = 1 - pl, arr = new Uint8Array(w); let o = 0, izq = 0;
    for (let j = 0; j < gh; j++) for (let i = 0; i < w; i++, o++) {
      const f = fg[o], moj = f < gl, hoy = f < 0, lago = sg[o] & kl, c = (zg[o] + 2048) * 3; let e0 = 0, r, g, b, s, a = moj ? marca && !hoy && !lago ? roj : mar : marca && hoy ? are : tie;
      if (!moj && lago) { r = 74; g = 150; b = 196; s = 128 }
      else { r = a[c]; g = a[c + 1]; b = a[c + 2]; s = moj ? sA[sg[o]] : sT[sg[o]]; if (a === tie) { const y = hg[o]; if (y > 76) { const e = e0 = y > 153 ? 1 : (y - 76) / 77; r += (244 - r) * e; g += (249 - g) * e; b += (251 - b) * e } } }
      const m = mq ? mq[o] & 0xffffff : 0;
      if (m) { const ag = (m & 255) / 255, ur = (m >> 8 & 255) / 255, ed = (m >> 16) / 255;
        if (moj) { if (a === roj) { const e = 1 - .16 * ur - .2 * ed; r = r * e + (mar[c] - r * e) * ag; g = g * e + (mar[c + 1] - g * e) * ag; b = b * e + (mar[c + 2] - b * e) * ag } }
        else { let e = ur * .62; r += (204 - r) * e; g += (186 - g) * e; b += (184 - b) * e; s += (128 - s) * ur * .35; e = ed * .75; r += (158 - r) * e; g += (138 - g) * e; b += (135 - b) * e; s += (128 - s) * e; r += (74 - r) * ag; g += (150 - g) * ag; b += (196 - b) * ag; s += (128 - s) * ag } }
      r = r * s >> 7; g = g * s >> 7; b = b * s >> 7;
      if (i && j) { const p = fg[o - 1], q = fg[o - w];
        if (p < gl !== moj || q < gl !== moj) { r = r * .4 + 8; g = g * .4 + 26; b = b * .4 + 40 }
        else if (otra && (p < 0 !== hoy || q < 0 !== hoy)) { r = r * .35 + 166; g = g * .35 + 166; b = b * .35 + 166 } }
      if (conM && (mv[o] || mc[o])) { const v = mv[o], t = (v - um) / filo + .5, q = (t <= 0 ? 0 : t >= 1 ? 1 : t) * nit + Math.min(190, mc[o]) * resto;
        if (q > 0) { const e = q * .93 * (1 - e0), k = 128 + (s - 128) * .42; r += (Math.min(255, 238 * k >> 7) - r) * e; g += (Math.min(255, 245 * k >> 7) - g) * e; b += (Math.min(255, 250 * k >> 7) - b) * e }
        if (nit > .5 && i && j && (v > um !== mv[o - 1] > um || v > um !== mv[o - w] > um)) { r = r * .6 + 29; g = g * .6 + 52; b = b * .6 + 70 } }
      if (cob) { const hay = ir[o] || ib[o], q = hay ? cob(o) : 0, d = q > .5 ? 1 : 0;
        if (q > 0) { const e = q * .9 * (1 - e0), k = 128 + (ig[o] - 128) * .5; r += (Math.min(255, 228 * k >> 7) - r) * e; g += (Math.min(255, 240 * k >> 7) - g) * e; b += (Math.min(255, 248 * k >> 7) - b) * e }
        if (hay && i && j && (d !== izq || d !== arr[i])) { r = r * .35 + 46; g = g * .35 + 84; b = b * .35 + 112 } izq = arr[i] = d }
      pix[o] = 0xff000000 | (b > 255 ? 255 : b) << 16 | (g > 255 ? 255 : g) << 8 | (r > 255 ? 255 : r);
    }
  }

  return {
    decodifica, pon: h => { hielo = h; clave = '' }, pon21: (h, m) => { h21 = h; mon = m; clave = '' }, mueve: () => { ult = performance.now() },
    pinta(lista, { cx, cy, esc, L, marca, w, h, sinG, sinA, det, caja, sinLago, glaciar }) {
      const vivo = performance.now() - ult < 130, e = vivo ? 2 : 1; clearTimeout(reloj); if (vivo) reloj = setTimeout(listo, 150);
      const k = [cx, cy, esc, w, h, e, sinG, sinA, glaciar, lista.map(t => t.t.id + t.xr)].join(); reserva(Math.ceil(w / e), Math.ceil(h / e));
      if (k !== clave) { muestrea(lista, cx, cy, esc / e, !vivo, sinG, sinA, glaciar); clave = k }
      const km = det ? [caja, gw, gh, det.n].join() : ''; if (km !== claveM) { claveM = km; mq = null;
        if (det) { if (!lz || lz.canvas.width !== gw || lz.canvas.height !== gh) lz = Object.assign(document.createElement('canvas'), { width: gw, height: gh }).getContext('2d', { alpha: false, willReadFrequently: true }); lz.fillStyle = '#000'; lz.fillRect(0, 0, gw, gh); lz.drawImage(det.mk, ...caja.map(v => v / e)); mq = new Uint32Array(lz.getImageData(0, 0, gw, gh).data.buffer) } }
      colorea(L, marca, sinLago, glaciar);
      if (e === 1) ctx.putImageData(img, 0, 0); else { if (aux.width !== gw || aux.height !== gh) { aux.width = gw; aux.height = gh } cAux.putImageData(img, 0, 0); ctx.drawImage(aux, 0, 0, gw * e, gh * e) }
    }
  };
}

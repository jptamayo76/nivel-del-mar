/* Textos de la interfaz en español e inglés. Los del HTML llevan data-t (texto), data-ta (aria-label) o data-tp (placeholder) con la clave;
   los párrafos del pie están en los dos idiomas y la hoja de estilo muestra el que corresponde a <html lang>.
   Los nombres en inglés de países, ciudades y ríos están en en.json. Los números llegan aquí ya con el formato del idioma. */
const IDIOMA = (() => {
  const TX = {
    es: {
      loc: 'es-CL', titulo: 'Nivel del mar', regla: 'Nivel del mar respecto de hoy, en metros', mapa: 'Mapa mundial', buscar: 'Buscar ciudad o país', acercar: 'Acercar', alejar: 'Alejar', mundo: 'Ver el mundo completo', bajar: 'Bajar el nivel', subir: 'Subir el nivel', metros: 'Metros respecto de hoy', cerrar: 'Cerrar',
      cargando: 'Cargando el relieve del planeta', falla: 'No se pudo cargar el relieve. Recarga la página para reintentar.', paises: 'Países con más gente en zona inundada', hielos: 'Mostrar los hielos de la última glaciación', derretir: 'Derretir los hielos de hoy: Groenlandia desde +7\u00a0m y la Antártida desde +66\u00a0m', resaltar: 'Resaltar lo que cambia respecto de hoy',
      hoy: 'Hoy', valor: n => `${n} metros respecto de hoy`, esc: { '-120': 'Última glaciación, hace unos 21.000 años', 0: 'Hoy', 1: 'Escenario de altas emisiones a 2100', 7: 'Groenlandia sin hielo', 66: 'Todo el hielo del planeta derretido' },
      /* panel */
      pc: n => `${n} %`, mkm: 'millones de km²', mper: 'millones de personas', per: 'personas', mill: n => `${n} mill.`,
      asi: 'Así está hoy. Mueve la regla para subir o bajar el agua, o toca el mapa para ver la altura de un lugar.',
      sube: n => `El mar sube ${n} m. En rojo, la tierra que queda bajo el agua.`, sinHielo: (dos, a) => ` ${dos ? 'Groenlandia y la Antártida se ven' : 'Groenlandia se ve'} sin hielo: otros ${a} pasan a ser mar, porque su roca ya está bajo el nivel de hoy.`,
      inunda: (u, p) => `${u} de tierra inundada, el ${p} de la actual`, viven: (u, p) => `${u} viven hoy ahí, el ${p} del mundo`,
      baja: n => `El mar baja ${n} m. En color arena, el fondo marino que queda al aire.`, maximo: a => ` En blanco, los hielos en el máximo de la última glaciación: unos ${a} millones de km², contra 15 de hoy.`, deshielo: a => ` En blanco, el hielo que quedaba cuando el mar estaba a este nivel, durante el deshielo: unos ${a} millones de km².`,
      emerge: (u, p) => `${u} de fondo marino emergen, el ${p} del océano`, bajoHielo: a => `; ${a} estaban bajo el hielo`, masTierra: 'de superficie terrestre respecto de hoy',
      ciudades: 'Grandes ciudades alcanzadas', ninguna: 'Ninguna ciudad grande alcanzada', otras: n => `y otras ${n} ciudades del mapa`, nota: 'Dónde se nota más',
      /* punto tocado */
      este: 'E', oeste: 'O', fondo: n => `Fondo marino a ${n} m de profundidad`, agua: n => `Con este nivel: ${n} m bajo el agua`, sale: n => `Con este nivel: emerge ${n} m`, lago: 'Lago', sobre: n => `${n} m sobre el mar de hoy`, seco: n => `${n} m bajo el mar de hoy, en seco`, unido: 'Con este nivel: unido al océano', llega: n => `El mar llega al pasar de +${n}\u00a0m`,
      hielo: n => `Hielo a ${n} m sobre el mar de hoy`, quita: n => `En el mapa desaparece desde +${n}\u00a0m`, queda: 'Se mantiene: está desmarcada la opción de derretir los hielos', enMontana: max => max ? 'Bajo un glaciar de montaña' : 'Con este nivel, aún bajo un glaciar de montaña',
      enManto: (max, e) => (max ? 'Bajo el hielo' : 'Con este nivel, aún bajo el hielo') + (e ? `: ${max ? '' : 'en el máximo, '}unos ${e} m de espesor` : ''), roca: (n, bajo) => `Roca a ${n} m ${bajo ? 'bajo' : 'sobre'} el mar de hoy`, sin: b => `Sin el hielo. ${b}`,
      /* buscador y fuentes */
      pais: 'país', hab: n => `${n} hab.`, buscando: 'Buscando en todas las localidades…', nada: 'Sin resultados',
      calles: (a, b) => `Calles y ríos: © ${a}, por ${b}`, rios: 'Ríos: Natural Earth', fino: a => `Relieve de 30 m: ${a}`, noaa: 'Relieve: NOAA', sinRed: 'Sin conexión con OpenStreetMap', mas: 'cargando más detalle…',
      lugar: {
        beringia: 'Beringia', doggerland: 'Doggerland', sonda: 'Sondalandia', sahul: 'Sahul', patagonia: 'Plataforma patagónica', mancha: 'Canal de la Mancha', bering: 'Estrecho de Bering', persico: 'Golfo Pérsico',
        hNorteamerica: 'Hielo de Norteamérica', hEuropa: 'Hielo del norte de Europa', hPatagonia: 'Hielo de la Patagonia', hAlpes: 'Glaciares de los Alpes', hHimalaya: 'Glaciares del Himalaya y el Tíbet', hSiberia: 'Glaciares del este de Siberia',
        laurentino: 'Manto Laurentino', fenoescandinavo: 'Manto Fenoescandinavo', patagonico: 'Manto Patagónico', cordillerano: 'Manto Cordillerano', barents: 'Manto de Barents y Kara', innuitiano: 'Manto Innuitiano', britanico: 'Manto Británico-Irlandés',
        himalaya: 'Glaciares del Himalaya', alpes: 'Glaciares de los Alpes', verjoyansk: 'Glaciares de Verjoyansk', kamchatka: 'Glaciares de Kamchatka', koriakia: 'Glaciares de Koriakia', chukotka: 'Glaciares de Chukotka', putorana: 'Glaciares de Putorana', altai: 'Glaciares del Altái', baikal: 'Glaciares del Baikal', caucaso: 'Glaciares del Cáucaso', pirineos: 'Glaciares de los Pirineos', zelanda: 'Glaciares de Nueva Zelanda', karakorum: 'Glaciares del Karakórum'
      }
    },
    en: {
      loc: 'en-US', titulo: 'Sea level', regla: 'Sea level relative to today, in meters', mapa: 'World map', buscar: 'Search city or country', acercar: 'Zoom in', alejar: 'Zoom out', mundo: 'See the whole world', bajar: 'Lower the level', subir: 'Raise the level', metros: 'Meters relative to today', cerrar: 'Close',
      cargando: 'Loading the planet’s terrain', falla: 'The terrain could not be loaded. Reload the page to try again.', paises: 'Countries with the most people in flooded areas', hielos: 'Show the ice of the last ice age', derretir: 'Melt today’s ice: Greenland from +7\u00a0m and Antarctica from +66\u00a0m', resaltar: 'Highlight what changes compared with today',
      hoy: 'Today', valor: n => `${n} meters relative to today`, esc: { '-120': 'Last ice age, about 21,000 years ago', 0: 'Today', 1: 'High-emissions scenario for 2100', 7: 'Greenland without ice', 66: 'All the ice on Earth melted' },
      pc: n => `${n}%`, mkm: 'million km²', mper: 'million people', mil: 'billion people', per: 'people', mill: n => `${n}M`,
      asi: 'This is today. Move the ruler to raise or lower the water, or tap the map to see the height of a place.',
      sube: n => `The sea rises ${n} m. Land that ends up under water is shown in red.`, sinHielo: (dos, a) => ` ${dos ? 'Greenland and Antarctica are' : 'Greenland is'} shown without ice: another ${a} turn into sea, because the rock there is already below today’s level.`,
      inunda: (u, p) => `${u} of land flooded, ${p} of today’s total`, viven: (u, p) => `${u} live there today, ${p} of the world`,
      baja: n => `The sea drops ${n} m. Seabed left dry is shown in a sandy color.`, maximo: a => ` In white, the ice at the peak of the last ice age: about ${a} million km², compared with 15 today.`, deshielo: a => ` In white, the ice that was left when the sea stood at this level, during the thaw: about ${a} million km².`,
      emerge: (u, p) => `${u} of seabed emerge, ${p} of the ocean`, bajoHielo: a => `; ${a} were under the ice`, masTierra: 'land area compared with today',
      ciudades: 'Large cities reached', ninguna: 'No large city reached', otras: n => `and ${n} more cities on the map`, nota: 'Where it shows the most',
      este: 'E', oeste: 'W', fondo: n => `Seabed, ${n} m deep`, agua: n => `At this level: ${n} m under water`, sale: n => `At this level: ${n} m out of the water`, lago: 'Lake', sobre: n => `${n} m above today’s sea level`, seco: n => `${n} m below today’s sea level, dry`, unido: 'At this level: joined to the ocean', llega: n => `The sea gets here above +${n}\u00a0m`,
      hielo: n => `Ice, ${n} m above today’s sea level`, quita: n => `Removed from the map from +${n}\u00a0m`, queda: 'Kept: the option to melt the ice is turned off', enMontana: max => max ? 'Under a mountain glacier' : 'At this level, still under a mountain glacier',
      enManto: (max, e) => (max ? 'Under the ice' : 'At this level, still under the ice') + (e ? `: about ${e} m thick${max ? '' : ' at its peak'}` : ''), roca: (n, bajo) => `Rock, ${n} m ${bajo ? 'below' : 'above'} today’s sea level`, sin: b => `Without the ice. ${b}`,
      pais: 'country', hab: n => `pop. ${n}`, buscando: 'Searching every town…', nada: 'No results',
      calles: (a, b) => `Streets and rivers: © ${a}, via ${b}`, rios: 'Rivers: Natural Earth', fino: a => `30 m terrain: ${a}`, noaa: 'Terrain: NOAA', sinRed: 'No connection to OpenStreetMap', mas: 'loading more detail…',
      lugar: {
        beringia: 'Beringia', doggerland: 'Doggerland', sonda: 'Sundaland', sahul: 'Sahul', patagonia: 'Patagonian Shelf', mancha: 'English Channel', bering: 'Bering Strait', persico: 'Persian Gulf',
        hNorteamerica: 'North American ice', hEuropa: 'Northern European ice', hPatagonia: 'Patagonian ice', hAlpes: 'Alpine glaciers', hHimalaya: 'Himalayan and Tibetan glaciers', hSiberia: 'Eastern Siberian glaciers',
        laurentino: 'Laurentide Ice Sheet', fenoescandinavo: 'Fennoscandian Ice Sheet', patagonico: 'Patagonian Ice Sheet', cordillerano: 'Cordilleran Ice Sheet', barents: 'Barents–Kara Ice Sheet', innuitiano: 'Innuitian Ice Sheet', britanico: 'British–Irish Ice Sheet',
        himalaya: 'Himalayan glaciers', alpes: 'Alpine glaciers', verjoyansk: 'Verkhoyansk glaciers', kamchatka: 'Kamchatka glaciers', koriakia: 'Koryak glaciers', chukotka: 'Chukotka glaciers', putorana: 'Putorana glaciers', altai: 'Altai glaciers', baikal: 'Baikal glaciers', caucaso: 'Caucasus glaciers', pirineos: 'Pyrenean glaciers', zelanda: 'New Zealand glaciers', karakorum: 'Karakoram glaciers'
      }
    }
  };
  const CLAVE = 'nivel-mar-idioma', lee = k => { try { return localStorage.getItem(k) } catch { return null } }, guarda = v => { try { localStorage.setItem(CLAVE, v) } catch { } };
  /* 1) ?lang=  2) el elegido antes  3) quien ya usaba la página cuando solo existía en español  4) el del navegador */
  const url = new URLSearchParams(location.search).get('lang'), pref = () => (navigator.languages?.length ? navigator.languages : [navigator.language || 'es']).map(l => l.slice(0, 2).toLowerCase()).find(l => TX[l]) || 'en';
  let id = lee(CLAVE); if (!TX[id]) guarda(id = lee('nivel-mar') ? 'es' : pref()); if (TX[url]) id = url;
  const yo = {
    get id() { return id }, get T() { return TX[id] }, todos: Object.keys(TX),
    aplica() {
      const t = TX[id], d = document; d.documentElement.lang = id; d.title = t.titulo;
      for (const e of d.querySelectorAll('[data-t]')) e.textContent = t[e.dataset.t]; for (const e of d.querySelectorAll('[data-ta]')) e.setAttribute('aria-label', t[e.dataset.ta]); for (const e of d.querySelectorAll('[data-tp]')) e.placeholder = t[e.dataset.tp];
      for (const b of d.querySelectorAll('#idioma button')) b.setAttribute('aria-pressed', b.lang === id);
    },
    elige(v) { if (!TX[v] || v === id) return false; id = v; guarda(v); if (TX[url]) { const u = new URL(location.href); u.searchParams.set('lang', v); history.replaceState(null, '', u) } yo.aplica(); return true }
  };
  yo.aplica(); return yo;
})();

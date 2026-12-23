# Nivel del mar

Mapa mundial interactivo para subir o bajar el nivel del mar y ver qué tierra se inunda, qué fondo marino emerge y cuánta gente vive ahí.

**Abrir el mapa: https://jptamayo76.github.io/nivel-del-mar/**

*Interactive world map to raise or lower the sea level. The app is available in Spanish and English: [open it in English](https://jptamayo76.github.io/nivel-del-mar/?lang=en).*

- Nivel ajustable entre −11.000 y +8.900 m, con escenarios listos (última glaciación, 2100, Groenlandia sin hielo, todo el hielo derretido).
- La inundación avanza solo por donde el agua puede llegar desde el océano: una depresión protegida sigue seca hasta que el mar supera su borde.
- Relieve propio de unos 450 m por punto en costas y tierras bajas, 900 m en el resto de la tierra y 1,8 km en zonas polares y mar abierto.
- Al acercarse se carga además un relieve de unos 30 m con la costa de OpenStreetMap, entre 60° S y 80° N.
- De cerca se ven calles con su nombre, edificios, barrios y ríos con su ancho real, desde OpenStreetMap; al subir el mar se ve qué calles quedan bajo el agua. De lejos, los ríos principales del mundo.
- El hielo desaparece con el nivel: Groenlandia desde +7 m; la Antártida y los demás glaciares desde +66 m. En Groenlandia y la Antártida se ve la roca que hay debajo, incluida la que queda bajo el mar.
- Al bajar el mar aparecen los hielos de la última glaciación, desde los grandes mantos hasta los glaciares de los Alpes, el Himalaya o Siberia oriental (unos 43 millones de km² a −120 m, contra 15 de hoy), que retroceden a medida que el nivel vuelve al actual. Se pueden ocultar.
- Ambos comportamientos del hielo son opcionales: una casilla junto al nivel permite subir el mar sin derretir los hielos de hoy, o bajarlo sin mostrar los de la última glaciación.
- Unas 227.000 localidades con buscador; países y ciudades se encuentran por su nombre en español o en inglés.
- En español e inglés, con botón para cambiar sin recargar: textos, nombres del mapa y formato de los números.
- Funciona con WebGL2 y, si el navegador no lo tiene, con un motor propio en CPU.

## Estructura

- `docs/`: el sitio, estático y sin compilación. Es lo que sirve GitHub Pages.
- `preparacion/`: scripts en Python y C que generan los mosaicos y las capas a partir de los datos originales. Son los de trabajo, sin empaquetar.

Al cambiar un `.js` o `.json` hay que subir el número `?v=` al final de `docs/index.html`; si no, los navegadores pueden mezclar versiones durante unos minutos.

Para verlo en local: `python3 -m http.server -d docs 8000` y abrir http://localhost:8000.

### Idiomas

- `docs/idioma.js` tiene todos los textos de la interfaz en los dos idiomas. Los del HTML llevan la clave en `data-t`, `data-ta` (aria-label) o `data-tp` (placeholder); los párrafos del pie están escritos dos veces en `docs/index.html`, marcados con `lang`.
- El idioma se elige en este orden: `?lang=es` o `?lang=en` en la dirección, el último elegido con el botón y el del navegador (inglés si no es ninguno de los dos).
- `docs/en.json` trae los nombres en inglés de países, ciudades y ríos que cambian respecto del español, desde Natural Earth (`preparacion/x_ingles.py`). Guarda los países y ciudades por su posición en `docs/capas.json`: si ese archivo cambia, hay que volver a generarlo.
- Las calles, barrios y ríos de cerca usan el nombre de OpenStreetMap en el idioma elegido y, si no existe, el local.

### Ícono e imagen para compartir

`preparacion/y_ola.py` dibuja la ola como SVG: `docs/favicon.svg` y la escena que se convierte en `docs/ola.jpg` (1200×630), la imagen que muestran WhatsApp y otros al compartir el enlace. `favicon.ico` y `apple-touch-icon.png` salen del mismo ícono.

### Relieve de 30 m

`docs/fino.js` arma cada mosaico en el navegador, en un worker:

1. Descarga las alturas de Terrain Tiles, un servicio público en AWS. Si falla, el mapa sigue con su propio relieve.
2. Separa mar y tierra con `docs/costa/`: polígonos de agua de OpenStreetMap, más los ríos anchos y estuarios que ese archivo deja como tierra.
3. En tierras bajas ajusta la altura media de cada celda a la de ETOPO 2022, porque el relieve fino mide techos y copas de árboles.
4. Calcula desde qué nivel se inunda cada punto, con los bordes tomados del modelo mundial.

### Ríos, ciudades y calles

`docs/detalle.js` corre en otro worker y entrega al mapa dos imágenes por vista: una máscara de agua dulce, ciudad y edificios, que se mezcla con el relieve y la inundación, y otra con las calles.

- De lejos usa `docs/rios.json`, hecho con Natural Earth (`preparacion/t_rios.py`).
- De cerca descarga mosaicos vectoriales de [OpenFreeMap](https://openfreemap.org), un servicio público sin clave. Si falla, siguen los ríos propios y el mapa lo avisa abajo a la derecha.

El navegador de quien visita el mapa pide datos a OpenFreeMap, AWS y Google Fonts; no se envía nada más que la zona que se está mirando.

### Hielos de la última glaciación

`preparacion/u_hielo21.py` junta los márgenes y espesores regionales de PaleoMIST 1.0 en `docs/m/hielo21.webp` (R: nivel del mar al que desaparece el hielo; G: sombreado de su superficie; B: cobertura en el máximo) y `docs/m/espesor21.webp` (20 m por unidad). `preparacion/w_montana21.py` convierte los glaciares de montaña de GLACIMONTIS en un atlas de baldosas de 1,8 km por punto (`docs/m/montana21.webp` y `.json`). `v_cifras21.py` agrega las superficies a `docs/cifras.json`.

El máximo corresponde al paso de hace 20.000 años, el más cercano a los 21.000. Entre −120 m y 0, cada paso de 2.500 años se asocia a un nivel según el volumen de hielo del propio modelo y el margen se interpola entre pasos: es una aproximación, no una cronología. GLACIMONTIS no trae el retroceso de los glaciares de montaña: se supone gradual, de abajo hacia arriba, entre −120 y −48 m (hace unos 11.700 años).

## Limitaciones

Es un modelo geométrico con los continentes de hoy. No considera mareas, marejadas, erosión, hundimiento del terreno ni defensas costeras menores que la resolución del relieve. La roca bajo el hielo se muestra a su altura actual: sin ese peso subiría cientos de metros a lo largo de miles de años. Las cifras de superficie y población salen del modelo mundial, con celdas de 1,8 km. No sirve para decidir sobre un terreno en particular.

Los glaciares de montaña de la última glaciación muestran el mayor avance de cada macizo entre hace 57.000 y 14.000 años, que no fue simultáneo, y en el Himalaya, el Tíbet y Siberia su trazado es esquemático. El relieve bajo los hielos es el de hoy, sin el hundimiento que causaba su peso.

## Fuentes

- Relieve mundial y roca bajo el hielo: NOAA ETOPO 2022.
- Relieve de 30 m: [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/), con datos de SRTM, GMTED2010, ETOPO1, 3DEP y otros ([atribuciones](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)).
- Calles, edificios y ríos de cerca: © colaboradores de [OpenStreetMap](https://www.openstreetmap.org/copyright), ODbL, con mosaicos de [OpenFreeMap](https://openfreemap.org) y esquema © [OpenMapTiles](https://www.openmaptiles.org/).
- Línea de costa de cerca (`docs/costa/`): © colaboradores de [OpenStreetMap](https://www.openstreetmap.org/copyright), ODbL, vía osmdata.openstreetmap.de.
- Línea de costa mundial: GSHHG (Wessel y Smith), LGPL.
- Países, fronteras, ciudades principales y ríos del mundo: Natural Earth, dominio público.
- Localidades: GeoNames, CC BY 4.0.
- Hielos de la última glaciación: [PaleoMIST 1.0](https://doi.org/10.1594/PANGAEA.905800), Gowan y otros (2021), CC BY 4.0, adaptado.
- Glaciares de montaña de la última glaciación: [GLACIMONTIS](https://doi.org/10.5281/zenodo.15600659), Lima y otros (2026), CC BY 4.0, adaptado.
- Población: GHS-POP, Comisión Europea (JRC), CC BY 4.0.

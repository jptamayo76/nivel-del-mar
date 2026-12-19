# Nivel del mar

Mapa mundial interactivo para subir o bajar el nivel del mar y ver qué tierra se inunda, qué fondo marino emerge y cuánta gente vive ahí.

**Abrir el mapa: https://jptamayo76.github.io/nivel-del-mar/**

- Nivel ajustable entre −11.000 y +8.900 m, con escenarios listos (última glaciación, 2100, Groenlandia sin hielo, todo el hielo derretido).
- La inundación avanza solo por donde el agua puede llegar desde el océano: una depresión protegida sigue seca hasta que el mar supera su borde.
- Relieve propio de unos 450 m por punto en costas y tierras bajas, 900 m en el resto de la tierra y 1,8 km en zonas polares y mar abierto.
- Al acercarse se carga además un relieve de unos 30 m con la costa de OpenStreetMap, entre 60° S y 80° N.
- De cerca se ven calles con su nombre, edificios, barrios y ríos con su ancho real, desde OpenStreetMap; al subir el mar se ve qué calles quedan bajo el agua. De lejos, los ríos principales del mundo.
- El hielo desaparece con el nivel: Groenlandia desde +7 m; la Antártida y los demás glaciares desde +66 m. En Groenlandia y la Antártida se ve la roca que hay debajo, incluida la que queda bajo el mar.
- Unas 227.000 localidades con buscador.
- Funciona con WebGL2 y, si el navegador no lo tiene, con un motor propio en CPU.

## Estructura

- `docs/`: el sitio, estático y sin compilación. Es lo que sirve GitHub Pages.
- `preparacion/`: scripts en Python y C que generan los mosaicos y las capas a partir de los datos originales. Son los de trabajo, sin empaquetar.

Al cambiar un `.js` o `.json` hay que subir el número `?v=` al final de `docs/index.html`; si no, los navegadores pueden mezclar versiones durante unos minutos.

Para verlo en local: `python3 -m http.server -d docs 8000` y abrir http://localhost:8000.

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

## Limitaciones

Es un modelo geométrico con los continentes de hoy. No considera mareas, marejadas, erosión, hundimiento del terreno ni defensas costeras menores que la resolución del relieve. La roca bajo el hielo se muestra a su altura actual: sin ese peso subiría cientos de metros a lo largo de miles de años. Las cifras de superficie y población salen del modelo mundial, con celdas de 1,8 km. No sirve para decidir sobre un terreno en particular.

## Fuentes

- Relieve mundial y roca bajo el hielo: NOAA ETOPO 2022.
- Relieve de 30 m: [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/), con datos de SRTM, GMTED2010, ETOPO1, 3DEP y otros ([atribuciones](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)).
- Calles, edificios y ríos de cerca: © colaboradores de [OpenStreetMap](https://www.openstreetmap.org/copyright), ODbL, con mosaicos de [OpenFreeMap](https://openfreemap.org) y esquema © [OpenMapTiles](https://www.openmaptiles.org/).
- Línea de costa de cerca (`docs/costa/`): © colaboradores de [OpenStreetMap](https://www.openstreetmap.org/copyright), ODbL, vía osmdata.openstreetmap.de.
- Línea de costa mundial: GSHHG (Wessel y Smith), LGPL.
- Países, fronteras, ciudades principales y ríos del mundo: Natural Earth, dominio público.
- Localidades: GeoNames, CC BY 4.0.
- Población: GHS-POP, Comisión Europea (JRC), CC BY 4.0.

# Nivel del mar

Mapa mundial interactivo para subir o bajar el nivel del mar y ver qué tierra se inunda, qué fondo marino emerge y cuánta gente vive ahí.

**Abrir el mapa: https://jptamayo76.github.io/nivel-del-mar/**

- Nivel ajustable entre −11.000 y +8.900 m, con escenarios listos (última glaciación, 2100, Groenlandia sin hielo, todo el hielo derretido).
- La inundación avanza solo por donde el agua puede llegar desde el océano: una depresión protegida sigue seca hasta que el mar supera su borde.
- Relieve de unos 450 m por punto en costas y tierras bajas, 900 m en el resto de la tierra y 1,8 km en zonas polares y mar abierto.
- Unas 227.000 localidades con buscador.
- Funciona con WebGL2 y, si el navegador no lo tiene, con un motor propio en CPU.

## Estructura

- `docs/`: el sitio, estático y sin compilación. Es lo que sirve GitHub Pages.
- `preparacion/`: scripts en Python y C que generan los mosaicos y las capas a partir de los datos originales. Son los de trabajo, sin empaquetar.

Para verlo en local: `python3 -m http.server -d docs 8000` y abrir http://localhost:8000.

## Limitaciones

Es un modelo geométrico con los continentes de hoy. No considera mareas, marejadas, erosión, hundimiento del terreno, rebote isostático ni defensas costeras menores que la resolución del relieve. No sirve para decidir sobre un terreno en particular.

## Fuentes

- Relieve: NOAA ETOPO 2022.
- Línea de costa: GSHHG (Wessel y Smith), LGPL.
- Países, fronteras y ciudades principales: Natural Earth, dominio público.
- Localidades: GeoNames, CC BY 4.0.
- Población: GHS-POP, Comisión Europea (JRC), CC BY 4.0.

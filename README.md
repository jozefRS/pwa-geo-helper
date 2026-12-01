# Mi ubicación — Geolocalización Consciente y Modular (geo-helper.js)

Demo de geolocalización en 100% Vanilla JS, sin librerías externas. Toda la asincronía usa `new Promise()`, `.then()`, `.catch()` y `Promise.all()`. No hay `async`/`await` en ningún archivo JS: si apareciera, la entrega quedaría anulada.

Proyecto aparte del de notas y Outbox: aquí solo va la geolocalización.

## Qué hace la página

- Tarjeta de permiso previo: explica para qué se quiere la ubicación antes de lanzar el diálogo nativo del navegador. La ubicación solo se usa en el dispositivo y no se envía a ningún servidor.
- Botón "Compartir mi ubicación": consulta el permiso y pide la posición al GPS. Muestra latitud, longitud y precisión en metros (`coords.accuracy`), y si la ubicación viene del GPS o de una zona manual.
- Plan B obligatorio: si el usuario niega el permiso o se agota el tiempo (TIMEOUT), se ofrece elegir la zona a mano (UTEZ, Cuernavaca centro, Jiutepec, Emiliano Zapata o Temixco) con coordenadas aproximadas.
- El Service Worker mete `./geo-helper.js` en el precaché, para que la página funcione sin conexión.

## Archivos

| Archivo | Qué hace |
|---|---|
| `index.html` | Página en español: tarjeta de permiso previo, selector de zona manual y resultado con latitud, longitud, precisión y origen. Rutas relativas (`./`) para que funcione en GitHub Pages. |
| `geo-helper.js` | Módulo reutilizable. Envuelve `getCurrentPosition()` y la consulta de permisos en promesas: `soportado()`, `consultarPermiso()`, `obtenerPosicion()`, `obtenerZonaManual()`, `obtenerUbicacion()` (GPS con Plan B manual) y `listarZonas()`. También conecta los botones de la página. |
| `sw.js` | Service Worker: cachea el app shell, incluido `./geo-helper.js` en el precaché. |
| `manifest.webmanifest` | Manifiesto PWA con `start_url` y `scope` relativos (`./`). Sin recursos externos. |
| `README.md` | Este archivo. |

## Cómo probarla en local

1. Sirve la carpeta con un servidor local, por ejemplo con Python: `python -m http.server 8000` dentro de la carpeta, y abre `http://127.0.0.1:8000/`.
   - No basta abrir `index.html` con doble clic: el Service Worker y el manifiesto necesitan HTTP, y la geolocalización necesita un contexto seguro.
2. Pulsa "Compartir mi ubicación" y acepta el permiso: debe aparecer la latitud, la longitud y la precisión en metros.
3. Niega el permiso o agota el tiempo: debe aparecer el selector de zona manual. Elige una zona: el origen debe decir "Zona manual" y la precisión "no disponible (zona manual, coordenadas aproximadas)".
4. Compara la precisión entre la laptop (Wi-Fi o IP, margen grande) y el teléfono (GPS, margen chico).

## Publicar en GitHub Pages

1. Sube estos archivos a la rama `main` de un repositorio nuevo, en la raíz.
2. En GitHub: Settings > Pages > Build and deployment > Source: "Deploy from a branch", Branch: `main`, carpeta `/ (root)`. Guarda.
3. Espera 1–2 minutos y abre el enlace público, por ejemplo `https://TU-USUARIO.github.io/pwa-geo-helper/`.
4. Entrega en Classroom los dos enlaces: el de GitHub Pages y el del repositorio.

## Defensa oral (puntos clave)

- **Geolocalización:** `getCurrentPosition()` usa callbacks, así que se envuelve en `new Promise()` para usarla con `.then()` y `.catch()`; `coords.accuracy` es la precisión en metros. Antes de pedir la posición se consulta el permiso (`granted`, `prompt` o `denied`) y se explica para qué se quiere la ubicación. Si el usuario niega el permiso o se agota el tiempo (`TIMEOUT`, código 3), entra el Plan B: elegir la zona a mano.
- **Precisión GPS vs Wi-Fi/IP:** con GPS el margen es de pocos metros; en laptop sin GPS el navegador usa Wi-Fi o IP, con márgenes de cientos de metros o más, y mayor probabilidad de TIMEOUT si se fuerza `enableHighAccuracy: true`.
- **iOS / Safari:** solo acepta solicitudes de ubicación que vengan directamente de un clic del usuario; por eso el botón pide la posición. Safari y la PWA instalada manejan los permisos por separado.
- **Precaché:** `./geo-helper.js` va en el `APP_SHELL` del Service Worker para que la página funcione sin conexión.
- **Regla estricta:** todo en Vanilla JS, sin librerías externas y sin `async`/`await`: solo `new Promise()`, `.then()`, `.catch()` y `Promise.all()`.

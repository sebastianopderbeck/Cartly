# Panel de configuración — diseño

- Fecha: 2026-10-06
- Estado: aprobado en conversación, pendiente de revisión escrita

## Objetivo

Un panel web local, que se abre con `npm run panel`, para configurar y operar coto-cart-shortcut sin editar archivos ni usar la terminal:

1. **Productos**: ver y editar `productos.json`. Revisar los marcados con `revisar`, corregir el producto buscando en Coto o pegando un PLU o link, y ajustar cantidad, pesable o ignorar.
2. **Ajustes**: editar lo que hoy está en `config.js`.
3. **Corridas**: disparar `sugerir`, `start` y `login`, y ver el log en vivo.
4. **Último reporte**: ver el detalle de `data/ultimo-reporte.json`.

### Criterios de éxito

- Dejar todos los `revisar` en cero sin abrir `productos.json`.
- Cambiar la sucursal o la lista de Recordatorios sin tocar código.
- Correr *Sugerir* desde el navegador, ver el log mientras corre y el reporte al terminar.
- El Atajo de los lunes, `scripts/correr.sh` y los comandos `npm` actuales siguen funcionando igual.

### Supuestos

- Uso personal y local: escucha solo en `127.0.0.1`, sin autenticación.
- Estilos con CSS Modules + `clsx`, sin librería de componentes.
- El lado Node sigue en JS (ESM), como `src/`. El front va en React + TypeScript.

### Fuera de alcance

- Historial de reportes (solo el último).
- App de barra de menú, Electron o server siempre activo.
- Búsqueda en Coto directa desde Node sin Chrome.
- Renombrar la clave de un mapeo (se borra y se agrega uno nuevo).
- Ver en vivo las corridas que lanza el Atajo.
- Correr `probar` desde el panel.

## Arquitectura

Vite sirve el front y monta la API como middleware mediante un plugin (`configureServer`). Hay un solo proceso, no hay paso de build y el front tiene hot reload.

```
vite.config.js         root: panel/, plugin de la API, host 127.0.0.1, config de Vitest
ajustes.json           NUEVO: valores editables
config.js              lee ajustes.json con leerAjustes() y suma las rutas derivadas
src/constantes.js      NUEVO: rutas de archivos, URLs y perfil de Chrome (sin leer ajustes)
src/ajustes.js         NUEVO: defaults, validación, leerAjustes(), guardarAjustes()
src/util.js            suma leerJson() con error claro para JSON inválido
src/coto.js            suma detalle({ plu })
src/reporte.js         armarReporte() suma simulado al reporte
src/navegador.js       conectar() se divide en conexión + elección de pestaña con alFrente
panel/
  index.html
  api/
    plugin.js          plugin de Vite: monta /api/* y nada más
    rutas.js           router método + ruta -> handler, JSON, errores, chequeo de origen
    productos.js       listar, guardar y borrar mapeos
    ajustes.js         leer y guardar ajustes
    busqueda.js        búsqueda y lookup por PLU vía el Chrome de compras
    corridas.js        procesos hijos, buffer de log, SSE, una corrida a la vez
    reporte.js         último reporte
    plu.js             extraerPlu()
  src/
    main.tsx, App.tsx  pestañas Productos · Ajustes · Corridas sincronizadas con el hash
    tokens.css         variables de color, espaciado y tipografía, modo claro y oscuro
    api.ts             fetch tipado, ErrorApi
    tipos.ts           Producto, Ajustes, Reporte, ResultadoBusqueda, Corrida
    contexto/          CorridaContext
    hooks/             useProductos, useAjustes, useBusqueda, useCorrida, useReporte
    paginas/           Productos/, Ajustes/, Corridas/ con sus componentes y .module.css
test/
  ajustes.test.js, panel-*.test.js   tests node:test del lado Node
```

- Los handlers son funciones `(req, res, contexto)` de Node sin dependencias de Vite. `plugin.js` solo los conecta.
- Los handlers reciben las rutas de archivos (`archivoProductos`, `archivoAjustes`, `carpetaDatos`) desde el contexto, así los tests usan un directorio temporal.
- El panel lee los ajustes del disco en cada pedido; no importa `config.js`, que quedaría cacheado y que falla al importarse si `ajustes.json` está roto. Las rutas las toma de `src/constantes.js`. Las corridas son procesos nuevos y toman los ajustes del momento.
- Dependencias nuevas (todas de desarrollo, compatibles con Node 20.19): `react@19`, `react-dom@19`, `clsx@2`, `vite@8`, `@vitejs/plugin-react@6`, `typescript@5.9`, `@types/react@19`, `@types/react-dom@19`, `vitest@4`, `jsdom@28`, `@testing-library/react@16`, `@testing-library/dom@10`, `@testing-library/user-event@14`. Vitest 5 y jsdom 30 piden Node 22.

## Ajustes

`ajustes.json` se versiona, igual que `productos.json`. Si falta, se usan los defaults.

| Campo | Default | Validación | Ayuda en la UI |
|---|---|---|---|
| `listaRecordatorios` | `"Compras"` | texto no vacío | Nombre de la lista en la app Recordatorios |
| `sucursal` | `"090"` | exactamente 3 dígitos | Sucursal que Coto Digital usa para tu dirección de envío |
| `appChrome` | `"Google Chrome"` | texto no vacío | Nombre de la app de Chrome a abrir |
| `puertoChrome` | `9333` | entero 1024–65535 | Puerto de depuración del Chrome de compras |
| `esperaLoginMinutos` | `5` | entero ≥ 1 | Si no hay sesión, cuánto espera a que te loguees |
| `guardarNuevos` | `true` | booleano | Guarda en productos.json lo que encontró por búsqueda, con `revisar` |
| `pausaEntreProductosMs` | `300` | entero ≥ 0 | Pausa entre cada producto que carga al carrito |
| `claveBusqueda` | `null` | texto o `null` | Respaldo si no se puede leer la clave de búsqueda del sitio |

- `leerAjustes(archivo)`: lee el JSON, lo combina con los defaults e ignora campos desconocidos. Si el JSON es inválido, lanza un error que nombra el archivo y el problema de parseo.
- `validarAjustes(ajustes)`: devuelve `{ campo: mensaje }` con los errores, vacío si está todo bien.
- `guardarAjustes(archivo, ajustes)`: escribe solo los campos conocidos con 2 espacios y salto de línea final. La validación la hace el handler con `validarAjustes` antes de guardar.
- `config.js` usa `await leerAjustes()` y exporta **la misma forma que hoy** (`chrome: { app, perfil, puerto }` incluido), así `src/index.js`, `src/login.js` y el Atajo no cambian.

## API

Todas las respuestas son JSON salvo el SSE. Los errores son `{ error }` (más `campos` en validación) con status 400, 404, 409, 500 o 502.

| Método y ruta | Comportamiento |
|---|---|
| `GET /api/productos` | `[{ clave, plu, nombre, cantidad?, pesable, revisar? }]` ordenado por clave; los ignorados vienen como `{ clave, ignorar: true }` |
| `PUT /api/productos/:clave` | Crea o reemplaza el mapeo con exactamente lo enviado, validado. Devuelve el mapeo guardado con su clave |
| `DELETE /api/productos/:clave` | Borra el mapeo. 404 si no existe |
| `GET /api/ajustes` | Ajustes combinados con los defaults |
| `PUT /api/ajustes` | Objeto completo. 400 con `campos` si no valida |
| `GET /api/buscar?texto=…` | Hasta 10 resultados `[{ plu, nombre, precio, pesable }]` |
| `GET /api/producto?ref=…` | Extrae el PLU, lo busca en Coto y devuelve el resultado con ese PLU o `{ plu, nombre: null, precio: null, pesable: false }` |
| `POST /api/corridas` | `{ tipo: "sugerir" \| "start" \| "login" }`. 202 con la corrida, 409 si hay una en curso |
| `GET /api/corridas/actual` | `{ tipo, estado, lineas: [{ n, texto }], inicio, fin, codigo }` o `null` |
| `POST /api/corridas/actual/cancelar` | Mata el proceso. 404 si no hay corrida en curso |
| `GET /api/corridas/eventos` | SSE: `inicio` (corrida completa), `linea` ({ n, texto }), `fin` ({ estado, codigo }) |
| `GET /api/reporte` | Contenido de `data/ultimo-reporte.json` o `null` |

### Validación de productos (`PUT`)

- La clave de la URL se normaliza con `normalizar()` de `src/lista.js`. Vacía → 400.
- `{ ignorar: true }` se guarda tal cual, sin otros campos.
- Si no se ignora: `plu` es obligatorio, de 1 a 8 dígitos, y se completa con ceros a 8. `nombre` es texto no vacío, `pesable` es booleano, `cantidad` es opcional y > 0, `revisar` es un booleano opcional (se guarda solo si es `true`).
- Lectura, modificación y escritura con `cargarProductos` y `guardarProductos`, que mantienen el orden por clave.

### Búsqueda vía Chrome (`busqueda.js`)

- Mantiene una conexión CDP perezosa y reutilizable. Si Chrome no está abierto, lo abre con `abrirChrome`. Si la conexión se cerró, se reconecta.
- Usa la pestaña de Coto existente o abre una, **sin traerla al frente**.
- Espera solo a que haya clave de búsqueda (la del sitio o `claveBusqueda` de los ajustes). No exige login, porque el endpoint de búsqueda es público.
- Usa `llamar(page, "buscar", { texto, sucursal, clave, limite: 10 })` de `src/coto.js`.
- `extraerPlu(ref)`: acepta un PLU de 1 a 8 dígitos o un link de Coto con la forma `/productos/<slug>/_/R-<plu>-<plu>-<n>` y devuelve el PLU de 8 dígitos, o `null` si no lo reconoce (400).
- Lookup por PLU: buscar el PLU como texto no devuelve resultados. `detalle({ plu })` en `src/coto.js` pide desde la página `/sitios/cdigi/productos/x/_/R-<plu>-<plu>-200?format=json` (el slug puede ser cualquiera) y lee del bloque `Product_Detail` los atributos `product.displayName`, `sku.activePrice` y `product.unidades.esPesable`. Si no hay registro, devuelve `null`.
- `instalarApiCoto` se reinstala en cada llamada (sin el `if (window.__cotoAuto) return`), así una pestaña abierta antes del cambio no queda con una versión vieja sin `detalle`.

### Bloqueos durante una corrida

Mientras corre `sugerir` o `start`:

- `GET /api/buscar`, `GET /api/producto` y los `PUT`/`DELETE` de productos devuelven 409 con "Hay una corrida en curso". La corrida usa la misma pestaña y escribe `productos.json`.
- Los ajustes se pueden guardar: la corrida ya los leyó.

`login` no bloquea nada.

### Seguridad

- Vite escucha en `127.0.0.1`.
- Los `POST`, `PUT` y `DELETE` exigen `Content-Type: application/json` y un `Origin` igual al del panel. Si no, 403.

## Corridas (`corridas.js`)

- Comandos con `spawn(process.execPath, args, { cwd: raíz, stdio: ["ignore", "pipe", "pipe"] })`:
  - `sugerir`: `src/index.js --simular`
  - `start`: `src/index.js`
  - `login`: `src/login.js`
- Estado en memoria de una sola corrida: `{ tipo, estado, lineas, inicio, fin, codigo }` con `estado` en `corriendo | ok | error | cancelada`.
- stdout y stderr se cortan por línea, contemplando los chunks partidos. Cada línea lleva un número `n` creciente. El buffer guarda hasta 2000 líneas (descarta las más viejas).
- Cada línea se agrega a `data/ultima-corrida.log` (se trunca al empezar) y se emite a los suscriptores del SSE.
- Al cerrar: `ok` si el código es 0, `error` si no. Un fallo de `spawn` también termina en `error` con el mensaje como línea.
- Cancelar manda SIGTERM y marca `cancelada`.
- El SSE manda `inicio` con la corrida completa al conectarse, así reconexiones y recargas reemplazan el log sin duplicarlo.

Límites conocidos:
- No ve las corridas del Atajo. El front recarga el reporte cuando la pestaña recupera el foco.
- Si Vite se reinicia, se pierde el estado en memoria.

## Pantallas

### General

- Barra con las pestañas **Productos** (badge con la cantidad para revisar), **Ajustes** y **Corridas** (punto mientras algo corre). La pestaña activa vive en el hash de la URL.
- Mientras corre `sugerir` o `start`, un aviso fijo ("Corriendo sugerir… · ver log") y la edición de productos deshabilitada.
- Si la API no responde, un aviso fijo: "El panel no responde. ¿Sigue corriendo `npm run panel`?".

### Productos

- Barra superior: campo de filtro (por clave y nombre), filtros *Para revisar (n)*, *Todos (n)*, *Ignorados (n)* y botón **Agregar**.
- Filtro inicial: *Para revisar* si hay alguno; si no, *Todos*.
- Fila: clave, nombre, PLU, cantidad (`x2` o `kg` si es pesable), estado (REVISAR, OK o IGNORADO), botón `✓` (solo si está para revisar: guarda sin `revisar`) y **Editar**.
- Lista vacía: "Todavía no hay productos. Corré *Sugerir* para completarlos desde tu lista."
- **Panel lateral de edición** (también para Agregar, con la clave editable):
  - Producto actual: nombre y PLU.
  - **Cambiar producto** con dos modos:
    - *Buscar en Coto*: buscador precargado con la clave, resultados con nombre, PLU, precio, pesable y botón "Elegir".
    - *PLU o link*: resuelve con `GET /api/producto`. Si `nombre` vuelve `null`, aparece un campo para escribirlo.
  - Cantidad por defecto: pasos de 0,25 si es pesable, de 1 si no; vacío significa que no se guarda.
  - Pesable: toma el valor del resultado elegido y se puede cambiar.
  - Interruptor **Ignorar**: oculta el resto de los campos.
  - **Guardar** quita `revisar`. **Cancelar**. **Borrar** con confirmación.
  - Cerrar con cambios sin guardar pide confirmación.
  - Foco atrapado dentro del panel. `Escape` cierra.
- Estados de búsqueda: "Abriendo el Chrome de compras…", "Sin resultados", error con **Reintentar**, y el mensaje del 409.

### Ajustes

- Formulario en cuatro grupos: **Recordatorios**, **Coto**, **Chrome** y **Corridas**, con el texto de ayuda de la tabla de ajustes debajo de cada campo.
- **Guardar** habilitado solo si hay cambios. Los errores del 400 se muestran en cada campo.
- Al guardar: "Guardado. Se aplica en la próxima corrida."

### Corridas

- Tres acciones con su descripción:
  - **Sugerir**: lee tu lista y completa productos, no toca el carrito.
  - **Llenar carrito**: carga el carrito real de Coto. Pide confirmación: "Esto carga el carrito real de Coto con tu lista *{listaRecordatorios}*. ¿Seguir?".
  - **Iniciar sesión**: abre el Chrome de compras.
- Mientras corre: tipo, tiempo transcurrido, log en monoespaciada con scroll automático y **Cancelar**. Las acciones quedan deshabilitadas.
- Al terminar: se recargan el reporte y los productos.
- **Último reporte**: fecha, resumen, total (si hay), etiqueta "simulación" si corresponde y una fila por resultado con estado, texto original, producto y cantidad, y mensaje. `armarReporte` guarda `simulado` en el reporte; `GET /api/reporte` suma a cada resultado un `id` estable (`<clave>#<n>`, porque una clave puede repetirse).
- Las filas NUEVO, NO ENCONTRADO y ERROR tienen **Revisar**: lleva a Productos con el editor de esa clave abierto, o con Agregar precargado (clave y búsqueda) si la clave no existe.

## Front: convenciones

- Componentes funcionales con props tipadas, destructuring con defaults en la firma, fragments cortos, sin `any`.
- Hooks por página. Lógica de más de 15 líneas en hooks propios. Filtros y mapeos antes del `return`. Early returns para carga y error.
- `key` siempre con identificador único (clave del producto, PLU, `n` de cada línea del log).
- `className` con `clsx(styles["base"], { [styles["mod"]]: cond })`.
- `CorridaContext` reparte el estado de la corrida y un contador `terminadas` que sube con cada `fin`; los hooks de productos y reporte lo usan como dependencia para recargarse.
- `ProductosContext` comparte la lista entre la barra (badge) y la página de Productos.
- `api.ts` lanza `ErrorApi { status, mensaje, campos? }`. Cada hook expone `{ datos, cargando, error }`.

## Errores

- `productos.json` o `ajustes.json` con JSON inválido: la API responde 500 con el nombre del archivo y el error de parseo; la UI lo muestra. `config.js` lanza el mismo error al importarse: en el Atajo queda en `data/ultima-corrida.log` (no llega a notificar porque falla antes de arrancar).
- Fallos de Chrome o de Coto en la búsqueda: 502 con el mensaje.
- Rutas desconocidas bajo `/api`: 404.

## Testing

- **`node --test`** (sin cambios en el script; los tests nuevos van en `test/`):
  - `src/ajustes.js`: defaults sin archivo, merge, campos desconocidos, JSON inválido y cada validación.
  - `extraerPlu()`: PLU corto, PLU de 8 dígitos, links reales y texto no reconocido.
  - Handlers de productos y ajustes contra un directorio temporal: alta, reemplazo, borrado, normalización de clave, validaciones y 409 durante una corrida.
  - Corridas con un comando falso (`node -e …`): líneas partidas, límite del buffer, `fin`, 409 por corrida en curso y cancelar.
  - Router: 404, 403 por `Origin` o `Content-Type`, y el formato de error.
- **Vitest** (`include: ["panel/src/**/*.test.{ts,tsx}"]`, entorno `jsdom`, para no levantar los tests de `node:test`):
  - Funciones puras: filtro de productos, contadores, paso de cantidad y armado del cuerpo del `PUT`.
  - Panel de edición con Testing Library: elegir un resultado, ignorar, guardar sin `revisar` y confirmar al cerrar con cambios.
- **Scripts**: `npm test` corre `node --test && vitest run`. `npm run tipos` corre `tsc --noEmit`.
- **Verificación manual**: levantar el panel, buscar un producto real, corregir uno de los "revisar", correr *Sugerir* viendo el log y revisar el reporte.

## Documentación

- README: sección "Panel", fila `npm run panel` en la tabla de comandos, "Configuración" apuntando a `ajustes.json` y estructura actualizada.

## Verificado (2026-10-06)

- Links de producto: `https://www.coto.com.ar/productos/<slug>/_/R-00566998-00566998-200`.
- Buscar `00566998` o `566998` como texto no devuelve resultados; el endpoint de detalle sí (y no trae registro para un PLU inexistente).
- La clave de búsqueda aparece en la página sin sesión iniciada.
- Vite 8 soporta Node `^20.19.0` y valida el header `Host` (`server.allowedHosts`).
- El `fetch` de Node 20 permite mandar `Origin`, así los tests ejercitan el chequeo de origen.

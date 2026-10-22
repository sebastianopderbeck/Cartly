# Ofertas — diseño

- Fecha: 2026-10-22
- Estado: aprobado en conversación, pendiente de revisión escrita

## Objetivo

Antes de llenar el carrito, abrir el panel, apretar **Revisar ofertas** y ver qué está en descuento en Coto, agrupado por categoría y con lo que ya comprás destacado. Si algo conviene, sumarlo a la lista de Recordatorios desde ahí mismo. Después se corre **Llenar carrito** como siempre y ese producto entra con el resto.

Flujo de uso: Ofertas → **+ Lista** en lo que interese → Corridas → Llenar carrito.

### Criterios de éxito

- En una sola pantalla se ven todas las ofertas de super de la sucursal, agrupadas por categoría y subcategoría.
- Lo que ya compraste y hoy está en oferta aparece separado ("★ Lo tuyo") y marcado dentro de cada categoría, ordenado de lo que más comprás a lo que menos.
- Con un click el producto queda en la lista **Compras** de Recordatorios con la cantidad que pide la promo, y la próxima corrida de Llenar carrito carga **ese producto exacto** (no algo parecido que encuentre buscando).
- El Atajo de los lunes, `scripts/correr.sh`, los comandos `npm` y las otras pestañas del panel siguen funcionando igual.

### Fuera de alcance

- Descuentos bancarios o por medio de pago (la sección "Descuentos" de Coto y `discounts_payment_methods`).
- Las categorías Hogar, Electro, Textil y Aire Libre.
- Comparar precios entre semanas o guardar historial de ofertas.
- Cargar el carrito directo desde Ofertas: siempre se pasa por la lista de Recordatorios.
- Sacar de la lista desde Ofertas (se hace en Recordatorios). *(decisión mía)*
- **Aprender del carrito** (que `productos.json` se actualice con lo que realmente terminaste comprando). Es la próxima pieza, con su propio diseño, y va a reutilizar el historial de pedidos que se arma acá.

### No negociable

- Nunca toca el carrito. En particular, nunca llama a `getRepetirPedido`, que agrega un pedido viejo al carrito.
- Nunca navega la pestaña de Coto del usuario (misma regla que la búsqueda del panel: usa la pestaña existente sin navegarla o abre una propia).

## Datos de Coto

Todo se pide desde una página de Coto en el Chrome de compras, igual que la búsqueda (`instalarApiCoto` en `src/coto.js`, que tiene que seguir siendo autocontenida).

### Ofertas

`GET https://api.coto.com.ar/api/v1/ms-digital-sitio-bff-web/api/v1/products/offers/todas-las-ofertas`

| Parámetro | Valor |
|---|---|
| `key` | la clave de búsqueda (la del sitio o `claveBusqueda` de los ajustes), igual que `buscar` |
| `num_results_per_page` | 200 (máximo; 500 responde `num_results_per_page out of range`) |
| `page` | 1, 2, … |
| `pre_filter_expression` | `{"name":"store_availability","value":"<sucursal>"}` |
| `filters[group_id]` | id de la categoría |

Categorías de super (ids de Coto):

| Id | Nombre | Ofertas el 2026-10-21 |
|---|---|---|
| `catv00001255` | Frescos | 311 |
| `catv00001257` | Perfumería | 270 |
| `catv00001256` | Bebidas | 235 |
| `catv00001258` | Limpieza | 193 |
| `catv00001254` | Almacén | 153 |
| `catv00001296` | Congelados | 136 |

Se piden las 6 categorías, paginando hasta que `results` venga con menos de 200 o se llegue a `total_num_results`. Hoy son 9 pedidos de ~2,5 s; se pueden hacer en paralelo por categoría.

De cada `response.results[].data` se arma una oferta:

| Campo | De dónde sale |
|---|---|
| `plu` | `sku_plu` con ceros a la izquierda hasta 8 dígitos |
| `nombre` | `sku_display_name` |
| `imagen` | `product_medium_image_url` |
| `pesable` | `product_weighable === 1` |
| `categoria` | el grupo de `groups[]` con `path === "/categoria"` (`group_id` y `display_name`) |
| `subcategoria` | el grupo con `path === "/categoria/<id de la categoría>"`; puede faltar |
| `precio` | número de `discounts[0].discountPrice` (`"$2299.00"`); si falta, `price[]` de la sucursal (`listPrice`) |
| `precioNormal` | número de `discounts[0].regularPriceText` (`"Precio Contado: $3999"`); a veces viene vacío (`"Precio Contado:"`) → `null` |
| `textoDescuento` | `discounts[0].discountText`: `"35%Dto"`, `"2x1"`, `"8x6"`, `"70% 2da"` o `null` |
| `tipos` | `sale_type` sin `"Todas las Ofertas"`: `"2X1"`, `"Hasta 30% DTO!!"`, `"Llevando 2 (Hasta 40% DTO!!)"`, `"2da Unid 70% DTO!! "`, `"Exclusivas"`, `"Miembros Comunidad"`, `"Otras Ofertas"`, … |

Ojo: `sale_type` es un balde de marketing y no siempre coincide con la promo real. La Coca-Cola 220 ml viene con `sale_type` `"8X7"` y `discountText` `"8x6"`, y el precio ($825 contra $1100) corresponde a 8x6. **La fuente de verdad de la promo es `discountText`**; `sale_type` se usa solo para "Llevando N" y para las etiquetas Exclusivas / Miembros Comunidad.

Cuando la promo pide llevar varias, `precio` ya es el precio por unidad llevando esa cantidad (Ravioles 2x1: $4948,51 contra $9899).

### Historial de pedidos (requiere sesión)

- Lista: `POST /rest/model/atg/actors/cProfileActor/getPedidosV2` con cuerpo `{"numOrders": 50, "startIndex": 0}` → `{ codigoError, mensajeError, datosPedidosOut[] }`. Cada pedido trae `orderID`, `fechaCompra.time`, `estado.descripcion` (`"Entregado"`, `"Realizado"`, …) y `cantidadProductos`.
- Detalle: `GET /rest/model/atg/actors/cProfileActor/getPedidosDetalle?orderId=<orderID>` → `datosPedidosOut.dtoDetallePedidos[0].productos`. La forma es un objeto por tipo de entrega y, adentro, un objeto con un arreglo por categoría:

  ```json
  { "domicilio": { "Almacén": [ítem, …], "Bebidas": [ítem, …], "Frescos": [ítem, …] } }
  ```

  Se recorren todos los tipos de entrega, no solo `domicilio`. De cada ítem interesa:
  - `commerceItem.catalogRefId`: `"sku00510039"` → PLU `00510039`.
  - `commerceItem.productDisplayName`.
  - `cantidad`: unidades, o kg si es pesable. `commerceItem.quantity` es la misma cantidad × 1000.
- Las dos rutas van con `pushSite=CotoDigital&_dynSessConf=<sesión>`, como `atg()` en `src/coto.js`.
- **La sesión tiene que ser "fuerte".** `estaLogueado` (que pide `securityStatus >= 2`) no alcanza. Con el Chrome recién abierto, la sesión que queda por cookie es `securityStatus: 2`, y `getPedidosV2` responde `codigoError: "2"`, "Debe estar logueado para acceder a este recurso" (verificado el 2026-10-22). Tiene que funcionar después de iniciar sesión con usuario y contraseña. Por eso, si hay o no historial se decide por la respuesta de `getPedidosV2` (`codigoError === "0"`), no por `estaLogueado`.
- La respuesta del detalle trae datos personales (dirección, autorizados). **No se guardan**: del detalle se queda solo PLU, nombre y cantidad.

## Historial local (`data/historial-coto.json`)

`data/` está en `.gitignore`, así que el historial no se versiona.

```json
{
  "actualizado": "2026-10-21T22:30:00.000Z",
  "pedidos": {
    "<orderID>": {
      "fecha": "2026-10-19T…",
      "estado": "Entregado",
      "productos": [{ "plu": "00510039", "nombre": "Ketchup HELLMANNS Regular 500 G", "cantidad": 1 }]
    }
  }
}
```

- Al revisar ofertas se pide la lista de los últimos 50 pedidos. El detalle se pide **solo** para los pedidos que no están guardados o que son de los últimos 14 días, porque un pedido reciente puede cambiar por faltantes o reemplazos. *(decisión mía)* El criterio es por antigüedad y no por estado porque hay pedidos viejos que quedaron en `Realizado` para siempre (por ejemplo, 31/08 y 30/06).
- La primera vez son ~50 pedidos de detalle; se hacen de a pocos en paralelo (por ejemplo, 5) para no golpear a Coto. *(decisión mía)*
- El historial se guarda a medida que llegan los detalles. Si la revisión se corta, lo bajado no se pierde y la próxima vez solo se pide lo que falta.
- `vecesComprado(plu)` = cantidad de pedidos que contienen ese PLU, sin contar los que tengan un estado de cancelación (`Cancelado`, `Anulado`, `Rechazado`). `ultimaCompra(plu)` = la fecha más reciente. En la muestra de 13 pedidos solo aparecieron `Entregado` y `Realizado`; los estados de los otros 37 no se verificaron.
- Si no hay sesión fuerte, no se toca el historial guardado y la respuesta lo indica (ver Pantalla).

## Lo tuyo

Una oferta es **tuya** si su PLU está en `productos.json` (sin `ignorar`) o en el historial.

- Marcas en la tarjeta: **En tus productos** si está en `productos.json`; **Comprado N veces** si está en el historial. *(En el boceto decía "En tu lista"; lo cambié porque se confundía con el botón "✓ En la lista", que significa otra cosa.)*
- Orden en "★ Lo tuyo": `vecesComprado` descendente, después los que están en `productos.json`, después por nombre.
- En cada categoría: primero los tuyos (con el mismo orden), después el resto en el orden en que los devuelve Coto.

## Agregar a la lista (+ Lista)

### Cantidad

1. Si `textoDescuento` es `NxM` (`2x1`, `3x2`, `6x4`, `8x6`, …) → N.
2. Si algún `tipo` es `Llevando N (…)` → N.
3. Si `textoDescuento` o algún `tipo` dice `2da` → 2.
4. Si no, la `cantidad` del producto en `productos.json`, si tiene.
5. Si no, 1 (1 kg si es pesable).

Se ajusta con `ajustarCantidad` de `src/productos.js` (pesables de a 0,25 kg).

### Recordatorio y mapeo

- **Clave:** si el PLU ya está mapeado en `productos.json` (sin `ignorar`), se usa esa clave y el mapeo no se toca. Si está en varias claves, la primera en orden alfabético. *(decisión mía)* Si no está, la clave es `normalizar(nombre)` y se guarda `{ plu, nombre, pesable }` **sin** `revisar`, porque lo eligió el usuario. Si esa clave ya existe con otro PLU, se reemplaza. *(decisión mía)*
- **Texto del recordatorio:** la clave (o el nombre de Coto) con la primera letra en mayúscula, más ` xN` cuando la cantidad no es la que ya resolvería el mapeo por defecto. Los decimales van con coma (`Banana x 1,5`), como ya entiende `src/lista.js`.
- **Restricción:** `parsearLinea(texto)` tiene que devolver exactamente esa clave y esa cantidad. Hoy no pasa con nombres de Coto que tienen `X <número>` en el medio:
  - `"Ajo Malla X 3 Uni x2"` → cantidad 3, clave `ajo malla uni x2`.
  - `"Bolsas De Residuos ASURIN 45 X 60 Cm …"` → cantidad 60.

  Antes de armar la clave y el texto, el nombre se limpia reemplazando esas `X` por `×` (como el `Bolsa de residuo 50 × 70` que ya está en `productos.json`), y se verifica con `parsearLinea`. Si igual no da, 500 con un mensaje claro en vez de crear un recordatorio que cargaría otra cosa.
- **Recordatorio:** se crea en la lista `listaRecordatorios` de los ajustes con JXA (`src/recordatorios.js`, nueva `agregarRecordatorio(lista, texto)`), sin fecha ni notas.
- **Orden:** primero `productos.json` y después el recordatorio. Si falla el recordatorio, el mapeo nuevo queda (es inofensivo) y el error se muestra.

### "✓ En la lista"

Una oferta está **en la lista** si hay un recordatorio pendiente de `listaRecordatorios` cuyo `parsearLinea(...).clave` está mapeado en `productos.json` a ese PLU. En ese caso el botón aparece como "✓ En la lista", deshabilitado, aunque la cantidad sea otra. Se calcula en el servidor con `leerPendientes` cada vez que se piden las ofertas.

## API

Todo en `panel/api/ofertas.js`, montado en `panel/api/index.js`. Mismos formatos de error y el mismo chequeo de origen que el resto.

| Método y ruta | Comportamiento |
|---|---|
| `GET /api/ofertas` | El último resultado guardado, completado al momento con "lo tuyo" y "en la lista" (ver abajo). `null` si nunca se revisó |
| `POST /api/ofertas/revisar` | Pide ofertas e historial a Coto, guarda en `data/ofertas.json` y `data/historial-coto.json`, y responde igual que el `GET`. 409 si hay una corrida en curso o si ya hay una revisión en curso |
| `POST /api/ofertas/lista` | `{ plu }`. Busca la oferta en `data/ofertas.json` (404 si no está), calcula la cantidad, guarda el mapeo y crea el recordatorio. Responde `{ clave, texto, cantidad }`. 409 si hay una corrida en curso |

Respuesta de `GET /api/ofertas`:

```ts
{
  fecha: string;                        // cuándo se pidieron a Coto
  sucursal: string;
  historial: { disponible: boolean; pedidos: number; actualizado: string | null };
  categorias: { id: string; nombre: string; cantidad: number; subcategorias: { nombre: string; cantidad: number }[] }[];
  ofertas: {
    plu: string; nombre: string; imagen: string | null; pesable: boolean;
    categoria: string; subcategoria: string | null;
    precio: number; precioNormal: number | null;
    etiqueta: string;                   // "2X1", "35% DTO", "2da al 70%", "−43%", "Oferta"
    condicion: string | null;           // "c/u llevando 8", "Exclusivas", "Miembros Comunidad"
    cantidadSugerida: number;
    enProductos: boolean; vecesComprado: number; enLista: boolean;
  }[];
}
```

- `data/ofertas.json` guarda lo que viene de Coto ya normalizado. `enProductos`, `vecesComprado`, `enLista` y `cantidadSugerida` se calculan en cada `GET`, así reflejan cambios en `productos.json`, en el historial y en Recordatorios sin volver a pedir a Coto.
- `historial.disponible` es `false` si al revisar no había sesión. Si había un historial guardado de antes, se sigue usando y `actualizado` muestra su fecha.
- **Etiqueta:** si hay `textoDescuento` se normaliza (`35%Dto` → `35% DTO`, `2x1` → `2X1`, `70% 2da` → `2da al 70%`). Si no, y hay `precioNormal` mayor que `precio`, el porcentaje redondeado (`−43%`). Si no, `Oferta`.
- **Condición:** `c/u llevando N` cuando la cantidad viene de la promo (pasos 1 a 3); si no, `Exclusivas` o `Miembros Comunidad` si están en `tipos`.

### Chrome y sesión

- Reutiliza `crearClienteCoto` (`panel/api/coto.js`): misma conexión perezosa, misma elección de pestaña y misma espera de la clave de búsqueda. Se suman los métodos `ofertas` e `historial`.
- Las ofertas no necesitan sesión (es el mismo BFF público que `buscar`). El historial se intenta siempre. Si `getPedidosV2` no responde `codigoError === "0"`, se devuelven las ofertas igual, con `historial.disponible: false`, y se usa el historial guardado de antes.
- `src/coto.js` suma a `instalarApiCoto`: `ofertas({ sucursal, clave, grupo, pagina, limite })`, `pedidos({ cantidad, desde })` y `detallePedido({ orderId })`. La normalización (de `data` a oferta, de detalle a productos) va en funciones puras en Node, fuera de `instalarApiCoto`, para poder testearla.

### Bloqueos

- Mientras corre `sugerir` o `start`, `POST /api/ofertas/revisar` y `POST /api/ofertas/lista` devuelven 409 con "Hay una corrida en curso", igual que la búsqueda y la edición de productos. La corrida usa la misma pestaña, lee Recordatorios y escribe `productos.json`. `GET /api/ofertas` sigue funcionando.
- Al revés también: mientras hay una revisión de ofertas en curso, `POST /api/corridas` con `sugerir` o `start` devuelve 409 con "Hay una revisión de ofertas en curso" *(decisión mía)*. La corrida navega la primera pestaña de Coto que encuentra (`paginaDeCoto` en `src/navegador.js`), que puede ser la misma que está usando la revisión. La revisión dura unos segundos (hasta un minuto la primera vez). Corridas deshabilita Sugerir y Llenar carrito con ese mensaje mientras tanto. `login` no se bloquea.
- Para eso, `crearCorridas` necesita saber si hay una revisión en curso. Por ejemplo, recibe una función `ocupado()` que el módulo de ofertas expone, o se suma un pequeño registro compartido de "Coto ocupado" que usan los dos.

## Pantalla

Pestaña nueva **Ofertas**, entre Productos y Ajustes: `Productos · Ofertas · Ajustes · Corridas`. `Pestana` suma `"ofertas"`. La categoría elegida vive en el hash (`#/ofertas?categoria=catv00001254`). *(decisión mía)*

Boceto aprobado: opción B ("categorías al costado") con la lista como **grilla de tarjetas** (`.superpowers/brainstorm/…/content/ofertas-layout-v2.html`).

### Barra superior

- "1298 ofertas de super · sucursal 090 · buscadas hace 2 min".
- Buscador: filtra por nombre sobre **todas** las ofertas, ignorando la categoría elegida, y muestra los resultados en la misma grilla. Al vaciarlo se vuelve a la categoría. *(decisión mía)*
- Botón **Revisar ofertas**. Mientras busca: "Buscando ofertas en Coto…" con el botón deshabilitado.
- Si `historial.disponible` es `false`: aviso "Para actualizar lo que compraste, iniciá sesión en Coto (Corridas → Iniciar sesión) y revisá de nuevo". Si hay historial guardado de antes: "Usando tu historial al dd/mm". Va a pasar seguido: con el Chrome recién abierto, la sesión no alcanza para leer pedidos (ver Historial de pedidos).

### Al entrar a la pestaña

- Si nunca se revisó, o lo guardado es de otro día, revisa automáticamente. *(decisión mía)*
- Si no, muestra lo guardado con su antigüedad.

### Costado

- **★ Lo tuyo (n)** primero, abierto por defecto. Después las 6 categorías con su cantidad, de mayor a menor.
- Si "Lo tuyo" queda vacío: "Hoy no hay ofertas de cosas que compraste."

### Grilla

- En una categoría, arriba de la grilla van las subcategorías como chips (**Todas** + cada subcategoría con su cantidad, de mayor a menor). Una sola elegida a la vez.
- **Tarjeta:**
  - Foto.
  - Etiqueta de descuento arriba a la izquierda.
  - Marcas (*En tus productos*, *Comprado N veces*).
  - Nombre (dos líneas como máximo).
  - Precio en oferta y precio normal tachado, si hay.
  - Condición, si hay.
  - Botón.
- Las tarjetas tuyas llevan borde de acento.
- Botón **+ Lista**. Mientras guarda, deshabilitado. Al terminar, **✓ En la lista** en verde. Si da error, se muestra el mensaje en la tarjeta y el botón vuelve a estar disponible.
- Grilla responsive (`repeat(auto-fill, minmax(…))`), con el mismo estilo de tokens que el resto del panel, en modo claro y oscuro.

### Estados

- Primera revisión: "Buscando ofertas en Coto… la primera vez también baja tu historial de pedidos y puede tardar un minuto."
- Error de Coto o Chrome (502): mensaje y **Reintentar**.
- 409 por corrida: el aviso fijo que ya muestra el panel y los botones deshabilitados.

## Front: estructura

Mismas convenciones que el resto del panel (ver el diseño del panel, "Front: convenciones").

```
panel/src/paginas/Ofertas/
  Ofertas.tsx            página: barra, costado, grilla, estados
  BarraOfertas.tsx       resumen, buscador, Revisar ofertas, aviso de sesión
  Categorias.tsx         costado
  Subcategorias.tsx      chips
  GrillaOfertas.tsx
  TarjetaOferta.tsx
  Ofertas.module.css
panel/src/ofertas.ts     funciones puras: filtrar por categoría, subcategoría y texto; ordenar lo tuyo; contar
panel/src/hooks/useOfertas.ts   carga, revisar, agregar a la lista
```

- `api.ts` suma `ofertas()`, `revisarOfertas()` y `agregarALista(plu)`. `tipos.ts` suma `Oferta`, `CategoriaOfertas` y `ResultadoOfertas`.
- Al terminar una corrida (`terminadas` de `CorridaContext`), se recargan las ofertas, porque la corrida pudo tildar recordatorios y cambiar `productos.json`.

## Testing

- **Fixtures:** en el repo todavía no hay respuestas reales guardadas. El primer paso del plan es capturarlas con el Chrome de compras, con sesión fuerte, y guardarlas recortadas en `test/fixtures/`:
  - Una página de ofertas con un ítem de cada tipo: "Otras Ofertas" sin precio normal, `35%Dto`, `2x1`, `8x6`/`8X7`, `Llevando 2`, `70% 2da`, `Exclusivas`.
  - Un `getPedidosV2`: solo `orderID`, `fechaCompra` y `estado.descripcion`.
  - Un `getPedidosDetalle`: solo la estructura de `productos` con `commerceItem.catalogRefId`, `commerceItem.productDisplayName`, `commerceItem.quantity` y `cantidad`, sin dirección ni autorizados.
  - Un `getPedidosV2` con `codigoError: "2"`.
- **`node --test`**, sobre esos fixtures:
  - Normalización de oferta: precio, precio normal vacío, categoría y subcategoría, PLU con ceros.
  - Etiqueta y condición: `35%Dto`, `2x1`, `8x6` con `sale_type` `8X7`, `70% 2da`, `Llevando 2`, sin descuento con y sin precio normal.
  - Cantidad sugerida: los 5 pasos, pesables.
  - Texto del recordatorio: clave existente, nombre de Coto, limpieza de `X 3` / `45 X 60`, y que `parsearLinea` devuelva la clave y la cantidad.
  - Historial: actualización incremental (solo pide lo que falta o es de los últimos 14 días), guardado parcial si falla a mitad de camino, `vecesComprado` sin cancelados, varios tipos de entrega.
  - Handlers contra un directorio temporal, con `coto` y Recordatorios falsos: `GET` sin datos, `revisar` con `codigoError: "2"`, `lista` con mapeo nuevo y existente, 404 por PLU desconocido, 409 durante una corrida y 409 de `POST /api/corridas` durante una revisión.
- **Vitest:** `ofertas.ts` (filtros, orden, conteos) y `TarjetaOferta` (estados del botón).
- **Verificación manual:**
  1. Revisar ofertas con sesión y sin sesión.
  2. Agregar una oferta 2X1 y ver el recordatorio `… x2` en Compras.
  3. Correr Sugerir y ver que resuelve ese producto como mapeado con el PLU de la oferta.

## Documentación

- README: la pestaña **Ofertas** en la sección "Panel" y `data/historial-coto.json` / `data/ofertas.json` en "Estructura".

## Verificado (2026-10-21, sucursal 090, con sesión)

- 4673 ofertas en total; 1298 en las 6 categorías de super. Con `filters[group_id]=catv00001254`, `total_num_results` = 153.
- `num_results_per_page=200` funciona (~2,7 s); `500` da error.
- `getPedidosV2` con `numOrders: 50` devolvió 50 pedidos; la página "Mis compras" de la web muestra 13. Entre esos 13: 11 `Entregado` y 2 `Realizado` (de agosto y junio).
- 2026-10-22: con el Chrome de compras reabierto, `init` dice `securityStatus: 2` y `getPedidosV2` responde `codigoError: "2"` ("Debe estar logueado…"). El 21 funcionó porque la sesión venía de un login con contraseña.
- El pedido del 19/10 tenía 14 productos, contra 10 que cargó el script: es el caso de "aprender del carrito".
- Cruzando con `productos.json` y el historial, ese día había 79 ofertas "tuyas".
- `parsearLinea` lee `X 3` y `45 X 60` dentro de nombres de Coto como cantidad (ver Restricción).
- No verificado: crear un recordatorio por JXA (`reminders.push(...)`) desde el proceso de Vite. El primer uso puede pedir permiso de macOS para Recordatorios, como ya pasa al leer.

## Decisiones mías para revisar

Las marcadas *(decisión mía)* arriba, juntas:

1. Solo se baja el detalle de los pedidos nuevos o de los últimos 14 días; la primera vez, de a 5 en paralelo.
2. "En tu lista" del boceto pasa a llamarse "En tus productos".
3. Si el PLU está en varias claves, se usa la primera; si la clave nueva choca con otro PLU, se reemplaza.
4. Al entrar a la pestaña, se revisa sola si nunca se revisó o si lo guardado es de otro día.
5. El buscador filtra sobre todas las ofertas, no solo la categoría elegida.
6. La categoría elegida va en el hash de la URL.
7. Desde Ofertas no se puede sacar algo de la lista.
8. Mientras se revisan ofertas, no se pueden lanzar Sugerir ni Llenar carrito (409), para que la corrida no navegue la pestaña que usa la revisión.

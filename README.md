# coto-cart-shortcut

Todos los lunes a la mañana lee tu lista **Compras** de Recordatorios, carga esos productos en el carrito de Coto Digital y te deja Chrome abierto en el carrito. El pago lo hacés vos.

## Cómo funciona

1. Lee los recordatorios pendientes de la lista (por ejemplo `Leche x2`, `Banana x 1,5`, `Yerba Playadito`).
2. Busca cada uno en `productos.json`. Si no está, lo busca en Coto, elige el resultado más parecido y lo guarda en `productos.json` con `"revisar": true`.
3. Abre un Chrome con un perfil propio, logueado en Coto, y carga el carrito con la API del sitio (la misma que usa el botón "Agregar").
4. Tilda en Recordatorios los productos que quedaron cargados en el carrito. Los ignorados, los no encontrados y los que dieron error quedan sin tildar. `npm run sugerir` no tilda nada.
5. Deja Chrome en `coto.com.ar/carrito`, te manda una notificación con el resumen y guarda el detalle en `data/ultimo-reporte.json`.

## Instalación (una sola vez)

```sh
cd ~/WebstormProjects/sopderbeck/coto-cart-shortcut
npm install
npm run login      # abre el Chrome de compras: iniciá sesión en Coto ahí
npm run sugerir    # lee tu lista real y completa productos.json SIN tocar el carrito
```

Después de `npm run sugerir`, abrí el panel (`npm run panel`) y revisá los productos marcados REVISAR. También podés editar `productos.json` a mano: si alguno no es el que comprás, cambiá el `plu` (es el número de la URL o de la foto del producto en Coto, con ceros adelante hasta 8 dígitos) y borrá `"revisar"`.

Para probarlo de punta a punta: `npm start` llena el carrito con tu lista actual.

## Panel

```sh
npm run panel
```

Abre en el navegador un panel que solo escucha en tu Mac (`127.0.0.1`) con cuatro pestañas:

- **Productos**: los que dicen REVISAR primero. Con `✓` los das por buenos. Con **Editar** cambiás el producto, buscándolo en Coto o pegando el link o el PLU, la cantidad por defecto, si es pesable o si se ignora.
- **Ofertas**: al abrirla revisa sola únicamente si nunca se revisó o si lo guardado es de otro día (o de otra sucursal); si no, muestra lo guardado. Muestra las ofertas de super de tu sucursal por categoría, con sus cantidades y un resumen con la sucursal.
  - **★ Lo tuyo** junta lo que ya compraste, de `productos.json` y de tus pedidos de Coto, y los ordena por veces comprado.
  - **+ Lista** crea el recordatorio con la cantidad de la promo (2X1 queda `x2`) y guarda el producto exacto en `productos.json`. Una oferta ya cargada figura como "✓ En la lista".
  - Para leer tus pedidos hace falta haber iniciado sesión con contraseña (Corridas → Iniciar sesión).
  - Mientras se revisan ofertas no se puede lanzar Sugerir ni Llenar carrito.
- **Ajustes**: lista de Recordatorios, sucursal, Chrome y tiempos. Se guardan en `ajustes.json` y se aplican en la próxima corrida.
- **Corridas**: Sugerir, Llenar carrito e Iniciar sesión, con el log en vivo y el último reporte. Desde el reporte, **Revisar** te lleva al producto.

Para buscar en Coto usa el Chrome de compras: si está cerrado, lo abre. Nunca navega tu pestaña de Coto (por ejemplo la del carrito): si esa pestaña no le sirve para buscar, abre una pestaña propia y la reutiliza. Mientras corre Sugerir o Llenar carrito no se pueden editar productos.

## productos.json

```json
{
  "leche": { "plu": "00251876", "nombre": "Leche Larga Vida ... La Serenisima 1l", "cantidad": 2 },
  "banana": { "plu": "00000446", "nombre": "Banana Cavendish X Kg", "pesable": true },
  "vino": { "ignorar": true }
}
```

- La clave es lo que escribís en el recordatorio, en minúsculas y sin tildes.
- `cantidad`: la que se usa si el recordatorio no dice otra.
- `pesable`: se vende por kilo, de a 250 g.
- `ignorar`: lo saltea (cosas de la lista que no comprás en Coto).

Las cantidades en la lista se escriben `Yogur x4`, `x4 Yogur`, `2 Leche` o `Banana x 1,5` (kg). Los tamaños como `Coca Cola x 2,25 L` o `Yerba 500 g` no se toman como cantidad.

La cantidad se **fija**, no se suma: si corrés el script dos veces, el carrito queda igual. Lo que ya tenías en el carrito y no está en la lista no se toca.

## Programarlo para los lunes

### 1. Que la Mac se despierte sola

```sh
sudo pmset repeat wakeorpoweron M 07:55:00
```

### 2. Automatización en Atajos (macOS Tahoe)

1. Abrí **Atajos → Automatización → Nueva automatización → Hora del día**: 8:00, semanal, lunes. Elegí **Ejecutar inmediatamente**.
2. Agregá **Buscar recordatorios**, con el filtro *Lista es Compras* y *Está completado es No*.
3. Agregá **Ejecutar script de shell**: shell `zsh`, entrada `Recordatorios`, pasar entrada `a stdin`, y como script:

   ```sh
   ~/WebstormProjects/sopderbeck/coto-cart-shortcut/scripts/correr.sh
   ```

Si preferís que el script lea Recordatorios solo, alcanza con el paso 3 sin entrada. La primera vez macOS te pide permiso para acceder a Recordatorios.

## Comandos

| Comando | Qué hace |
|---|---|
| `npm start` | Lee Recordatorios, llena el carrito y tilda lo que cargó |
| `npm run sugerir` | Lee Recordatorios y completa `productos.json`, sin tocar el carrito |
| `npm run probar` | Igual que sugerir, pero con `ejemplos/lista.txt` |
| `npm run login` | Abre el Chrome de compras para iniciar sesión |
| `npm run panel` | Abre el panel de configuración en el navegador |
| `npm run tipos` | Revisa los tipos del front del panel |
| `npm test` | Tests de lo que no depende del navegador (Node y front del panel) |
| `node src/index.js --archivo lista.txt` | Usa una lista desde un archivo |

## Configuración

En `ajustes.json`, o desde la pestaña Ajustes del panel: nombre de la lista de Recordatorios, sucursal de Coto (`090`), app y puerto de Chrome, cuánto espera a que te loguees si la sesión se venció, la pausa entre productos y si guarda los productos nuevos. Si falta el archivo se usan esos valores por defecto.

## A tener en cuenta

- Usa la API interna de Coto Digital, que no es pública: si Coto cambia el sitio, puede dejar de andar.
- El Chrome de compras usa un perfil aparte (`~/Library/Application Support/coto-cart-shortcut/chrome`) con un puerto de depuración local (9333) mientras está abierto. No guardes ahí otras cuentas.
- Si la sesión de Coto se venció, te llega una notificación y el script espera 5 minutos a que te loguees en esa ventana.
- Nunca confirma la compra: el último click es tuyo.

## Estructura

```
ajustes.json         ajustes editables (lista, sucursal, Chrome, tiempos)
config.js            arma la configuración a partir de ajustes.json
productos.json       lista -> producto de Coto
scripts/correr.sh    entrada para Atajos
src/index.js         orquestación
src/ajustes.js       valores por defecto, validación y lectura de ajustes.json
src/constantes.js    rutas de archivos, URLs y perfil de Chrome
src/lista.js         parseo de la lista y cantidades
src/productos.js     mapeo, elección de resultados y cantidades
src/ofertas.js       ofertas de Coto por categoría y etiquetas
src/historial.js     pedidos de Coto y conteo de compras
src/agregarOferta.js recordatorio y producto guardado al tocar + Lista
src/coto.js          API de Coto (corre dentro de la página)
src/navegador.js     abre Chrome y se conecta por CDP
src/recordatorios.js Recordatorios, stdin y notificaciones
src/reporte.js       resumen de cada corrida
data/ofertas.json    ofertas revisadas (lo genera el panel)
data/historial-coto.json pedidos de Coto (lo genera el panel)
panel/api/           API del panel (montada en Vite)
panel/api/ofertas.js vista de Ofertas y rutas de Ofertas
panel/api/ocupado.js bloquea Sugerir y Llenar carrito mientras se revisan ofertas
panel/src/           front del panel (React + TypeScript)
```

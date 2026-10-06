# Panel de configuración — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Un panel web local (`npm run panel`) para editar `productos.json` y los ajustes, disparar las corridas con log en vivo y ver el último reporte de coto-cart-shortcut.

**Architecture:** Vite sirve un front React + TS desde `panel/` y monta una API JSON propia como middleware (`configureServer`). Los handlers de la API (`panel/api/*.js`) son funciones de Node sin dependencias de Vite que reutilizan `src/`; las corridas son procesos hijos de `src/index.js`/`src/login.js` con el log transmitido por SSE. Lo editable de `config.js` pasa a `ajustes.json`, y `config.js` sigue exportando la misma forma.

**Tech Stack:** Node 20.19 (ESM), `node:test`, Vite 8, React 19, TypeScript 5.9, CSS Modules + `clsx`, Vitest 4 + jsdom 28 + Testing Library, Playwright (ya existente) para el Chrome de compras.

**Spec:** `docs/superpowers/specs/2026-10-06-panel-de-configuracion-design.md`

## Global Constraints

- Node `^20.19.0` (el que usa el Atajo). No subir `engines`. Versiones: `vite@^8.3.3`, `@vitejs/plugin-react@^6.1.2`, `react@^19.3.0`, `react-dom@^19.3.0`, `clsx@^2.1.1`, `typescript@~5.9.3`, `@types/react@^19.3.0`, `@types/react-dom@^19.3.0`, `vitest@^4.1.11`, `jsdom@^28.1.0`, `@testing-library/react@^16.3.3`, `@testing-library/dom@^10.4.2`, `@testing-library/user-event@^14.6.7`. Vitest 5 y jsdom 30 piden Node 22: no usarlos.
- **Sin comentarios** en el código nuevo (preferencia del usuario). Los comentarios que ya existen en `src/` se dejan.
- **Sin commits**: cada tarea termina agregando sus archivos al stage con `git add`. El usuario commitea.
- Lado Node (`src/`, `panel/api/`, `test/`): JS ESM, comillas dobles, punto y coma, 2 espacios, ancho ~120, estilo funcional como el de `src/`.
- Front (`panel/src/`): componentes funcionales con `export default`, props con `interface`, destructuring con defaults en la firma, fragments `<>…</>`, prohibido `any`, `key` con identificador único (nunca el índice), early returns para carga y error, filtros y condiciones antes del `return`, hooks propios cuando la lógica pasa de 15 líneas.
- `className` siempre con `clsx(styles.base, { [styles.modificador]: condicion })`. Para variantes, una sola búsqueda `styles[variante]`. Nunca template literals ni `classnames`.
- Colores, espacios, radios y tipografía solo con las variables de `panel/src/tokens.css`.
- Textos de la UI en español rioplatense (voseo).
- `src/index.js`, `src/login.js`, `scripts/correr.sh` y los comandos `npm start`, `login`, `sugerir`, `probar` no cambian de comportamiento.
- El panel escucha solo en `127.0.0.1`. Los `POST`, `PUT` y `DELETE` exigen `Content-Type: application/json` y `Origin` igual al del panel.
- El panel toma las rutas de `src/constantes.js` y lee los ajustes con `leerAjustes()` en cada pedido. Nunca importa `config.js`.

## Review Focus

1. **Mapeos sin `plu` en `productos.json`** (editados a mano): aparecen como REVISAR con PLU vacío, no se pueden marcar con `✓` y el editor pide elegir un producto. Tests: Task 4 (GET los marca `revisar`), Task 12 (`validarBorrador` exige PLU).
2. **Claves con tildes, espacios o barras** en la URL (`Azúcar Común`, `jugo de naranja`, `1/2 kg`): se decodifican y normalizan igual que en la lista. Tests: Task 3 (decodifica `%2F`), Task 4 (`Azúcar Común` → `azucar comun`).
3. **Doble click en una acción** (dos `POST /api/corridas` seguidos): una sola corrida, la segunda recibe 409. Test: Task 6.
4. **Recargar la página a mitad de una corrida**: el SSE arranca con la corrida completa, así el log no se pierde ni se duplica. Test: Task 6.
5. **Búsquedas simultáneas con el Chrome de compras cerrado**: se abre un solo Chrome, y si la conexión se cae la próxima búsqueda reconecta. Test: Task 7.

---

### Task 1: Ajustes en `ajustes.json`

**Files:**
- Create: `src/constantes.js`
- Create: `src/ajustes.js`
- Create: `ajustes.json`
- Modify: `src/util.js`
- Modify: `src/productos.js:1-3` y `src/productos.js:73-80`
- Modify: `config.js` (reemplazo completo)
- Test: `test/ajustes.test.js` (nuevo), `test/productos.test.js` (agrega un test)

**Interfaces:**
- Produces:
  - `src/constantes.js`: `RAIZ`, `ARCHIVO_AJUSTES`, `ARCHIVO_PRODUCTOS`, `CARPETA_DATOS`, `URL_INICIO`, `URL_CARRITO`, `PERFIL_CHROME` (strings).
  - `src/util.js`: `leerJson(archivo: string, siFalta: unknown): Promise<unknown>`. Devuelve `siFalta` si no existe el archivo y lanza `Error("<nombre> no es un JSON válido: …")` si está roto.
  - `src/ajustes.js`: `AJUSTES_POR_DEFECTO`, `completarAjustes(ajustes?) → Ajustes`, `validarAjustes(ajustes) → { [campo]: mensaje }`, `leerAjustes(archivo) → Promise<Ajustes>`, `guardarAjustes(archivo, ajustes) → Promise<Ajustes>`.
  - `Ajustes = { listaRecordatorios: string, sucursal: string, appChrome: string, puertoChrome: number, esperaLoginMinutos: number, guardarNuevos: boolean, pausaEntreProductosMs: number, claveBusqueda: string | null }`.

- [ ] **Step 1: Escribir los tests que fallan**

`test/ajustes.test.js`:

```js
import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { AJUSTES_POR_DEFECTO, guardarAjustes, leerAjustes, validarAjustes } from "../src/ajustes.js";

const archivoTemporal = async () => path.join(await mkdtemp(path.join(os.tmpdir(), "coto-ajustes-")), "ajustes.json");

test("sin archivo usa los valores por defecto", async () => {
  assert.deepEqual(await leerAjustes(await archivoTemporal()), AJUSTES_POR_DEFECTO);
});

test("combina lo guardado con los valores por defecto e ignora campos desconocidos", async () => {
  const archivo = await archivoTemporal();
  await writeFile(archivo, JSON.stringify({ sucursal: "123", guardarNuevos: false, otraCosa: 1 }));
  assert.deepEqual(await leerAjustes(archivo), { ...AJUSTES_POR_DEFECTO, sucursal: "123", guardarNuevos: false });
});

test("un JSON roto da un error que nombra el archivo", async () => {
  const archivo = await archivoTemporal();
  await writeFile(archivo, "{ sucursal: ");
  await assert.rejects(leerAjustes(archivo), /ajustes\.json no es un JSON válido/);
});

test("valida cada campo", () => {
  assert.deepEqual(validarAjustes(AJUSTES_POR_DEFECTO), {});
  const errores = validarAjustes({
    listaRecordatorios: " ",
    sucursal: "90",
    appChrome: "",
    puertoChrome: 80,
    esperaLoginMinutos: 0,
    guardarNuevos: "si",
    pausaEntreProductosMs: -1,
    claveBusqueda: "",
  });
  assert.deepEqual(Object.keys(errores).sort(), [
    "appChrome",
    "claveBusqueda",
    "esperaLoginMinutos",
    "guardarNuevos",
    "listaRecordatorios",
    "pausaEntreProductosMs",
    "puertoChrome",
    "sucursal",
  ]);
  assert.deepEqual(validarAjustes({ ...AJUSTES_POR_DEFECTO, pausaEntreProductosMs: 0, claveBusqueda: "key_abc" }), {});
  assert.equal(
    validarAjustes({ ...AJUSTES_POR_DEFECTO, puertoChrome: 9333.5 }).puertoChrome,
    "Tiene que ser un número entre 1024 y 65535",
  );
});

test("guarda solo los campos conocidos, con formato prolijo", async () => {
  const archivo = await archivoTemporal();
  await guardarAjustes(archivo, { ...AJUSTES_POR_DEFECTO, sucursal: "200", intruso: true });
  assert.equal(
    await readFile(archivo, "utf8"),
    `${JSON.stringify({ ...AJUSTES_POR_DEFECTO, sucursal: "200" }, null, 2)}\n`,
  );
});
```

En `test/productos.test.js`, reemplazá las primeras cuatro líneas de imports por:

```js
import assert from "node:assert/strict";
import { mkdtemp, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import {
  agregarNuevos,
  agruparPorPlu,
  ajustarCantidad,
  cargarProductos,
  conProductoNuevo,
  elegirResultado,
  resolverItem,
} from "../src/productos.js";
import { parsearLinea } from "../src/lista.js";
```

y agregá al final:

```js
test("un productos.json roto da un error que nombra el archivo", async () => {
  const carpeta = await mkdtemp(path.join(os.tmpdir(), "coto-productos-"));
  const archivo = path.join(carpeta, "productos.json");
  await writeFile(archivo, "{ leche: ");
  await assert.rejects(cargarProductos(archivo), /productos\.json no es un JSON válido/);
  assert.deepEqual(await cargarProductos(path.join(carpeta, "no-existe.json")), {});
});
```

- [ ] **Step 2: Correr los tests y ver que fallan**

Run: `node --test test/ajustes.test.js test/productos.test.js`
Expected: FAIL. `ajustes.test.js` con `Cannot find module '.../src/ajustes.js'` y el test nuevo de productos con un `SyntaxError` en lugar del mensaje esperado.

- [ ] **Step 3: Implementar**

`src/constantes.js`:

```js
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
export const ARCHIVO_AJUSTES = path.join(RAIZ, "ajustes.json");
export const ARCHIVO_PRODUCTOS = path.join(RAIZ, "productos.json");
export const CARPETA_DATOS = path.join(RAIZ, "data");
export const URL_INICIO = "https://www.coto.com.ar/";
export const URL_CARRITO = "https://www.coto.com.ar/carrito";
export const PERFIL_CHROME = path.join(os.homedir(), "Library", "Application Support", "coto-cart-shortcut", "chrome");
```

`src/util.js` queda así (los comentarios existentes se mantienen):

```js
import { readFile } from "node:fs/promises";
import path from "node:path";
import { setTimeout as esperar } from "node:timers/promises";

export { esperar };

// Ejecuta fn sobre cada elemento, uno detrás del otro
export const enSerie = (fn) => (lista) =>
  lista.reduce(async (acumulado, elemento) => [...(await acumulado), await fn(elemento)], Promise.resolve([]));

// Reintenta condicion() hasta que devuelva true o se acaben los intentos
export const esperarHasta = async (condicion, { intentos = 40, intervaloMs = 500 } = {}) => {
  const cumplida = await Promise.resolve()
    .then(condicion)
    .catch(() => false);
  if (cumplida) return true;
  if (intentos <= 1) return false;
  await esperar(intervaloMs);
  return esperarHasta(condicion, { intentos: intentos - 1, intervaloMs });
};

export const leerJson = async (archivo, siFalta) => {
  try {
    return JSON.parse(await readFile(archivo, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return siFalta;
    if (error instanceof SyntaxError) throw new Error(`${path.basename(archivo)} no es un JSON válido: ${error.message}`);
    throw error;
  }
};
```

En `src/productos.js`, cambiá el import de la línea 2:

```js
import { writeFile } from "node:fs/promises";
import { normalizar } from "./lista.js";
import { leerJson } from "./util.js";
```

y reemplazá `cargarProductos` completo por:

```js
export const cargarProductos = (archivo) => leerJson(archivo, {});
```

`src/ajustes.js`:

```js
import { writeFile } from "node:fs/promises";
import { leerJson } from "./util.js";

export const AJUSTES_POR_DEFECTO = {
  listaRecordatorios: "Compras",
  sucursal: "090",
  appChrome: "Google Chrome",
  puertoChrome: 9333,
  esperaLoginMinutos: 5,
  guardarNuevos: true,
  pausaEntreProductosMs: 300,
  claveBusqueda: null,
};

const esTexto = (valor) => typeof valor === "string" && valor.trim() !== "";

const esEnteroEntre =
  (minimo, maximo = Number.MAX_SAFE_INTEGER) =>
  (valor) =>
    Number.isInteger(valor) && valor >= minimo && valor <= maximo;

const REGLAS = {
  listaRecordatorios: [esTexto, "Escribí el nombre de la lista"],
  sucursal: [(valor) => typeof valor === "string" && /^\d{3}$/.test(valor), "Tienen que ser 3 dígitos, por ejemplo 090"],
  appChrome: [esTexto, "Escribí el nombre de la app"],
  puertoChrome: [esEnteroEntre(1024, 65535), "Tiene que ser un número entre 1024 y 65535"],
  esperaLoginMinutos: [esEnteroEntre(1), "Tiene que ser un número entero de 1 o más"],
  guardarNuevos: [(valor) => typeof valor === "boolean", "Tiene que ser sí o no"],
  pausaEntreProductosMs: [esEnteroEntre(0), "Tiene que ser un número entero de 0 o más"],
  claveBusqueda: [(valor) => valor === null || esTexto(valor), "Dejalo vacío o escribí la clave"],
};

export const completarAjustes = (ajustes) =>
  Object.fromEntries(
    Object.entries(AJUSTES_POR_DEFECTO).map(([campo, porDefecto]) => [campo, ajustes?.[campo] ?? porDefecto]),
  );

export const validarAjustes = (ajustes) =>
  Object.fromEntries(
    Object.entries(REGLAS)
      .filter(([campo, [esValido]]) => !esValido(ajustes[campo]))
      .map(([campo, [, mensaje]]) => [campo, mensaje]),
  );

export const leerAjustes = async (archivo) => completarAjustes(await leerJson(archivo, {}));

export const guardarAjustes = async (archivo, ajustes) => {
  const completos = completarAjustes(ajustes);
  await writeFile(archivo, `${JSON.stringify(completos, null, 2)}\n`);
  return completos;
};
```

`ajustes.json`:

```json
{
  "listaRecordatorios": "Compras",
  "sucursal": "090",
  "appChrome": "Google Chrome",
  "puertoChrome": 9333,
  "esperaLoginMinutos": 5,
  "guardarNuevos": true,
  "pausaEntreProductosMs": 300,
  "claveBusqueda": null
}
```

`config.js` (reemplazo completo):

```js
import { leerAjustes } from "./src/ajustes.js";
import {
  ARCHIVO_AJUSTES,
  ARCHIVO_PRODUCTOS,
  CARPETA_DATOS,
  PERFIL_CHROME,
  URL_CARRITO,
  URL_INICIO,
} from "./src/constantes.js";

const ajustes = await leerAjustes(ARCHIVO_AJUSTES);

export default {
  listaRecordatorios: ajustes.listaRecordatorios,
  sucursal: ajustes.sucursal,
  urlInicio: URL_INICIO,
  urlCarrito: URL_CARRITO,
  archivoProductos: ARCHIVO_PRODUCTOS,
  carpetaDatos: CARPETA_DATOS,
  chrome: {
    app: ajustes.appChrome,
    // Perfil de Chrome dedicado a las compras (queda logueado en Coto)
    perfil: PERFIL_CHROME,
    puerto: ajustes.puertoChrome,
  },
  esperaLoginMinutos: ajustes.esperaLoginMinutos,
  guardarNuevos: ajustes.guardarNuevos,
  pausaEntreProductosMs: ajustes.pausaEntreProductosMs,
  claveBusqueda: ajustes.claveBusqueda,
};
```

- [ ] **Step 4: Correr los tests y ver que pasan**

Run: `npm test`
Expected: PASS, todos los tests (los existentes y los nuevos).

- [ ] **Step 5: Verificar que `config.js` exporta lo mismo que antes**

Run: `node --input-type=module -e "const { default: c } = await import('./config.js'); console.log(JSON.stringify(c, null, 2))"`
Expected: `listaRecordatorios: "Compras"`, `sucursal: "090"`, `chrome.app: "Google Chrome"`, `chrome.puerto: 9333`, `chrome.perfil` terminado en `Library/Application Support/coto-cart-shortcut/chrome`, `archivoProductos` terminado en `coto-cart-shortcut/productos.json`, `esperaLoginMinutos: 5`, `guardarNuevos: true`, `pausaEntreProductosMs: 300`, `claveBusqueda: null`.

- [ ] **Step 6: Stage**

```bash
git add src/constantes.js src/ajustes.js src/util.js src/productos.js ajustes.json config.js test/ajustes.test.js test/productos.test.js
```

---

### Task 2: Coto: detalle por PLU y pestaña sin robar el foco

**Files:**
- Modify: `src/coto.js:4-5` (saca el guard) y agrega `detalle` después de `buscar`
- Modify: `src/navegador.js:30-37` (divide `conectar`)

**Interfaces:**
- Consumes: nada nuevo.
- Produces:
  - `llamar(page, "detalle", { plu: string })` → `Promise<{ plu, nombre: string | null, precio: number | null, pesable: boolean } | null>`.
  - `conectarNavegador({ puerto }) → Promise<Browser>`.
  - `paginaDeCoto(browser, url, { alFrente = true, navegar = true } = {}) → Promise<Page>`. Con `navegar: false` reutiliza la pestaña de Coto sin navegar; si no hay ninguna, abre una y navega a `url`.
  - `conectar(chrome, url)` sigue existiendo con el mismo comportamiento (lo usa `src/index.js`).

Este código corre dentro de la página o habla con Chrome, igual que el resto de `src/coto.js` y `src/navegador.js`, que no tienen tests unitarios. Se verifica contra el Chrome de compras real.

- [ ] **Step 1: Sacar el guard de `instalarApiCoto`**

En `src/coto.js`, reemplazá:

```js
export const instalarApiCoto = () => {
  if (window.__cotoAuto) return;

  const ATG = "/rest/model/atg/actors";
```

por:

```js
export const instalarApiCoto = () => {
  const ATG = "/rest/model/atg/actors";
```

Así una pestaña que ya tenía la versión vieja instalada recibe `detalle` en la próxima llamada.

- [ ] **Step 2: Agregar `detalle`**

En `src/coto.js`, inmediatamente después del cierre de `buscar: async (…) => { … },` y antes del comentario `// Fija la cantidad final…`, agregá:

```js
    detalle: async ({ plu }) => {
      const respuesta = await fetch(`/sitios/cdigi/productos/x/_/R-${plu}-${plu}-200?format=json`, {
        headers: { Accept: "application/json" },
      }).then((r) => r.json());
      const atributos = respuesta.contents?.[0]?.Main?.find((parte) => parte["@type"] === "Product_Detail")?.record
        ?.attributes;
      if (!atributos) return null;
      const precio = Number(atributos["sku.activePrice"]?.[0]);
      return {
        plu,
        nombre: atributos["product.displayName"]?.[0] ?? null,
        precio: Number.isFinite(precio) ? precio : null,
        pesable: atributos["product.unidades.esPesable"]?.[0] === "1",
      };
    },

```

- [ ] **Step 3: Dividir `conectar`**

En `src/navegador.js`, reemplazá la función `conectar` completa por:

```js
export const conectarNavegador = ({ puerto }) => chromium.connectOverCDP(urlDepuracion(puerto));

export const paginaDeCoto = async (browser, url, { alFrente = true, navegar = true } = {}) => {
  const [contexto] = browser.contexts();
  const existente = contexto.pages().find((pagina) => pagina.url().includes("coto.com.ar"));
  const page = existente ?? (await contexto.newPage());
  if (alFrente) await page.bringToFront();
  if (navegar || !existente) await page.goto(url, { waitUntil: "domcontentloaded" });
  return page;
};

export const conectar = async (chrome, url) => paginaDeCoto(await conectarNavegador(chrome), url);
```

- [ ] **Step 4: Correr los tests**

Run: `npm test`
Expected: PASS (nada de esto tiene tests propios; tiene que seguir todo en verde).

- [ ] **Step 5: Verificar `detalle` contra Coto (abre el Chrome de compras)**

Run:

```bash
node --input-type=module -e '
import config from "./config.js";
import { llamar } from "./src/coto.js";
import { abrirChrome, conectarNavegador, paginaDeCoto } from "./src/navegador.js";
await abrirChrome(config.chrome, config.urlInicio);
const pagina = await paginaDeCoto(await conectarNavegador(config.chrome), config.urlInicio, { alFrente: false, navegar: false });
console.log(await llamar(pagina, "detalle", { plu: "00566998" }));
console.log(await llamar(pagina, "detalle", { plu: "00000001" }));
process.exit(0);
'
```

Expected: primero `{ plu: '00566998', nombre: 'Shampoo ELVIVE Hialuronico Pure 400ml', precio: <número>, pesable: false }`, después `null`. La ventana de Chrome no pasa al frente.

- [ ] **Step 6: Stage**

```bash
git add src/coto.js src/navegador.js
```

---

### Task 3: Router HTTP de la API

**Files:**
- Create: `panel/api/http.js`
- Create: `panel/api/rutas.js`
- Create: `test/panel/ayudas.js`
- Test: `test/panel/rutas.test.js`

**Interfaces:**
- Produces:
  - `panel/api/http.js`:
    - `class ErrorApi extends Error { status: number; campos?: object }`, con constructor `(status, mensaje, campos?)`.
    - `responderJson(res, status, datos)`.
    - `leerCuerpo(req) → Promise<object>`. Un cuerpo vacío da `{}`; uno que no es un objeto JSON lanza `ErrorApi(400)`.
  - `panel/api/rutas.js`: `crearRouter(rutas) → (req, res, siguiente) => Promise<void>`.
    - Cada ruta es `{ metodo, patron, manejar }`. El patrón lleva `:param` y el prefijo `/api`.
    - `manejar({ parametros, consulta: URLSearchParams, cuerpo, req, res })` devuelve los datos (se responden como JSON con `res.statusCode`, 200 por defecto) o escribe `res` directamente (SSE).
    - Lo que no empieza con `/api/` pasa a `siguiente()`.
  - `test/panel/ayudas.js`:
    - `carpetaTemporal() → Promise<string>`.
    - `levantar(manejador) → Promise<{ base, pedir(metodo, ruta, cuerpo?), cerrar() }>`. `siguiente` responde 418.
    - `levantarRutas(rutas)`, que es lo mismo con `crearRouter`.
    - `pedir` manda `Content-Type` y `Origin` del servidor en todo lo que no es `GET`, y devuelve `{ status, datos }`.

- [ ] **Step 1: Escribir la ayuda de tests**

`test/panel/ayudas.js`:

```js
import { mkdtemp } from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { crearRouter } from "../../panel/api/rutas.js";

export const carpetaTemporal = () => mkdtemp(path.join(os.tmpdir(), "coto-panel-"));

export const levantar = async (manejador) => {
  const servidor = http.createServer((req, res) =>
    manejador(req, res, () => {
      res.writeHead(418);
      res.end();
    }),
  );
  await new Promise((resolver) => servidor.listen(0, "127.0.0.1", resolver));
  const base = `http://127.0.0.1:${servidor.address().port}`;
  const pedir = async (metodo, ruta, cuerpo) => {
    const opciones =
      metodo === "GET"
        ? {}
        : { method: metodo, headers: { "Content-Type": "application/json", Origin: base }, body: JSON.stringify(cuerpo ?? {}) };
    const respuesta = await fetch(`${base}${ruta}`, opciones);
    return { status: respuesta.status, datos: await respuesta.json().catch(() => null) };
  };
  const cerrar = () => {
    servidor.closeAllConnections();
    return new Promise((resolver) => servidor.close(resolver));
  };
  return { base, pedir, cerrar };
};

export const levantarRutas = (rutas) => levantar(crearRouter(rutas));
```

- [ ] **Step 2: Escribir los tests que fallan**

`test/panel/rutas.test.js`:

```js
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { ErrorApi } from "../../panel/api/http.js";
import { levantarRutas } from "./ayudas.js";

const rutas = [
  {
    metodo: "GET",
    patron: "/api/eco/:nombre",
    manejar: ({ parametros, consulta }) => ({ nombre: parametros.nombre, q: consulta.get("q") }),
  },
  {
    metodo: "POST",
    patron: "/api/eco",
    manejar: ({ cuerpo, res }) => {
      res.statusCode = 202;
      return cuerpo;
    },
  },
  {
    metodo: "GET",
    patron: "/api/ocupado",
    manejar: () => {
      throw new ErrorApi(409, "Ocupado", { campo: "x" });
    },
  },
  {
    metodo: "GET",
    patron: "/api/explota",
    manejar: () => {
      throw new Error("boom");
    },
  },
];

let servidor;

before(async () => {
  servidor = await levantarRutas(rutas);
});

after(() => servidor.cerrar());

test("decodifica parámetros, incluso barras y espacios, y lee la consulta", async () => {
  const { status, datos } = await servidor.pedir("GET", "/api/eco/1%2F2%20kg?q=leche");
  assert.equal(status, 200);
  assert.deepEqual(datos, { nombre: "1/2 kg", q: "leche" });
});

test("responde con el status que fija el handler", async () => {
  assert.deepEqual(await servidor.pedir("POST", "/api/eco", { a: 1 }), { status: 202, datos: { a: 1 } });
});

test("404 para rutas desconocidas bajo /api y siguiente() para el resto", async () => {
  const { status, datos } = await servidor.pedir("GET", "/api/nada");
  assert.equal(status, 404);
  assert.match(datos.error, /No existe GET \/api\/nada/);
  assert.equal((await fetch(`${servidor.base}/index.html`)).status, 418);
});

test("ErrorApi usa su status y campos; cualquier otro error da 500", async () => {
  assert.deepEqual(await servidor.pedir("GET", "/api/ocupado"), {
    status: 409,
    datos: { error: "Ocupado", campos: { campo: "x" } },
  });
  assert.deepEqual(await servidor.pedir("GET", "/api/explota"), { status: 500, datos: { error: "boom" } });
});

test("rechaza pedidos que modifican si no vienen del panel o no son JSON", async () => {
  const ajeno = await fetch(`${servidor.base}/api/eco`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "http://malo.example" },
    body: "{}",
  });
  assert.equal(ajeno.status, 403);
  const sinJson = await fetch(`${servidor.base}/api/eco`, {
    method: "POST",
    headers: { "Content-Type": "text/plain", Origin: servidor.base },
    body: "{}",
  });
  assert.equal(sinJson.status, 403);
});

test("rechaza cuerpos que no son un objeto JSON", async () => {
  const respuesta = await fetch(`${servidor.base}/api/eco`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: servidor.base },
    body: "[1, 2]",
  });
  assert.equal(respuesta.status, 400);
});
```

- [ ] **Step 3: Correr y ver que falla**

Run: `node --test test/panel/rutas.test.js`
Expected: FAIL con `Cannot find module '.../panel/api/rutas.js'`.

- [ ] **Step 4: Implementar**

`panel/api/http.js`:

```js
export class ErrorApi extends Error {
  constructor(status, mensaje, campos) {
    super(mensaje);
    this.status = status;
    this.campos = campos;
  }
}

export const responderJson = (res, status, datos) => {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(datos));
};

const parsear = (texto) => {
  try {
    return JSON.parse(texto);
  } catch {
    return undefined;
  }
};

const esObjeto = (valor) => typeof valor === "object" && valor !== null && !Array.isArray(valor);

export const leerCuerpo = async (req) => {
  const partes = [];
  for await (const parte of req) partes.push(parte);
  const texto = Buffer.concat(partes).toString("utf8");
  if (!texto) return {};
  const datos = parsear(texto);
  if (!esObjeto(datos)) throw new ErrorApi(400, "El cuerpo tiene que ser un objeto JSON");
  return datos;
};
```

`panel/api/rutas.js`:

```js
import { ErrorApi, leerCuerpo, responderJson } from "./http.js";

const MODIFICAN = new Set(["POST", "PUT", "DELETE"]);

const compilar = ({ metodo, patron, manejar }) => ({
  metodo,
  manejar,
  regex: new RegExp(`^${patron.replace(/:\w+/g, "([^/]+)")}$`),
  nombres: [...patron.matchAll(/:(\w+)/g)].map(([, nombre]) => nombre),
});

const decodificar = (valor) => {
  try {
    return decodeURIComponent(valor);
  } catch {
    throw new ErrorApi(400, "La ruta tiene caracteres inválidos");
  }
};

const leerParametros = ({ regex, nombres }, ruta) => {
  const valores = ruta.match(regex).slice(1).map(decodificar);
  return Object.fromEntries(nombres.map((nombre, posicion) => [nombre, valores[posicion]]));
};

const verificarOrigen = (req) => {
  const esJson = (req.headers["content-type"] ?? "").startsWith("application/json");
  const mismoOrigen = req.headers.origin === `http://${req.headers.host}`;
  if (!esJson || !mismoOrigen) throw new ErrorApi(403, "Pedido rechazado: solo se acepta desde el panel");
};

const responderError = (res, error) => {
  if (res.headersSent) return res.end();
  const status = error instanceof ErrorApi ? error.status : 500;
  return responderJson(res, status, { error: error.message, ...(error.campos && { campos: error.campos }) });
};

export const crearRouter = (rutas) => {
  const compiladas = rutas.map(compilar);
  return async (req, res, siguiente) => {
    const { pathname, searchParams } = new URL(req.url, "http://panel");
    if (!pathname.startsWith("/api/")) return siguiente();
    try {
      const ruta = compiladas.find(({ metodo, regex }) => metodo === req.method && regex.test(pathname));
      if (!ruta) throw new ErrorApi(404, `No existe ${req.method} ${pathname}`);
      const modifica = MODIFICAN.has(req.method);
      if (modifica) verificarOrigen(req);
      const cuerpo = modifica ? await leerCuerpo(req) : undefined;
      const resultado = await ruta.manejar({
        parametros: leerParametros(ruta, pathname),
        consulta: searchParams,
        cuerpo,
        req,
        res,
      });
      if (!res.headersSent) responderJson(res, res.statusCode, resultado ?? null);
    } catch (error) {
      responderError(res, error);
    }
  };
};
```

- [ ] **Step 5: Correr y ver que pasa**

Run: `node --test test/panel/rutas.test.js`
Expected: PASS (6 tests).

- [ ] **Step 6: Stage**

```bash
git add panel/api/http.js panel/api/rutas.js test/panel/ayudas.js test/panel/rutas.test.js
```

---

### Task 4: API de productos y PLU

**Files:**
- Create: `panel/api/plu.js`
- Create: `panel/api/productos.js`
- Test: `test/panel/plu.test.js`, `test/panel/productos.test.js`

**Interfaces:**
- Consumes:
  - `ErrorApi` (Task 3), `levantarRutas` y `carpetaTemporal` (Task 3).
  - `cargarProductos`/`guardarProductos` (`src/productos.js`) y `normalizar` (`src/lista.js`).
- Produces:
  - `panel/api/plu.js`: `esPlu(valor) → boolean` (string de 1 a 8 dígitos), `completarPlu(plu) → string` (8 dígitos) y `extraerPlu(referencia: string) → string | null`.
  - `panel/api/productos.js`: `aProducto([clave, mapeo])`, `validarMapeo(cuerpo)` y `rutasDeProductos({ archivoProductos, corridas })`.
    - `corridas` necesita un método `asegurarLibre()` que lanza `ErrorApi(409)` si hay una corrida que bloquea la edición (Task 6).
  - Forma de cada producto en la API:
    - Mapeado: `{ clave, plu, nombre, pesable, cantidad?, revisar? }`.
    - Ignorado: `{ clave, ignorar: true }`.

- [ ] **Step 1: Escribir los tests que fallan**

`test/panel/plu.test.js`:

```js
import assert from "node:assert/strict";
import { test } from "node:test";
import { extraerPlu } from "../../panel/api/plu.js";

test("acepta PLU cortos y completos", () => {
  assert.equal(extraerPlu("566998"), "00566998");
  assert.equal(extraerPlu(" 00566998 "), "00566998");
});

test("saca el PLU de un link de producto de Coto", () => {
  assert.equal(
    extraerPlu("https://www.coto.com.ar/productos/shampoo-elvive-hialuronico-pure-400ml-/_/R-00566998-00566998-200"),
    "00566998",
  );
  assert.equal(extraerPlu("https://www.coto.com.ar/productos/x/_/R-00251876-00251876-200?origen=app"), "00251876");
});

test("devuelve null si no reconoce el texto", () => {
  assert.equal(extraerPlu("leche"), null);
  assert.equal(extraerPlu("123456789"), null);
  assert.equal(extraerPlu(""), null);
  assert.equal(extraerPlu("https://www.coto.com.ar/productos/categorias/catalogo-almacen/catv00003596"), null);
});
```

`test/panel/productos.test.js`:

```js
import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { after, before, beforeEach, test } from "node:test";
import { ErrorApi } from "../../panel/api/http.js";
import { rutasDeProductos } from "../../panel/api/productos.js";
import { carpetaTemporal, levantarRutas } from "./ayudas.js";

const corridas = {
  ocupada: false,
  asegurarLibre() {
    if (this.ocupada) throw new ErrorApi(409, "Hay una corrida en curso");
  },
};

let archivoProductos;
let servidor;

before(async () => {
  archivoProductos = path.join(await carpetaTemporal(), "productos.json");
  servidor = await levantarRutas(rutasDeProductos({ archivoProductos, corridas }));
});

after(() => servidor.cerrar());

beforeEach(async () => {
  corridas.ocupada = false;
  await writeFile(
    archivoProductos,
    JSON.stringify({
      leche: { plu: "00251876", nombre: "Leche 1l", pesable: false, cantidad: 2, revisar: true },
      vino: { ignorar: true },
      pan: { nombre: "Pan sin PLU" },
    }),
  );
});

const leerArchivo = async () => JSON.parse(await readFile(archivoProductos, "utf8"));

test("lista ordenado por clave, con ignorados y los que no tienen PLU para revisar", async () => {
  const { status, datos } = await servidor.pedir("GET", "/api/productos");
  assert.equal(status, 200);
  assert.deepEqual(datos, [
    { clave: "leche", plu: "00251876", nombre: "Leche 1l", pesable: false, cantidad: 2, revisar: true },
    { clave: "pan", plu: "", nombre: "Pan sin PLU", pesable: false, revisar: true },
    { clave: "vino", ignorar: true },
  ]);
});

test("guarda normalizando la clave y completando el PLU", async () => {
  const { status, datos } = await servidor.pedir("PUT", `/api/productos/${encodeURIComponent("Azúcar Común")}`, {
    plu: "614276",
    nombre: " Azúcar 1kg ",
    pesable: false,
    cantidad: 2,
  });
  assert.equal(status, 200);
  assert.deepEqual(datos, { clave: "azucar comun", plu: "00614276", nombre: "Azúcar 1kg", pesable: false, cantidad: 2 });
  assert.deepEqual((await leerArchivo())["azucar comun"], {
    plu: "00614276",
    nombre: "Azúcar 1kg",
    pesable: false,
    cantidad: 2,
  });
});

test("reemplazar sin revisar lo da por revisado", async () => {
  await servidor.pedir("PUT", "/api/productos/leche", { plu: "00251876", nombre: "Leche 1l", pesable: false, cantidad: 2 });
  assert.deepEqual((await leerArchivo()).leche, { plu: "00251876", nombre: "Leche 1l", pesable: false, cantidad: 2 });
});

test("ignorar guarda solo ignorar", async () => {
  await servidor.pedir("PUT", "/api/productos/leche", { ignorar: true, plu: "1" });
  assert.deepEqual((await leerArchivo()).leche, { ignorar: true });
});

test("rechaza datos inválidos con el detalle por campo", async () => {
  const { status, datos } = await servidor.pedir("PUT", "/api/productos/leche", {
    plu: "123456789",
    nombre: "",
    pesable: "no",
    cantidad: 0,
  });
  assert.equal(status, 400);
  assert.deepEqual(Object.keys(datos.campos).sort(), ["cantidad", "nombre", "pesable", "plu"]);
  assert.equal((await servidor.pedir("PUT", `/api/productos/${encodeURIComponent(" ")}`, { ignorar: true })).status, 400);
});

test("borra un mapeo y avisa si no existe", async () => {
  assert.equal((await servidor.pedir("DELETE", "/api/productos/vino")).status, 200);
  assert.equal((await leerArchivo()).vino, undefined);
  assert.equal((await servidor.pedir("DELETE", "/api/productos/vino")).status, 404);
  assert.equal((await servidor.pedir("DELETE", "/api/productos/constructor")).status, 404);
});

test("no deja editar mientras corre sugerir o start, pero sí listar", async () => {
  corridas.ocupada = true;
  assert.equal((await servidor.pedir("PUT", "/api/productos/leche", { ignorar: true })).status, 409);
  assert.equal((await servidor.pedir("DELETE", "/api/productos/leche")).status, 409);
  assert.equal((await servidor.pedir("GET", "/api/productos")).status, 200);
});
```

- [ ] **Step 2: Correr y ver que fallan**

Run: `node --test test/panel/plu.test.js test/panel/productos.test.js`
Expected: FAIL con `Cannot find module '.../panel/api/plu.js'` y `'.../panel/api/productos.js'`.

- [ ] **Step 3: Implementar**

`panel/api/plu.js`:

```js
const SOLO_DIGITOS = /^\d{1,8}$/;
const LINK_DE_PRODUCTO = /\/_\/[a-z]-(\d{8})-\d{8}/i;

export const esPlu = (valor) => typeof valor === "string" && SOLO_DIGITOS.test(valor);

export const completarPlu = (plu) => plu.padStart(8, "0");

export const extraerPlu = (referencia) => {
  const texto = referencia.trim();
  if (esPlu(texto)) return completarPlu(texto);
  return texto.match(LINK_DE_PRODUCTO)?.[1] ?? null;
};
```

`panel/api/productos.js`:

```js
import { normalizar } from "../../src/lista.js";
import { cargarProductos, guardarProductos } from "../../src/productos.js";
import { ErrorApi } from "./http.js";
import { completarPlu, esPlu } from "./plu.js";

export const aProducto = ([clave, mapeo]) => {
  if (mapeo.ignorar) return { clave, ignorar: true };
  return {
    clave,
    plu: mapeo.plu ?? "",
    nombre: mapeo.nombre ?? "",
    pesable: Boolean(mapeo.pesable),
    ...(mapeo.cantidad !== undefined && { cantidad: mapeo.cantidad }),
    ...((mapeo.revisar || !mapeo.plu) && { revisar: true }),
  };
};

const esTexto = (valor) => typeof valor === "string" && valor.trim() !== "";

const esCantidadValida = (cantidad) => cantidad === undefined || (typeof cantidad === "number" && cantidad > 0);

const erroresDeMapeo = ({ plu, nombre, pesable, cantidad, revisar }) => ({
  ...(!esPlu(plu) && { plu: "Tiene que tener de 1 a 8 dígitos" }),
  ...(!esTexto(nombre) && { nombre: "Escribí el nombre del producto" }),
  ...(typeof pesable !== "boolean" && { pesable: "Tiene que ser sí o no" }),
  ...(!esCantidadValida(cantidad) && { cantidad: "Tiene que ser un número mayor a 0" }),
  ...(revisar !== undefined && typeof revisar !== "boolean" && { revisar: "Tiene que ser sí o no" }),
});

export const validarMapeo = (cuerpo) => {
  if (cuerpo.ignorar === true) return { ignorar: true };
  const campos = erroresDeMapeo(cuerpo);
  if (Object.keys(campos).length) throw new ErrorApi(400, "Hay datos inválidos", campos);
  return {
    plu: completarPlu(cuerpo.plu),
    nombre: cuerpo.nombre.trim(),
    pesable: cuerpo.pesable,
    ...(cuerpo.cantidad !== undefined && { cantidad: cuerpo.cantidad }),
    ...(cuerpo.revisar === true && { revisar: true }),
  };
};

const leerClave = ({ clave }) => {
  const normalizada = normalizar(clave);
  if (!normalizada) throw new ErrorApi(400, "La clave no puede estar vacía");
  return normalizada;
};

export const rutasDeProductos = ({ archivoProductos, corridas }) => [
  {
    metodo: "GET",
    patron: "/api/productos",
    manejar: async () =>
      Object.entries(await cargarProductos(archivoProductos))
        .sort(([a], [b]) => a.localeCompare(b))
        .map(aProducto),
  },
  {
    metodo: "PUT",
    patron: "/api/productos/:clave",
    manejar: async ({ parametros, cuerpo }) => {
      corridas.asegurarLibre();
      const clave = leerClave(parametros);
      const mapeo = validarMapeo(cuerpo);
      const productos = await cargarProductos(archivoProductos);
      await guardarProductos(archivoProductos, { ...productos, [clave]: mapeo });
      return aProducto([clave, mapeo]);
    },
  },
  {
    metodo: "DELETE",
    patron: "/api/productos/:clave",
    manejar: async ({ parametros }) => {
      corridas.asegurarLibre();
      const clave = leerClave(parametros);
      const productos = await cargarProductos(archivoProductos);
      if (!Object.hasOwn(productos, clave)) throw new ErrorApi(404, `No existe el producto "${clave}"`);
      await guardarProductos(
        archivoProductos,
        Object.fromEntries(Object.entries(productos).filter(([otra]) => otra !== clave)),
      );
      return null;
    },
  },
];
```

- [ ] **Step 4: Correr y ver que pasan**

Run: `node --test test/panel/plu.test.js test/panel/productos.test.js`
Expected: PASS (3 + 7 tests).

- [ ] **Step 5: Stage**

```bash
git add panel/api/plu.js panel/api/productos.js test/panel/plu.test.js test/panel/productos.test.js
```

---

### Task 5: API de ajustes y reporte

**Files:**
- Modify: `src/reporte.js:44` (agrega `simulado` al objeto devuelto)
- Create: `panel/api/ajustes.js`
- Create: `panel/api/reporte.js`
- Test: `test/reporte.test.js` (agrega un test), `test/panel/ajustes.test.js`, `test/panel/reporte.test.js`

**Interfaces:**
- Consumes:
  - `completarAjustes`, `validarAjustes`, `leerAjustes`, `guardarAjustes` (Task 1) y `leerJson` (Task 1).
  - `ErrorApi` (Task 3).
- Produces:
  - `rutasDeAjustes({ archivoAjustes })` con `GET`/`PUT /api/ajustes`.
  - `rutasDeReporte({ carpetaDatos })` con `GET /api/reporte`. Devuelve el reporte con `simulado: boolean` y cada resultado con `id: "<clave>#<n>"`, o `null` si no hay reporte.
  - `armarReporte(…)` devuelve además `simulado`.

- [ ] **Step 1: Escribir los tests que fallan**

Al final de `test/reporte.test.js`:

```js
test("guarda si fue una simulación", () => {
  assert.equal(armarReporte([], [], { simulado: true }).simulado, true);
  assert.equal(armarReporte([]).simulado, false);
});
```

`test/panel/ajustes.test.js`:

```js
import assert from "node:assert/strict";
import { readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { after, before, beforeEach, test } from "node:test";
import { rutasDeAjustes } from "../../panel/api/ajustes.js";
import { AJUSTES_POR_DEFECTO } from "../../src/ajustes.js";
import { carpetaTemporal, levantarRutas } from "./ayudas.js";

let archivoAjustes;
let servidor;

before(async () => {
  archivoAjustes = path.join(await carpetaTemporal(), "ajustes.json");
  servidor = await levantarRutas(rutasDeAjustes({ archivoAjustes }));
});

after(() => servidor.cerrar());

beforeEach(() => rm(archivoAjustes, { force: true }));

test("sin archivo devuelve los valores por defecto", async () => {
  assert.deepEqual(await servidor.pedir("GET", "/api/ajustes"), { status: 200, datos: AJUSTES_POR_DEFECTO });
});

test("guarda ajustes válidos y los devuelve completos", async () => {
  const nuevos = { ...AJUSTES_POR_DEFECTO, sucursal: "200", puertoChrome: 9444 };
  assert.deepEqual(await servidor.pedir("PUT", "/api/ajustes", nuevos), { status: 200, datos: nuevos });
  assert.deepEqual(JSON.parse(await readFile(archivoAjustes, "utf8")), nuevos);
  assert.deepEqual((await servidor.pedir("GET", "/api/ajustes")).datos, nuevos);
});

test("rechaza ajustes inválidos sin tocar el archivo", async () => {
  const { status, datos } = await servidor.pedir("PUT", "/api/ajustes", { ...AJUSTES_POR_DEFECTO, sucursal: "9" });
  assert.equal(status, 400);
  assert.equal(datos.campos.sucursal, "Tienen que ser 3 dígitos, por ejemplo 090");
  await assert.rejects(readFile(archivoAjustes, "utf8"), { code: "ENOENT" });
});

test("un ajustes.json roto se informa con el nombre del archivo", async () => {
  await writeFile(archivoAjustes, "{ roto");
  const { status, datos } = await servidor.pedir("GET", "/api/ajustes");
  assert.equal(status, 500);
  assert.match(datos.error, /ajustes\.json no es un JSON válido/);
});
```

`test/panel/reporte.test.js`:

```js
import assert from "node:assert/strict";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { after, before, test } from "node:test";
import { rutasDeReporte } from "../../panel/api/reporte.js";
import { carpetaTemporal, levantarRutas } from "./ayudas.js";

let carpetaDatos;
let servidor;

before(async () => {
  carpetaDatos = path.join(await carpetaTemporal(), "data");
  servidor = await levantarRutas(rutasDeReporte({ carpetaDatos }));
});

after(() => servidor.cerrar());

test("sin reporte devuelve null", async () => {
  await rm(carpetaDatos, { recursive: true, force: true });
  assert.deepEqual(await servidor.pedir("GET", "/api/reporte"), { status: 200, datos: null });
});

test("agrega un id estable por resultado aunque la clave se repita", async () => {
  await mkdir(carpetaDatos, { recursive: true });
  await writeFile(
    path.join(carpetaDatos, "ultimo-reporte.json"),
    JSON.stringify({
      fecha: "2026-10-05T16:23:53.476Z",
      resumen: "2 productos en el carrito",
      total: 100,
      resultados: [
        { clave: "santa julia", original: "Santa Julia", estado: "mapeado" },
        { clave: "pan", original: "Pan", estado: "mapeado" },
        { clave: "santa julia", original: "Santa Julia", estado: "mapeado" },
      ],
    }),
  );
  const { datos } = await servidor.pedir("GET", "/api/reporte");
  assert.equal(datos.simulado, false);
  assert.deepEqual(
    datos.resultados.map(({ id }) => id),
    ["santa julia#1", "pan#1", "santa julia#2"],
  );
});
```

- [ ] **Step 2: Correr y ver que fallan**

Run: `node --test test/reporte.test.js test/panel/ajustes.test.js test/panel/reporte.test.js`
Expected: FAIL. `simulado` llega `undefined` y no se encuentran los módulos `panel/api/ajustes.js` y `panel/api/reporte.js`.

- [ ] **Step 3: Implementar**

En `src/reporte.js`, la última línea de `armarReporte`:

```js
  return { resumen, texto, total, resultados, carrito };
```

pasa a ser:

```js
  return { resumen, texto, total, simulado, resultados, carrito };
```

`panel/api/ajustes.js`:

```js
import { completarAjustes, guardarAjustes, leerAjustes, validarAjustes } from "../../src/ajustes.js";
import { ErrorApi } from "./http.js";

export const rutasDeAjustes = ({ archivoAjustes }) => [
  { metodo: "GET", patron: "/api/ajustes", manejar: () => leerAjustes(archivoAjustes) },
  {
    metodo: "PUT",
    patron: "/api/ajustes",
    manejar: ({ cuerpo }) => {
      const ajustes = completarAjustes(cuerpo);
      const campos = validarAjustes(ajustes);
      if (Object.keys(campos).length) throw new ErrorApi(400, "Hay ajustes inválidos", campos);
      return guardarAjustes(archivoAjustes, ajustes);
    },
  },
];
```

`panel/api/reporte.js`:

```js
import path from "node:path";
import { leerJson } from "../../src/util.js";

const conIds = (resultados) =>
  resultados.map((resultado, posicion) => {
    const repeticion = resultados.slice(0, posicion).filter(({ clave }) => clave === resultado.clave).length + 1;
    return { ...resultado, id: `${resultado.clave}#${repeticion}` };
  });

export const rutasDeReporte = ({ carpetaDatos }) => [
  {
    metodo: "GET",
    patron: "/api/reporte",
    manejar: async () => {
      const reporte = await leerJson(path.join(carpetaDatos, "ultimo-reporte.json"), null);
      return reporte && { ...reporte, simulado: Boolean(reporte.simulado), resultados: conIds(reporte.resultados ?? []) };
    },
  },
];
```

- [ ] **Step 4: Correr y ver que pasan**

Run: `npm test`
Expected: PASS.

- [ ] **Step 5: Stage**

```bash
git add src/reporte.js panel/api/ajustes.js panel/api/reporte.js test/reporte.test.js test/panel/ajustes.test.js test/panel/reporte.test.js
```

---

### Task 6: Corridas con log en vivo

**Files:**
- Create: `panel/api/corridas.js`
- Test: `test/panel/corridas.test.js`

**Interfaces:**
- Consumes: `ErrorApi` (Task 3), `levantarRutas` y `carpetaTemporal` (Task 3), `esperarHasta` (`src/util.js`).
- Produces:
  - `COMANDOS = { sugerir: ["src/index.js", "--simular"], start: ["src/index.js"], login: ["src/login.js"] }`.
  - `crearCorridas({ raiz, archivoLog, comandos = COMANDOS, ejecutable = process.execPath })` devuelve:
    - `actual() → Corrida | null`, siempre una copia.
    - `iniciar(tipo) → Corrida`. Lanza `ErrorApi(400)` si el tipo no existe y `ErrorApi(409)` si ya hay una en curso.
    - `cancelar() → Corrida`. Lanza `ErrorApi(404)` si no hay ninguna.
    - `asegurarLibre()`. Lanza `ErrorApi(409)` si corre `sugerir` o `start`.
    - `suscribir(avisar(evento, datos)) → desuscribir`.
  - `Corrida = { tipo, estado: "corriendo" | "ok" | "error" | "cancelada", lineas: [{ n, texto }], inicio, fin, codigo }`.
  - Eventos que reciben los suscriptores:
    - `inicio`: la corrida completa.
    - `linea`: `{ n, texto }`.
    - `fin`: `{ estado, codigo, fin }`.
  - `rutasDeCorridas({ corridas })`:
    - `POST /api/corridas` → 202.
    - `GET /api/corridas/actual`.
    - `POST /api/corridas/actual/cancelar`.
    - `GET /api/corridas/eventos` (SSE). Al conectarse manda `inicio` con `actual()`.

- [ ] **Step 1: Escribir los tests que fallan**

`test/panel/corridas.test.js`:

```js
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { crearCorridas, rutasDeCorridas } from "../../panel/api/corridas.js";
import { esperarHasta } from "../../src/util.js";
import { carpetaTemporal, levantarRutas } from "./ayudas.js";

const LARGA = ["-e", "setInterval(() => {}, 1000)"];

const nuevasCorridas = async (comandos) => {
  const archivoLog = path.join(await carpetaTemporal(), "data", "ultima-corrida.log");
  return { corridas: crearCorridas({ raiz: process.cwd(), archivoLog, comandos }), archivoLog };
};

const esperarFin = (corridas) =>
  new Promise((resolver) => {
    const desuscribir = corridas.suscribir((evento, datos) => {
      if (evento !== "fin") return;
      desuscribir();
      resolver(datos);
    });
  });

const leerPrimerEvento = async (base) => {
  const controlador = new AbortController();
  const respuesta = await fetch(`${base}/api/corridas/eventos`, { signal: controlador.signal });
  const lector = respuesta.body.pipeThrough(new TextDecoderStream()).getReader();
  let texto = "";
  while (!texto.includes("\n\n")) texto += (await lector.read()).value;
  controlador.abort();
  const [lineaEvento, lineaDatos] = texto.split("\n");
  return { evento: lineaEvento.replace("event: ", ""), datos: JSON.parse(lineaDatos.replace("data: ", "")) };
};

test("junta stdout y stderr por línea, también las que llegan partidas, y las anota en el log", async () => {
  const { corridas, archivoLog } = await nuevasCorridas({
    sugerir: [
      "-e",
      "process.stdout.write('uno\\ndo'); setTimeout(() => { process.stdout.write('s\\n'); console.error('tres'); process.stdout.write('cuatro'); }, 50)",
    ],
  });
  const fin = esperarFin(corridas);
  corridas.iniciar("sugerir");
  assert.equal((await fin).estado, "ok");
  const { lineas, codigo } = corridas.actual();
  assert.equal(codigo, 0);
  assert.deepEqual(lineas.map(({ texto }) => texto).sort(), ["cuatro", "dos", "tres", "uno"]);
  assert.deepEqual(
    lineas.map(({ n }) => n),
    [1, 2, 3, 4],
  );
  assert.deepEqual((await readFile(archivoLog, "utf8")).split("\n").filter(Boolean).sort(), ["cuatro", "dos", "tres", "uno"]);
});

test("termina en error con el código de salida", async () => {
  const { corridas } = await nuevasCorridas({ start: ["-e", "process.exit(3)"] });
  const fin = esperarFin(corridas);
  corridas.iniciar("start");
  assert.deepEqual(await fin, { estado: "error", codigo: 3, fin: corridas.actual().fin });
});

test("una sola corrida a la vez, aunque se pidan dos juntas", async () => {
  const { corridas } = await nuevasCorridas({ sugerir: LARGA });
  corridas.iniciar("sugerir");
  assert.throws(() => corridas.iniciar("sugerir"), { status: 409 });
  const fin = esperarFin(corridas);
  corridas.cancelar();
  assert.equal((await fin).estado, "cancelada");
});

test("bloquea la edición solo mientras corre sugerir o start", async () => {
  const { corridas } = await nuevasCorridas({ sugerir: LARGA, login: LARGA });
  corridas.iniciar("login");
  assert.doesNotThrow(() => corridas.asegurarLibre());
  let fin = esperarFin(corridas);
  corridas.cancelar();
  await fin;
  corridas.iniciar("sugerir");
  assert.throws(() => corridas.asegurarLibre(), { status: 409 });
  fin = esperarFin(corridas);
  corridas.cancelar();
  await fin;
  assert.doesNotThrow(() => corridas.asegurarLibre());
});

test("guarda como mucho 2000 líneas", async () => {
  const { corridas } = await nuevasCorridas({ sugerir: ["-e", "for (let i = 1; i <= 2005; i++) console.log(i)"] });
  const fin = esperarFin(corridas);
  corridas.iniciar("sugerir");
  await fin;
  const { lineas } = corridas.actual();
  assert.equal(lineas.length, 2000);
  assert.deepEqual(lineas[0], { n: 6, texto: "6" });
  assert.deepEqual(lineas.at(-1), { n: 2005, texto: "2005" });
});

test("rechaza tipos desconocidos y cancelar sin corrida", async () => {
  const { corridas } = await nuevasCorridas({ sugerir: LARGA });
  assert.throws(() => corridas.iniciar("borrar"), { status: 400 });
  assert.throws(() => corridas.iniciar("constructor"), { status: 400 });
  assert.throws(() => corridas.cancelar(), { status: 404 });
  assert.equal(corridas.actual(), null);
});

test("los eventos arrancan con la corrida completa, así una recarga no pierde ni duplica el log", async () => {
  const { corridas } = await nuevasCorridas({
    sugerir: ["-e", "console.log('antes'); setTimeout(() => console.log('despues'), 300)"],
  });
  const servidor = await levantarRutas(rutasDeCorridas({ corridas }));
  try {
    const { status, datos } = await servidor.pedir("POST", "/api/corridas", { tipo: "sugerir" });
    assert.equal(status, 202);
    assert.equal(datos.estado, "corriendo");
    assert.ok(await esperarHasta(() => corridas.actual().lineas.length === 1, { intentos: 40, intervaloMs: 25 }));
    const fin = esperarFin(corridas);
    const primero = await leerPrimerEvento(servidor.base);
    assert.equal(primero.evento, "inicio");
    assert.deepEqual(primero.datos.lineas, [{ n: 1, texto: "antes" }]);
    await fin;
    assert.equal((await servidor.pedir("GET", "/api/corridas/actual")).datos.lineas.length, 2);
  } finally {
    await servidor.cerrar();
  }
});
```

- [ ] **Step 2: Correr y ver que falla**

Run: `node --test test/panel/corridas.test.js`
Expected: FAIL con `Cannot find module '.../panel/api/corridas.js'`.

- [ ] **Step 3: Implementar**

`panel/api/corridas.js`:

```js
import { spawn } from "node:child_process";
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { ErrorApi } from "./http.js";

export const COMANDOS = {
  sugerir: ["src/index.js", "--simular"],
  start: ["src/index.js"],
  login: ["src/login.js"],
};

const BLOQUEAN_EDICION = new Set(["sugerir", "start"]);
const MAXIMO_LINEAS = 2000;

const anotar = (escribir, archivo, texto) => {
  try {
    escribir(archivo, texto);
  } catch (error) {
    console.error(`No pude escribir ${archivo}: ${error.message}`);
  }
};

export const crearCorridas = ({ raiz, archivoLog, comandos = COMANDOS, ejecutable = process.execPath }) => {
  const suscriptores = new Set();
  let corrida = null;
  let proceso = null;
  let cancelando = false;

  const emitir = (evento, datos) => suscriptores.forEach((avisar) => avisar(evento, datos));
  const actual = () => corrida && { ...corrida, lineas: [...corrida.lineas] };
  const enCurso = () => corrida?.estado === "corriendo";

  const agregarLinea = (texto) => {
    if (!enCurso()) return;
    const linea = { n: (corrida.lineas.at(-1)?.n ?? 0) + 1, texto };
    corrida.lineas = [...corrida.lineas, linea].slice(-MAXIMO_LINEAS);
    anotar(appendFileSync, archivoLog, `${texto}\n`);
    emitir("linea", linea);
  };

  const leerSalida = (flujo) => {
    let pendiente = "";
    flujo.setEncoding("utf8");
    flujo.on("data", (texto) => {
      const partes = (pendiente + texto).split(/\r?\n/);
      pendiente = partes.pop();
      partes.forEach(agregarLinea);
    });
    flujo.on("end", () => {
      if (pendiente) agregarLinea(pendiente);
    });
  };

  const estadoFinal = (codigo) => {
    if (cancelando) return "cancelada";
    return codigo === 0 ? "ok" : "error";
  };

  const terminar = (estado, codigo) => {
    if (!enCurso()) return;
    corrida = { ...corrida, estado, codigo, fin: new Date().toISOString() };
    proceso = null;
    emitir("fin", { estado, codigo, fin: corrida.fin });
  };

  const iniciar = (tipo) => {
    if (!Object.hasOwn(comandos, tipo)) throw new ErrorApi(400, `No conozco la corrida "${tipo}"`);
    if (enCurso()) throw new ErrorApi(409, "Ya hay una corrida en curso");
    mkdirSync(path.dirname(archivoLog), { recursive: true });
    anotar(writeFileSync, archivoLog, "");
    cancelando = false;
    corrida = { tipo, estado: "corriendo", lineas: [], inicio: new Date().toISOString(), fin: null, codigo: null };
    proceso = spawn(ejecutable, comandos[tipo], { cwd: raiz, stdio: ["ignore", "pipe", "pipe"] });
    leerSalida(proceso.stdout);
    leerSalida(proceso.stderr);
    proceso.on("error", (error) => {
      agregarLinea(error.message);
      terminar("error", null);
    });
    proceso.on("close", (codigo) => terminar(estadoFinal(codigo), codigo));
    emitir("inicio", actual());
    return actual();
  };

  const cancelar = () => {
    if (!enCurso()) throw new ErrorApi(404, "No hay una corrida en curso");
    cancelando = true;
    proceso.kill("SIGTERM");
    return actual();
  };

  const asegurarLibre = () => {
    if (enCurso() && BLOQUEAN_EDICION.has(corrida.tipo)) {
      throw new ErrorApi(409, "Hay una corrida en curso: esperá a que termine");
    }
  };

  const suscribir = (avisar) => {
    suscriptores.add(avisar);
    return () => suscriptores.delete(avisar);
  };

  return { actual, iniciar, cancelar, asegurarLibre, suscribir };
};

const enviarEvento = (res, evento, datos) => res.write(`event: ${evento}\ndata: ${JSON.stringify(datos)}\n\n`);

export const rutasDeCorridas = ({ corridas }) => [
  {
    metodo: "POST",
    patron: "/api/corridas",
    manejar: ({ cuerpo, res }) => {
      const corrida = corridas.iniciar(cuerpo.tipo);
      res.statusCode = 202;
      return corrida;
    },
  },
  { metodo: "GET", patron: "/api/corridas/actual", manejar: () => corridas.actual() },
  { metodo: "POST", patron: "/api/corridas/actual/cancelar", manejar: () => corridas.cancelar() },
  {
    metodo: "GET",
    patron: "/api/corridas/eventos",
    manejar: ({ req, res }) => {
      res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" });
      enviarEvento(res, "inicio", corridas.actual());
      const desuscribir = corridas.suscribir((evento, datos) => enviarEvento(res, evento, datos));
      req.on("close", desuscribir);
    },
  },
];
```

- [ ] **Step 4: Correr y ver que pasa**

Run: `node --test test/panel/corridas.test.js`
Expected: PASS (7 tests).

- [ ] **Step 5: Stage**

```bash
git add panel/api/corridas.js test/panel/corridas.test.js
```

---

### Task 7: Búsqueda en Coto vía Chrome

**Files:**
- Create: `panel/api/coto.js`
- Create: `panel/api/busqueda.js`
- Test: `test/panel/coto.test.js`, `test/panel/busqueda.test.js`

**Interfaces:**
- Consumes:
  - `abrirChrome`, `conectarNavegador`, `paginaDeCoto` (Task 2) y `llamar(page, "buscar" | "detalle" | "estado", …)` (Task 2).
  - `leerAjustes` (Task 1), `PERFIL_CHROME` y `URL_INICIO` (Task 1).
  - `esperarHasta` (`src/util.js`), `ErrorApi` (Task 3) y `extraerPlu` (Task 4).
  - `corridas.asegurarLibre()` (Task 6).
- Produces:
  - `crearClienteCoto({ archivoAjustes, dependencias? })` devuelve:
    - `buscar(texto) → Promise<[{ plu, nombre, precio, pesable }]>`.
    - `detalle(plu) → Promise<{ plu, nombre, precio, pesable } | null>`.
    - Los fallos de Chrome o de Coto llegan como `ErrorApi(502)`.
    - `dependencias` permite reemplazar `{ abrirChrome, conectarNavegador, paginaDeCoto, llamar, leerAjustes }` en los tests.
  - `rutasDeBusqueda({ coto, corridas })`:
    - `GET /api/buscar?texto=`.
    - `GET /api/producto?ref=`. Si Coto no trae datos, devuelve `{ plu, nombre: null, precio: null, pesable: false }`.

- [ ] **Step 1: Escribir los tests que fallan**

`test/panel/coto.test.js`:

```js
import assert from "node:assert/strict";
import { test } from "node:test";
import { crearClienteCoto } from "../../panel/api/coto.js";
import { AJUSTES_POR_DEFECTO } from "../../src/ajustes.js";
import { esperar } from "../../src/util.js";

const crearFalsos = ({ fallarAlAbrir = 0 } = {}) => {
  const registro = { aperturas: 0, busquedas: [], alDesconectar: null };
  let fallas = fallarAlAbrir;
  const navegador = {
    on: (evento, avisar) => {
      if (evento === "disconnected") registro.alDesconectar = avisar;
    },
  };
  const pagina = { goto: async () => undefined };
  const dependencias = {
    leerAjustes: async () => ({ ...AJUSTES_POR_DEFECTO }),
    abrirChrome: async () => {
      registro.aperturas += 1;
      await esperar(20);
      if (fallas > 0) {
        fallas -= 1;
        throw new Error("Chrome no abrió");
      }
    },
    conectarNavegador: async () => navegador,
    paginaDeCoto: async () => pagina,
    llamar: async (page, metodo, argumentos) => {
      if (metodo === "estado") return { sesion: true, claveBusqueda: true };
      if (metodo === "detalle") return argumentos.plu === "00566998" ? { plu: argumentos.plu, nombre: "Shampoo", precio: 1, pesable: false } : null;
      registro.busquedas.push(argumentos);
      return [{ plu: "00000001", nombre: argumentos.texto, precio: 10, pesable: false }];
    },
  };
  return { registro, coto: crearClienteCoto({ archivoAjustes: "no-se-usa.json", dependencias }) };
};

test("comparte una sola apertura de Chrome entre búsquedas simultáneas", async () => {
  const { registro, coto } = crearFalsos();
  const [leche, pan] = await Promise.all([coto.buscar("leche"), coto.buscar("pan")]);
  assert.equal(registro.aperturas, 1);
  assert.equal(leche[0].nombre, "leche");
  assert.equal(pan[0].nombre, "pan");
});

test("pasa la sucursal, la clave de los ajustes y un límite de 10", async () => {
  const { registro, coto } = crearFalsos();
  await coto.buscar("yerba");
  assert.deepEqual(registro.busquedas, [{ texto: "yerba", sucursal: "090", clave: null, limite: 10 }]);
});

test("si Chrome falla responde 502 y la próxima vez lo vuelve a intentar", async () => {
  const { registro, coto } = crearFalsos({ fallarAlAbrir: 1 });
  await assert.rejects(coto.buscar("leche"), { status: 502 });
  assert.equal((await coto.buscar("leche")).length, 1);
  assert.equal(registro.aperturas, 2);
});

test("si se desconecta, la próxima búsqueda vuelve a conectar", async () => {
  const { registro, coto } = crearFalsos();
  await coto.buscar("leche");
  registro.alDesconectar();
  await coto.buscar("leche");
  assert.equal(registro.aperturas, 2);
});

test("trae el detalle de un PLU o null si Coto no lo conoce", async () => {
  const { coto } = crearFalsos();
  assert.equal((await coto.detalle("00566998")).nombre, "Shampoo");
  assert.equal(await coto.detalle("00000001"), null);
});
```

`test/panel/busqueda.test.js`:

```js
import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { rutasDeBusqueda } from "../../panel/api/busqueda.js";
import { ErrorApi } from "../../panel/api/http.js";
import { levantarRutas } from "./ayudas.js";

const pedidos = { detalle: [] };
const coto = {
  buscar: async (texto) => [{ plu: "00251876", nombre: `Resultado de ${texto}`, precio: 1500, pesable: false }],
  detalle: async (plu) => {
    pedidos.detalle.push(plu);
    return plu === "00566998" ? { plu, nombre: "Shampoo ELVIVE", precio: 11990.99, pesable: false } : null;
  },
};
const corridas = {
  ocupada: false,
  asegurarLibre() {
    if (this.ocupada) throw new ErrorApi(409, "Hay una corrida en curso");
  },
};

let servidor;

before(async () => {
  servidor = await levantarRutas(rutasDeBusqueda({ coto, corridas }));
});

after(() => servidor.cerrar());

beforeEach(() => {
  corridas.ocupada = false;
  pedidos.detalle = [];
});

test("busca en Coto con el texto recortado", async () => {
  const { status, datos } = await servidor.pedir("GET", `/api/buscar?texto=${encodeURIComponent("  leche ")}`);
  assert.equal(status, 200);
  assert.equal(datos[0].nombre, "Resultado de leche");
  assert.equal((await servidor.pedir("GET", "/api/buscar?texto=%20")).status, 400);
});

test("resuelve un link o PLU y completa con null si Coto no lo conoce", async () => {
  const link = "https://www.coto.com.ar/productos/shampoo/_/R-00566998-00566998-200";
  assert.deepEqual((await servidor.pedir("GET", `/api/producto?ref=${encodeURIComponent(link)}`)).datos, {
    plu: "00566998",
    nombre: "Shampoo ELVIVE",
    precio: 11990.99,
    pesable: false,
  });
  assert.deepEqual((await servidor.pedir("GET", "/api/producto?ref=1")).datos, {
    plu: "00000001",
    nombre: null,
    precio: null,
    pesable: false,
  });
  assert.deepEqual(pedidos.detalle, ["00566998", "00000001"]);
  assert.equal((await servidor.pedir("GET", "/api/producto?ref=leche")).status, 400);
});

test("no busca mientras corre sugerir o start", async () => {
  corridas.ocupada = true;
  assert.equal((await servidor.pedir("GET", "/api/buscar?texto=leche")).status, 409);
  assert.equal((await servidor.pedir("GET", "/api/producto?ref=566998")).status, 409);
});
```

- [ ] **Step 2: Correr y ver que fallan**

Run: `node --test test/panel/coto.test.js test/panel/busqueda.test.js`
Expected: FAIL con `Cannot find module` para `panel/api/coto.js` y `panel/api/busqueda.js`.

- [ ] **Step 3: Implementar**

`panel/api/coto.js`:

```js
import { leerAjustes } from "../../src/ajustes.js";
import { PERFIL_CHROME, URL_INICIO } from "../../src/constantes.js";
import { llamar } from "../../src/coto.js";
import { abrirChrome, conectarNavegador, paginaDeCoto } from "../../src/navegador.js";
import { esperarHasta } from "../../src/util.js";
import { ErrorApi } from "./http.js";

const DEPENDENCIAS = { abrirChrome, conectarNavegador, paginaDeCoto, llamar, leerAjustes };

export const crearClienteCoto = ({ archivoAjustes, dependencias = {} }) => {
  const usar = { ...DEPENDENCIAS, ...dependencias };
  let conexion = null;

  const conectarChrome = async (chrome) => {
    await usar.abrirChrome(chrome, URL_INICIO);
    const navegador = await usar.conectarNavegador(chrome);
    navegador.on("disconnected", () => {
      conexion = null;
    });
    return navegador;
  };

  const obtenerNavegador = (chrome) => {
    conexion ??= conectarChrome(chrome).catch((error) => {
      conexion = null;
      throw error;
    });
    return conexion;
  };

  const tieneClave = async (page, ajustes) =>
    Boolean(ajustes.claveBusqueda) || (await usar.llamar(page, "estado")).claveBusqueda;

  const esperarClave = (page, ajustes, intentos) =>
    esperarHasta(() => tieneClave(page, ajustes), { intentos, intervaloMs: 500 });

  const prepararPagina = async () => {
    const ajustes = await usar.leerAjustes(archivoAjustes);
    const chrome = { app: ajustes.appChrome, perfil: PERFIL_CHROME, puerto: ajustes.puertoChrome };
    const navegador = await obtenerNavegador(chrome);
    const page = await usar.paginaDeCoto(navegador, URL_INICIO, { alFrente: false, navegar: false });
    if (await esperarClave(page, ajustes, 6)) return { page, ajustes };
    await page.goto(URL_INICIO, { waitUntil: "domcontentloaded" });
    if (await esperarClave(page, ajustes, 30)) return { page, ajustes };
    throw new ErrorApi(502, "No pude leer la clave de búsqueda de Coto. Probá de nuevo en unos segundos.");
  };

  const conPagina = async (accion) => {
    try {
      return await accion(await prepararPagina());
    } catch (error) {
      throw error instanceof ErrorApi ? error : new ErrorApi(502, `No pude hablar con Coto: ${error.message}`);
    }
  };

  return {
    buscar: (texto) =>
      conPagina(({ page, ajustes }) =>
        usar.llamar(page, "buscar", { texto, sucursal: ajustes.sucursal, clave: ajustes.claveBusqueda, limite: 10 }),
      ),
    detalle: (plu) => conPagina(({ page }) => usar.llamar(page, "detalle", { plu })),
  };
};
```

`panel/api/busqueda.js`:

```js
import { ErrorApi } from "./http.js";
import { extraerPlu } from "./plu.js";

export const rutasDeBusqueda = ({ coto, corridas }) => [
  {
    metodo: "GET",
    patron: "/api/buscar",
    manejar: ({ consulta }) => {
      corridas.asegurarLibre();
      const texto = (consulta.get("texto") ?? "").trim();
      if (!texto) throw new ErrorApi(400, "Escribí qué querés buscar");
      return coto.buscar(texto);
    },
  },
  {
    metodo: "GET",
    patron: "/api/producto",
    manejar: async ({ consulta }) => {
      corridas.asegurarLibre();
      const plu = extraerPlu(consulta.get("ref") ?? "");
      if (!plu) throw new ErrorApi(400, "No reconozco ese PLU o link");
      return (await coto.detalle(plu)) ?? { plu, nombre: null, precio: null, pesable: false };
    },
  },
];
```

- [ ] **Step 4: Correr y ver que pasan**

Run: `node --test test/panel/coto.test.js test/panel/busqueda.test.js`
Expected: PASS (5 + 3 tests).

- [ ] **Step 5: Stage**

```bash
git add panel/api/coto.js panel/api/busqueda.js test/panel/coto.test.js test/panel/busqueda.test.js
```

---

### Task 8: Vite, plugin y armado de la API

**Files:**
- Modify: `package.json` (dependencias de desarrollo y scripts)
- Create: `vite.config.js`, `vitest.config.js`, `panel/tsconfig.json`, `panel/index.html`
- Create: `panel/api/index.js`, `panel/api/plugin.js`
- Create: `panel/src/main.tsx`, `panel/src/App.tsx` (mínimo; se completa en la Task 10)
- Test: `test/panel/api.test.js`

**Interfaces:**
- Consumes:
  - `rutasDeProductos`, `rutasDeAjustes`, `rutasDeReporte`, `rutasDeCorridas`, `rutasDeBusqueda`, `crearRouter`, `crearCorridas` y `crearClienteCoto` (Tasks 3 a 7).
  - Las constantes de `src/constantes.js`.
- Produces:
  - `crearApi({ archivoProductos, archivoAjustes, carpetaDatos, corridas, coto })`: middleware `(req, res, siguiente)`.
  - `panelApi()`: plugin de Vite.
  - Scripts:
    - `npm run panel`: abre el navegador.
    - `npm run tipos`: `tsc` sobre `panel/`.
    - `npm test`: `node --test` y después `vitest run`.

- [ ] **Step 1: Instalar dependencias**

Run:

```bash
npm install --save-dev vite@^8.3.3 @vitejs/plugin-react@^6.1.2 react@^19.3.0 react-dom@^19.3.0 clsx@^2.1.1 typescript@~5.9.3 @types/react@^19.3.0 @types/react-dom@^19.3.0 vitest@^4.1.11 jsdom@^28.1.0 @testing-library/react@^16.3.3 @testing-library/dom@^10.4.2 @testing-library/user-event@^14.6.7
```

Expected: termina sin errores de `engines` ni de peers.

- [ ] **Step 2: Scripts**

En `package.json`, el bloque `scripts` queda:

```json
  "scripts": {
    "start": "node src/index.js",
    "login": "node src/login.js",
    "sugerir": "node src/index.js --simular",
    "probar": "node src/index.js --archivo ejemplos/lista.txt --simular",
    "panel": "vite --open",
    "tipos": "tsc -p panel",
    "test": "node --test && vitest run"
  },
```

- [ ] **Step 3: Escribir el test de integración que falla**

`test/panel/api.test.js`:

```js
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { crearCorridas } from "../../panel/api/corridas.js";
import { crearApi } from "../../panel/api/index.js";
import { carpetaTemporal, levantar } from "./ayudas.js";

test("la API completa responde desde sus archivos y deja pasar lo que no es /api", async () => {
  const carpeta = await carpetaTemporal();
  const contexto = {
    archivoProductos: path.join(carpeta, "productos.json"),
    archivoAjustes: path.join(carpeta, "ajustes.json"),
    carpetaDatos: path.join(carpeta, "data"),
    corridas: crearCorridas({ raiz: carpeta, archivoLog: path.join(carpeta, "data", "ultima-corrida.log") }),
    coto: { buscar: async () => [], detalle: async () => null },
  };
  await writeFile(contexto.archivoProductos, JSON.stringify({ pan: { ignorar: true } }));
  const servidor = await levantar(crearApi(contexto));
  try {
    assert.deepEqual((await servidor.pedir("GET", "/api/productos")).datos, [{ clave: "pan", ignorar: true }]);
    assert.equal((await servidor.pedir("GET", "/api/ajustes")).datos.sucursal, "090");
    assert.equal((await servidor.pedir("GET", "/api/reporte")).datos, null);
    assert.equal((await servidor.pedir("GET", "/api/corridas/actual")).datos, null);
    assert.deepEqual((await servidor.pedir("GET", "/api/buscar?texto=leche")).datos, []);
    assert.equal((await fetch(`${servidor.base}/index.html`)).status, 418);
  } finally {
    await servidor.cerrar();
  }
});
```

- [ ] **Step 4: Correr y ver que falla**

Run: `node --test test/panel/api.test.js`
Expected: FAIL con `Cannot find module '.../panel/api/index.js'`.

- [ ] **Step 5: Implementar la API y el plugin**

`panel/api/index.js`:

```js
import { rutasDeAjustes } from "./ajustes.js";
import { rutasDeBusqueda } from "./busqueda.js";
import { rutasDeCorridas } from "./corridas.js";
import { rutasDeProductos } from "./productos.js";
import { rutasDeReporte } from "./reporte.js";
import { crearRouter } from "./rutas.js";

export const crearApi = (contexto) =>
  crearRouter([
    ...rutasDeProductos(contexto),
    ...rutasDeAjustes(contexto),
    ...rutasDeReporte(contexto),
    ...rutasDeCorridas(contexto),
    ...rutasDeBusqueda(contexto),
  ]);
```

`panel/api/plugin.js`:

```js
import path from "node:path";
import { ARCHIVO_AJUSTES, ARCHIVO_PRODUCTOS, CARPETA_DATOS, RAIZ } from "../../src/constantes.js";
import { crearClienteCoto } from "./coto.js";
import { crearCorridas } from "./corridas.js";
import { crearApi } from "./index.js";

export const panelApi = () => ({
  name: "coto-panel-api",
  configureServer: (server) => {
    const corridas = crearCorridas({ raiz: RAIZ, archivoLog: path.join(CARPETA_DATOS, "ultima-corrida.log") });
    const coto = crearClienteCoto({ archivoAjustes: ARCHIVO_AJUSTES });
    server.middlewares.use(
      crearApi({
        archivoProductos: ARCHIVO_PRODUCTOS,
        archivoAjustes: ARCHIVO_AJUSTES,
        carpetaDatos: CARPETA_DATOS,
        corridas,
        coto,
      }),
    );
  },
});
```

`vite.config.js`:

```js
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { panelApi } from "./panel/api/plugin.js";

export default defineConfig({
  root: "panel",
  plugins: [react(), panelApi()],
  server: { host: "127.0.0.1" },
});
```

`vitest.config.js`:

```js
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  test: {
    include: ["panel/src/**/*.test.{ts,tsx}"],
    environment: "jsdom",
    passWithNoTests: true,
  },
});
```

`panel/tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "strict": true,
    "noEmit": true,
    "isolatedModules": true,
    "skipLibCheck": true,
    "types": ["vite/client"]
  },
  "include": ["src"]
}
```

`panel/index.html`:

```html
<!doctype html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Compras Coto</title>
  </head>
  <body>
    <div id="raiz"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

`panel/src/main.tsx`:

```tsx
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";

const contenedor = document.getElementById("raiz");

if (contenedor) {
  createRoot(contenedor).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
```

`panel/src/App.tsx` (provisorio, la Task 10 lo reemplaza):

```tsx
const App = () => <h1>Compras Coto</h1>;

export default App;
```

- [ ] **Step 6: Correr tests y tipos**

Run: `npm test && npm run tipos`
Expected: PASS en `node --test`. `vitest run` sale con "No test files found" y código 0. `tsc` sin errores.

- [ ] **Step 7: Probar el server real**

Run (en segundo plano): `npx vite --port 5199 --strictPort`
Después:

```bash
curl -s http://127.0.0.1:5199/api/productos | head -c 300
```

Expected: un JSON que empieza con `[{"clave":"acondicionador","plu":"00560519",…`. Si devuelve `[]`, Vite resolvió mal `import.meta.url` de `src/constantes.js` al empaquetar la config: cambiá el script a `"panel": "vite --open --configLoader runner"`, levantá con `npx vite --configLoader runner --port 5199 --strictPort` y repetí.

```bash
curl -s -o /dev/null -w "%{http_code}\n" -X POST http://127.0.0.1:5199/api/corridas -H "Content-Type: application/json" -d '{"tipo":"login"}'
```

Expected: `403` (no trae `Origin` del panel).

```bash
curl -s http://127.0.0.1:5199/ | grep -c 'id="raiz"'
```

Expected: `1`. Pará el server.

- [ ] **Step 8: Stage**

```bash
git add package.json package-lock.json vite.config.js vitest.config.js panel/tsconfig.json panel/index.html panel/api/index.js panel/api/plugin.js panel/src/main.tsx panel/src/App.tsx test/panel/api.test.js
```

---

### Task 9: Front: tipos, cliente de la API y funciones puras

**Files:**
- Create: `panel/src/tipos.ts`, `panel/src/api.ts`, `panel/src/etiquetas.ts`
- Create: `panel/src/formato.ts`, `panel/src/navegacion.ts`, `panel/src/productos.ts`
- Test: `panel/src/formato.test.ts`, `panel/src/navegacion.test.ts`, `panel/src/productos.test.ts`

**Interfaces:**
- Consumes: la forma de la API de las Tasks 3 a 7.
- Produces:
  - `tipos.ts`:
    - Productos: `ProductoMapeado`, `ProductoIgnorado`, `Producto`, `MapeoGuardable`, `ProductoGuardable`.
    - Ajustes y búsqueda: `Ajustes`, `ResultadoBusqueda`, `DetalleProducto`.
    - Corridas: `TipoCorrida`, `EstadoCorrida`, `LineaLog`, `FinCorrida`, `Corrida`.
    - Reporte: `EstadoResultado`, `ResultadoReporte`, `Reporte`.
    - Generales: `Errores` (`Partial<Record<string, string>>`) y `Tono` (`"ok" | "aviso" | "error" | "neutro"`).
  - `api.ts`:
    - `class ErrorApi extends Error { status: number; campos: Errores }` y `aErrorApi(causa: unknown): ErrorApi`.
    - `api` con los métodos `productos`, `guardarProducto(clave, cuerpo)`, `borrarProducto(clave)`, `ajustes`, `guardarAjustes(ajustes)`, `buscar(texto)`, `producto(referencia)`, `iniciarCorrida(tipo)`, `cancelarCorrida`, `reporte`.
  - `etiquetas.ts`:
    - `NOMBRE_CORRIDA: Record<TipoCorrida, string>`.
    - `ESTADO_CORRIDA: Record<EstadoCorrida, { texto, tono }>`.
    - `ESTADO_RESULTADO: Record<EstadoResultado, { texto, tono }>`.
  - `formato.ts`: `formatearPesos(n)`, `textoCantidad(cantidad?, pesable)`, `formatearDuracion(ms)`, `formatearFecha(iso)`.
  - `navegacion.ts`:
    - `type Pestana = "productos" | "ajustes" | "corridas"`.
    - `leerHash(hash) → { pestana, parametros: URLSearchParams }`.
    - `armarHash(pestana, parametros?) → string`.
    - `useNavegacion() → { pestana, parametros, ir(pestana, parametros?) }`.
  - `productos.ts`:
    - `type Filtro = "revisar" | "todos" | "ignorados"`.
    - `esIgnorado(p): p is ProductoIgnorado` y `esParaRevisar(p): boolean`.
    - `contarPorFiltro(lista)`, `filtroInicial(lista)` y `filtrarProductos(lista, filtro, texto)`.
    - `ordenarPorClave(lista)`, `reemplazarProducto(lista, producto)` y `sinRevisar(producto): MapeoGuardable`.

- [ ] **Step 1: Tipos y cliente de la API**

`panel/src/tipos.ts`:

```ts
export interface ProductoMapeado {
  clave: string;
  plu: string;
  nombre: string;
  pesable: boolean;
  cantidad?: number;
  revisar?: boolean;
  ignorar?: false;
}

export interface ProductoIgnorado {
  clave: string;
  ignorar: true;
}

export type Producto = ProductoMapeado | ProductoIgnorado;

export interface MapeoGuardable {
  plu: string;
  nombre: string;
  pesable: boolean;
  cantidad?: number;
}

export type ProductoGuardable = MapeoGuardable | { ignorar: true };

export interface Ajustes {
  listaRecordatorios: string;
  sucursal: string;
  appChrome: string;
  puertoChrome: number;
  esperaLoginMinutos: number;
  guardarNuevos: boolean;
  pausaEntreProductosMs: number;
  claveBusqueda: string | null;
}

export interface ResultadoBusqueda {
  plu: string;
  nombre: string;
  precio: number | null;
  pesable: boolean;
}

export interface DetalleProducto {
  plu: string;
  nombre: string | null;
  precio: number | null;
  pesable: boolean;
}

export type TipoCorrida = "sugerir" | "start" | "login";

export type EstadoCorrida = "corriendo" | "ok" | "error" | "cancelada";

export interface LineaLog {
  n: number;
  texto: string;
}

export interface FinCorrida {
  estado: EstadoCorrida;
  codigo: number | null;
  fin: string;
}

export interface Corrida {
  tipo: TipoCorrida;
  estado: EstadoCorrida;
  lineas: LineaLog[];
  inicio: string;
  fin: string | null;
  codigo: number | null;
}

export type EstadoResultado = "mapeado" | "nuevo" | "noEncontrado" | "ignorado" | "error";

export interface ResultadoReporte {
  id: string;
  clave: string;
  original: string;
  estado: EstadoResultado;
  cantidad?: number | null;
  producto?: { plu: string; nombre: string; pesable?: boolean };
  mensaje?: string;
}

export interface Reporte {
  fecha: string;
  resumen: string;
  total: number;
  simulado: boolean;
  resultados: ResultadoReporte[];
}

export type Errores = Partial<Record<string, string>>;

export type Tono = "ok" | "aviso" | "error" | "neutro";
```

`panel/src/api.ts`:

```ts
import type {
  Ajustes,
  Corrida,
  DetalleProducto,
  Errores,
  Producto,
  ProductoGuardable,
  Reporte,
  ResultadoBusqueda,
  TipoCorrida,
} from "./tipos";

export class ErrorApi extends Error {
  status: number;
  campos: Errores;

  constructor(status: number, mensaje: string, campos: Errores = {}) {
    super(mensaje);
    this.status = status;
    this.campos = campos;
  }
}

interface CuerpoDeError {
  error?: string;
  campos?: Errores;
}

const SIN_CONEXION = "El panel no responde. ¿Sigue corriendo npm run panel?";

export const aErrorApi = (causa: unknown) =>
  causa instanceof ErrorApi ? causa : new ErrorApi(0, causa instanceof Error ? causa.message : String(causa));

const opcionesPara = (metodo: string, cuerpo: unknown): RequestInit =>
  metodo === "GET"
    ? {}
    : { method: metodo, headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo ?? {}) };

const pedir = async <T>(metodo: string, ruta: string, cuerpo?: unknown): Promise<T> => {
  const respuesta = await fetch(`/api${ruta}`, opcionesPara(metodo, cuerpo)).catch(() => {
    throw new ErrorApi(0, SIN_CONEXION);
  });
  const datos: unknown = await respuesta.json().catch(() => null);
  if (respuesta.ok) return datos as T;
  const { error = "Algo salió mal", campos = {} } = (datos ?? {}) as CuerpoDeError;
  throw new ErrorApi(respuesta.status, error, campos);
};

const codificar = encodeURIComponent;

export const api = {
  productos: () => pedir<Producto[]>("GET", "/productos"),
  guardarProducto: (clave: string, cuerpo: ProductoGuardable) =>
    pedir<Producto>("PUT", `/productos/${codificar(clave)}`, cuerpo),
  borrarProducto: (clave: string) => pedir<null>("DELETE", `/productos/${codificar(clave)}`),
  ajustes: () => pedir<Ajustes>("GET", "/ajustes"),
  guardarAjustes: (ajustes: Ajustes) => pedir<Ajustes>("PUT", "/ajustes", ajustes),
  buscar: (texto: string) => pedir<ResultadoBusqueda[]>("GET", `/buscar?texto=${codificar(texto)}`),
  producto: (referencia: string) => pedir<DetalleProducto>("GET", `/producto?ref=${codificar(referencia)}`),
  iniciarCorrida: (tipo: TipoCorrida) => pedir<Corrida>("POST", "/corridas", { tipo }),
  cancelarCorrida: () => pedir<Corrida>("POST", "/corridas/actual/cancelar"),
  reporte: () => pedir<Reporte | null>("GET", "/reporte"),
};
```

`panel/src/etiquetas.ts`:

```ts
import type { EstadoCorrida, EstadoResultado, TipoCorrida, Tono } from "./tipos";

interface Etiqueta {
  texto: string;
  tono: Tono;
}

export const NOMBRE_CORRIDA: Record<TipoCorrida, string> = {
  sugerir: "Sugerir",
  start: "Llenar carrito",
  login: "Iniciar sesión",
};

export const ESTADO_CORRIDA: Record<EstadoCorrida, Etiqueta> = {
  corriendo: { texto: "Corriendo", tono: "aviso" },
  ok: { texto: "Terminó bien", tono: "ok" },
  error: { texto: "Terminó con error", tono: "error" },
  cancelada: { texto: "Cancelada", tono: "neutro" },
};

export const ESTADO_RESULTADO: Record<EstadoResultado, Etiqueta> = {
  mapeado: { texto: "OK", tono: "ok" },
  nuevo: { texto: "NUEVO", tono: "aviso" },
  noEncontrado: { texto: "NO ENCONTRADO", tono: "error" },
  ignorado: { texto: "IGNORADO", tono: "neutro" },
  error: { texto: "ERROR", tono: "error" },
};
```

- [ ] **Step 2: Escribir los tests de las funciones puras**

`panel/src/formato.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { formatearDuracion, formatearPesos, textoCantidad } from "./formato";

describe("formato", () => {
  it("formatea pesos argentinos", () => {
    expect(formatearPesos(62400.98)).toBe("$62.400,98");
  });

  it("muestra kilos para pesables y unidades para el resto", () => {
    expect(textoCantidad(1.5, true)).toBe("1,5 kg");
    expect(textoCantidad(undefined, true)).toBe("1 kg");
    expect(textoCantidad(2, false)).toBe("x2");
    expect(textoCantidad(undefined, false)).toBe("x1");
  });

  it("formatea duraciones como m:ss", () => {
    expect(formatearDuracion(42_000)).toBe("0:42");
    expect(formatearDuracion(70_500)).toBe("1:10");
    expect(formatearDuracion(-5)).toBe("0:00");
  });
});
```

`panel/src/navegacion.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { armarHash, leerHash } from "./navegacion";

describe("navegación por hash", () => {
  it("lee la pestaña y los parámetros", () => {
    const { pestana, parametros } = leerHash("#/productos?editar=jugo%20de%20naranja");
    expect(pestana).toBe("productos");
    expect(parametros.get("editar")).toBe("jugo de naranja");
  });

  it("vuelve a productos si el hash no es conocido", () => {
    expect(leerHash("").pestana).toBe("productos");
    expect(leerHash("#/otra").pestana).toBe("productos");
    expect(leerHash("#/ajustes").pestana).toBe("ajustes");
  });

  it("arma el hash con y sin parámetros", () => {
    expect(armarHash("ajustes")).toBe("#/ajustes");
    expect(armarHash("productos", { agregar: "salsa rancha" })).toBe("#/productos?agregar=salsa+rancha");
    expect(leerHash(armarHash("productos", { agregar: "salsa rancha" })).parametros.get("agregar")).toBe("salsa rancha");
  });
});
```

`panel/src/productos.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import {
  contarPorFiltro,
  filtrarProductos,
  filtroInicial,
  reemplazarProducto,
  sinRevisar,
} from "./productos";
import type { Producto } from "./tipos";

const productos: Producto[] = [
  { clave: "azucar", plu: "00614276", nombre: "Azúcar La Campechana 1kg", pesable: false, revisar: true },
  { clave: "banana", plu: "00000446", nombre: "Banana Cavendish X Kg", pesable: true },
  { clave: "vino", ignorar: true },
];

const claves = (lista: Producto[]) => lista.map(({ clave }) => clave);

describe("productos", () => {
  it("cuenta por filtro", () => {
    expect(contarPorFiltro(productos)).toEqual({ revisar: 1, todos: 3, ignorados: 1 });
  });

  it("filtra por estado y por texto sin importar tildes ni mayúsculas", () => {
    expect(claves(filtrarProductos(productos, "revisar", ""))).toEqual(["azucar"]);
    expect(claves(filtrarProductos(productos, "todos", "AZÚCAR"))).toEqual(["azucar"]);
    expect(claves(filtrarProductos(productos, "todos", "446"))).toEqual(["banana"]);
    expect(claves(filtrarProductos(productos, "ignorados", ""))).toEqual(["vino"]);
  });

  it("arranca en para revisar solo si hay alguno", () => {
    expect(filtroInicial(productos)).toBe("revisar");
    expect(filtroInicial(productos.slice(1))).toBe("todos");
  });

  it("reemplaza o agrega manteniendo el orden por clave", () => {
    expect(claves(reemplazarProducto(productos, { clave: "arroz", ignorar: true }))).toEqual([
      "arroz",
      "azucar",
      "banana",
      "vino",
    ]);
    const reemplazados = reemplazarProducto(productos, { clave: "vino", plu: "1", nombre: "Vino", pesable: false });
    expect(reemplazados).toHaveLength(3);
    expect(reemplazados[2]).toEqual({ clave: "vino", plu: "1", nombre: "Vino", pesable: false });
  });

  it("sinRevisar quita la marca y conserva la cantidad", () => {
    expect(
      sinRevisar({ clave: "leche", plu: "1", nombre: "Leche", pesable: false, cantidad: 2, revisar: true }),
    ).toEqual({ plu: "1", nombre: "Leche", pesable: false, cantidad: 2 });
    expect(sinRevisar({ clave: "pan", plu: "2", nombre: "Pan", pesable: false })).toEqual({
      plu: "2",
      nombre: "Pan",
      pesable: false,
    });
  });
});
```

- [ ] **Step 3: Correr y ver que fallan**

Run: `npx vitest run`
Expected: FAIL con `Failed to resolve import "./formato"` (y lo mismo para `./navegacion` y `./productos`).

- [ ] **Step 4: Implementar**

`panel/src/formato.ts`:

```ts
export const formatearPesos = (valor: number) =>
  `$${valor.toLocaleString("es-AR", { maximumFractionDigits: 2 })}`;

export const textoCantidad = (cantidad: number | undefined, pesable: boolean) => {
  const valor = cantidad ?? 1;
  return pesable ? `${valor.toLocaleString("es-AR")} kg` : `x${valor}`;
};

export const formatearDuracion = (milisegundos: number) => {
  const segundos = Math.max(0, Math.floor(milisegundos / 1000));
  return `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, "0")}`;
};

export const formatearFecha = (iso: string) =>
  new Date(iso).toLocaleString("es-AR", {
    weekday: "short",
    day: "numeric",
    month: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
```

`panel/src/navegacion.ts`:

```ts
import { useCallback, useEffect, useState } from "react";

export type Pestana = "productos" | "ajustes" | "corridas";

interface Ubicacion {
  pestana: Pestana;
  parametros: URLSearchParams;
}

const PESTANAS: Pestana[] = ["productos", "ajustes", "corridas"];

export const leerHash = (hash: string): Ubicacion => {
  const [ruta = "", consulta = ""] = hash.replace(/^#\/?/, "").split("?");
  const pestana = PESTANAS.find((candidata) => candidata === ruta) ?? "productos";
  return { pestana, parametros: new URLSearchParams(consulta) };
};

export const armarHash = (pestana: Pestana, parametros: Record<string, string> = {}) => {
  const consulta = new URLSearchParams(parametros).toString();
  return consulta ? `#/${pestana}?${consulta}` : `#/${pestana}`;
};

export const useNavegacion = () => {
  const [ubicacion, setUbicacion] = useState(() => leerHash(window.location.hash));

  useEffect(() => {
    const alCambiar = () => setUbicacion(leerHash(window.location.hash));
    window.addEventListener("hashchange", alCambiar);
    return () => window.removeEventListener("hashchange", alCambiar);
  }, []);

  const ir = useCallback((pestana: Pestana, parametros?: Record<string, string>) => {
    window.location.hash = armarHash(pestana, parametros);
  }, []);

  return { ...ubicacion, ir };
};
```

`panel/src/productos.ts`:

```ts
import type { MapeoGuardable, Producto, ProductoIgnorado, ProductoMapeado } from "./tipos";

export type Filtro = "revisar" | "todos" | "ignorados";

export const esIgnorado = (producto: Producto): producto is ProductoIgnorado => producto.ignorar === true;

export const esParaRevisar = (producto: Producto) => !esIgnorado(producto) && producto.revisar === true;

const CUMPLE_FILTRO: Record<Filtro, (producto: Producto) => boolean> = {
  revisar: esParaRevisar,
  todos: () => true,
  ignorados: esIgnorado,
};

const sinTildes = (texto: string) =>
  texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();

const textoBuscable = (producto: Producto) =>
  sinTildes(esIgnorado(producto) ? producto.clave : `${producto.clave} ${producto.nombre} ${producto.plu}`);

export const contarPorFiltro = (productos: Producto[]): Record<Filtro, number> => ({
  revisar: productos.filter(esParaRevisar).length,
  todos: productos.length,
  ignorados: productos.filter(esIgnorado).length,
});

export const filtroInicial = (productos: Producto[]): Filtro => (productos.some(esParaRevisar) ? "revisar" : "todos");

export const filtrarProductos = (productos: Producto[], filtro: Filtro, texto: string) => {
  const buscado = sinTildes(texto);
  return productos.filter((producto) => CUMPLE_FILTRO[filtro](producto) && textoBuscable(producto).includes(buscado));
};

export const ordenarPorClave = (productos: Producto[]) =>
  [...productos].sort((a, b) => a.clave.localeCompare(b.clave));

export const reemplazarProducto = (productos: Producto[], producto: Producto) =>
  ordenarPorClave([...productos.filter(({ clave }) => clave !== producto.clave), producto]);

export const sinRevisar = ({ plu, nombre, pesable, cantidad }: ProductoMapeado): MapeoGuardable => ({
  plu,
  nombre,
  pesable,
  ...(cantidad === undefined ? {} : { cantidad }),
});
```

- [ ] **Step 5: Correr tests y tipos**

Run: `npx vitest run && npm run tipos`
Expected: PASS (3 archivos, 11 tests) y `tsc` sin errores.

- [ ] **Step 6: Stage**

```bash
git add panel/src/tipos.ts panel/src/api.ts panel/src/etiquetas.ts panel/src/formato.ts panel/src/formato.test.ts panel/src/navegacion.ts panel/src/navegacion.test.ts panel/src/productos.ts panel/src/productos.test.ts
```

---

### Task 10: Front: contextos, componentes base y barra

**Files:**
- Create: `panel/src/tokens.css`
- Create: `panel/src/contexto/crearContexto.ts`, `panel/src/contexto/CorridaContext.tsx`, `panel/src/contexto/ProductosContext.tsx`
- Create: `panel/src/hooks/useCarga.ts`, `panel/src/hooks/useCorrida.ts`, `panel/src/hooks/useProductos.ts`
- Create: `panel/src/componentes/Boton/Boton.tsx` + `Boton.module.css`
- Create: `panel/src/componentes/Estado/Estado.tsx` + `Estado.module.css`
- Create: `panel/src/componentes/Aviso/Aviso.tsx` + `Aviso.module.css`
- Create: `panel/src/componentes/Campo/Campo.tsx`, `panel/src/componentes/Campo/Casilla.tsx` + `Campo.module.css`
- Create: `panel/src/componentes/Oculto/Oculto.tsx` + `Oculto.module.css`
- Create: `panel/src/App.module.css`
- Create (provisorios, los reemplazan las Tasks 11, 13 y 14): `panel/src/paginas/Productos/Productos.tsx`, `panel/src/paginas/Ajustes/Ajustes.tsx`, `panel/src/paginas/Corridas/Corridas.tsx`
- Modify: `panel/src/App.tsx` (reemplazo completo), `panel/src/main.tsx` (importa `tokens.css`)

**Interfaces:**
- Consumes:
  - De `api.ts`: `api`, `aErrorApi` y `ErrorApi`.
  - De `productos.ts`: `reemplazarProducto` y `contarPorFiltro`.
  - `useNavegacion` y `armarHash` (`navegacion.ts`), `NOMBRE_CORRIDA` (`etiquetas.ts`) y los tipos de `tipos.ts`.
- Produces:
  - Contextos:
    - `crearContexto<T>(nombre) → readonly [Provider, usarContexto]`.
    - `ProveedorCorrida`, `ProveedorValorCorrida` y `useCorridaActual(): ValorCorrida`, donde `ValorCorrida = { corrida, conectado, terminadas, enCurso, bloqueaEdicion, iniciar(tipo), cancelar() }`.
    - `ProveedorProductos`, `ProveedorValorProductos` y `useProductosActuales(): ValorProductos`, donde `ValorProductos = { productos, cargando, error, guardar(clave, cuerpo), borrar(clave) }`.
  - `useCarga<T>(cargar, dependencias) → { datos: T | null, setDatos, cargando, error: ErrorApi | null }`.
  - Componentes:
    - `Boton` (props de `<button>` + `variante?: "primario" | "secundario" | "peligro" | "texto"`). Exporta el tipo `VarianteBoton`.
    - `Estado` (`{ tono, children }`) y `Aviso` (`{ tono, children }`).
    - `Campo` (`{ id, etiqueta, ayuda?, error?, children }`) y `Casilla` (`{ id, etiqueta, ayuda?, marcada, onCambiar(marcada) }`).
    - `Oculto` (`{ children }`).

- [ ] **Step 1: Tokens y componentes base**

`panel/src/tokens.css`:

```css
:root {
  color-scheme: light dark;
  --color-fondo: #f6f5f2;
  --color-superficie: #ffffff;
  --color-borde: #dedcd6;
  --color-texto: #1f1e1c;
  --color-texto-suave: #6a675f;
  --color-acento: #b4232c;
  --color-acento-fuerte: #921c23;
  --color-acento-texto: #ffffff;
  --color-foco: #2f6fdb;
  --color-ok: #1e6b3a;
  --color-ok-fondo: #e3f2e8;
  --color-aviso: #85570a;
  --color-aviso-fondo: #fdf1d8;
  --color-error: #a8261d;
  --color-error-fondo: #fbe6e3;
  --color-neutro-fondo: #ecebe7;
  --color-velo: rgb(20 20 18 / 0.25);
  --sombra-suave: 0 1px 2px rgb(0 0 0 / 0.08);
  --sombra-panel: -8px 0 24px rgb(0 0 0 / 0.12);
  --espacio-1: 4px;
  --espacio-2: 8px;
  --espacio-3: 12px;
  --espacio-4: 16px;
  --espacio-6: 24px;
  --espacio-8: 32px;
  --radio: 8px;
  --radio-grande: 12px;
  --fuente: system-ui, -apple-system, "Segoe UI", sans-serif;
  --fuente-mono: ui-monospace, "SF Mono", Menlo, monospace;
  --texto-chico: 0.8125rem;
  --texto-base: 0.9375rem;
  --texto-titulo: 1.25rem;
}

@media (prefers-color-scheme: dark) {
  :root {
    --color-fondo: #161614;
    --color-superficie: #201f1d;
    --color-borde: #3a3834;
    --color-texto: #f0eee9;
    --color-texto-suave: #a9a59c;
    --color-acento: #e0505a;
    --color-acento-fuerte: #ec6a73;
    --color-acento-texto: #1a0a0b;
    --color-foco: #7aa7ff;
    --color-ok: #8fd6a7;
    --color-ok-fondo: #183324;
    --color-aviso: #f2c46d;
    --color-aviso-fondo: #3a2c10;
    --color-error: #f39a91;
    --color-error-fondo: #3d1a17;
    --color-neutro-fondo: #2c2b28;
    --color-velo: rgb(0 0 0 / 0.45);
    --sombra-suave: 0 1px 2px rgb(0 0 0 / 0.4);
    --sombra-panel: -8px 0 24px rgb(0 0 0 / 0.5);
  }
}

*,
*::before,
*::after {
  box-sizing: border-box;
}

body {
  margin: 0;
  background: var(--color-fondo);
  color: var(--color-texto);
  font-family: var(--fuente);
  font-size: var(--texto-base);
  line-height: 1.45;
}

button,
input,
select {
  font: inherit;
}

a {
  color: var(--color-acento);
}

code {
  font-family: var(--fuente-mono);
}
```

`panel/src/componentes/Boton/Boton.tsx`:

```tsx
import clsx from "clsx";
import type { ButtonHTMLAttributes } from "react";
import styles from "./Boton.module.css";

export type VarianteBoton = "primario" | "secundario" | "peligro" | "texto";

interface BotonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: VarianteBoton;
}

const Boton = ({ variante = "secundario", type = "button", className, ...resto }: BotonProps) => (
  <button type={type} className={clsx(styles.boton, styles[variante], className)} {...resto} />
);

export default Boton;
```

`panel/src/componentes/Boton/Boton.module.css`:

```css
.boton {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--espacio-2);
  padding: var(--espacio-2) var(--espacio-4);
  border: 1px solid transparent;
  border-radius: var(--radio);
  font-weight: 600;
  cursor: pointer;
  transition:
    background-color 120ms ease,
    border-color 120ms ease;
}

.boton:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.boton:focus-visible {
  outline: 2px solid var(--color-foco);
  outline-offset: 2px;
}

.primario {
  background: var(--color-acento);
  color: var(--color-acento-texto);
}

.primario:hover:not(:disabled) {
  background: var(--color-acento-fuerte);
}

.secundario {
  border-color: var(--color-borde);
  background: var(--color-superficie);
  color: var(--color-texto);
}

.secundario:hover:not(:disabled) {
  border-color: var(--color-texto-suave);
}

.peligro {
  border-color: var(--color-error);
  background: var(--color-superficie);
  color: var(--color-error);
}

.peligro:hover:not(:disabled) {
  background: var(--color-error-fondo);
}

.texto {
  padding-inline: var(--espacio-2);
  background: transparent;
  color: var(--color-acento);
}

.texto:hover:not(:disabled) {
  background: var(--color-neutro-fondo);
}
```

`panel/src/componentes/Estado/Estado.tsx`:

```tsx
import clsx from "clsx";
import type { ReactNode } from "react";
import type { Tono } from "../../tipos";
import styles from "./Estado.module.css";

interface EstadoProps {
  tono: Tono;
  children: ReactNode;
}

const Estado = ({ tono, children }: EstadoProps) => (
  <span className={clsx(styles.estado, styles[tono])}>{children}</span>
);

export default Estado;
```

`panel/src/componentes/Estado/Estado.module.css`:

```css
.estado {
  display: inline-block;
  padding: 2px var(--espacio-2);
  border-radius: 999px;
  font-size: var(--texto-chico);
  font-weight: 700;
  letter-spacing: 0.02em;
  white-space: nowrap;
}

.ok {
  background: var(--color-ok-fondo);
  color: var(--color-ok);
}

.aviso {
  background: var(--color-aviso-fondo);
  color: var(--color-aviso);
}

.error {
  background: var(--color-error-fondo);
  color: var(--color-error);
}

.neutro {
  background: var(--color-neutro-fondo);
  color: var(--color-texto-suave);
}
```

`panel/src/componentes/Aviso/Aviso.tsx`:

```tsx
import clsx from "clsx";
import type { ReactNode } from "react";
import type { Tono } from "../../tipos";
import styles from "./Aviso.module.css";

interface AvisoProps {
  tono: Tono;
  children: ReactNode;
}

const Aviso = ({ tono, children }: AvisoProps) => (
  <div role={tono === "error" ? "alert" : "status"} className={clsx(styles.contenedor, styles[tono])}>
    {children}
  </div>
);

export default Aviso;
```

`panel/src/componentes/Aviso/Aviso.module.css`:

```css
.contenedor {
  padding: var(--espacio-3) var(--espacio-4);
  border: 1px solid currentColor;
  border-radius: var(--radio);
}

.ok {
  background: var(--color-ok-fondo);
  color: var(--color-ok);
}

.aviso {
  background: var(--color-aviso-fondo);
  color: var(--color-aviso);
}

.error {
  background: var(--color-error-fondo);
  color: var(--color-error);
}

.neutro {
  background: var(--color-neutro-fondo);
  color: var(--color-texto-suave);
}
```

`panel/src/componentes/Campo/Campo.tsx`:

```tsx
import type { ReactNode } from "react";
import styles from "./Campo.module.css";

interface CampoProps {
  id: string;
  etiqueta: string;
  ayuda?: string;
  error?: string;
  children: ReactNode;
}

const Campo = ({ id, etiqueta, ayuda, error, children }: CampoProps) => (
  <div className={styles.campo}>
    <label htmlFor={id} className={styles.etiqueta}>
      {etiqueta}
    </label>
    {children}
    {ayuda && <p className={styles.ayuda}>{ayuda}</p>}
    {error && (
      <p className={styles.error} role="alert">
        {error}
      </p>
    )}
  </div>
);

export default Campo;
```

`panel/src/componentes/Campo/Casilla.tsx`:

```tsx
import styles from "./Campo.module.css";

interface CasillaProps {
  id: string;
  etiqueta: string;
  ayuda?: string;
  marcada: boolean;
  onCambiar: (marcada: boolean) => void;
}

const Casilla = ({ id, etiqueta, ayuda, marcada, onCambiar }: CasillaProps) => (
  <div className={styles.casilla}>
    <input id={id} type="checkbox" checked={marcada} onChange={(evento) => onCambiar(evento.target.checked)} />
    <label htmlFor={id} className={styles.etiqueta}>
      {etiqueta}
    </label>
    {ayuda && <p className={styles.ayuda}>{ayuda}</p>}
  </div>
);

export default Casilla;
```

`panel/src/componentes/Campo/Campo.module.css`:

```css
.campo {
  display: grid;
  gap: var(--espacio-1);
}

.etiqueta {
  font-weight: 600;
}

.campo :is(input, select) {
  width: 100%;
  padding: var(--espacio-2) var(--espacio-3);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
  background: var(--color-superficie);
  color: var(--color-texto);
}

.campo :is(input, select):focus-visible {
  outline: 2px solid var(--color-foco);
  outline-offset: 1px;
}

.campo input[aria-invalid="true"] {
  border-color: var(--color-error);
}

.ayuda {
  margin: 0;
  color: var(--color-texto-suave);
  font-size: var(--texto-chico);
}

.error {
  margin: 0;
  color: var(--color-error);
  font-size: var(--texto-chico);
  font-weight: 600;
}

.casilla {
  display: grid;
  grid-template-columns: auto 1fr;
  align-items: center;
  column-gap: var(--espacio-2);
}

.casilla input {
  width: 18px;
  height: 18px;
  accent-color: var(--color-acento);
}

.casilla .ayuda {
  grid-column: 2;
}
```

`panel/src/componentes/Oculto/Oculto.tsx`:

```tsx
import type { ReactNode } from "react";
import styles from "./Oculto.module.css";

interface OcultoProps {
  children: ReactNode;
}

const Oculto = ({ children }: OcultoProps) => <span className={styles.oculto}>{children}</span>;

export default Oculto;
```

`panel/src/componentes/Oculto/Oculto.module.css`:

```css
.oculto {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
```

- [ ] **Step 2: Contextos y hooks**

`panel/src/contexto/crearContexto.ts`:

```ts
import { createContext, useContext } from "react";

export const crearContexto = <T>(nombre: string) => {
  const Contexto = createContext<T | null>(null);
  const usarContexto = () => {
    const valor = useContext(Contexto);
    if (valor === null) throw new Error(`${nombre} se usó fuera de su proveedor`);
    return valor;
  };
  return [Contexto.Provider, usarContexto] as const;
};
```

`panel/src/hooks/useCarga.ts`:

```ts
import { type DependencyList, useEffect, useState } from "react";
import { aErrorApi, type ErrorApi } from "../api";

export const useCarga = <T>(cargar: () => Promise<T>, dependencias: DependencyList) => {
  const [datos, setDatos] = useState<T | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<ErrorApi | null>(null);

  useEffect(() => {
    let vigente = true;
    cargar()
      .then((nuevos) => {
        if (!vigente) return;
        setDatos(nuevos);
        setError(null);
      })
      .catch((causa: unknown) => {
        if (vigente) setError(aErrorApi(causa));
      })
      .finally(() => {
        if (vigente) setCargando(false);
      });
    return () => {
      vigente = false;
    };
  }, dependencias);

  return { datos, setDatos, cargando, error };
};
```

`panel/src/hooks/useCorrida.ts`:

```ts
import { useCallback, useEffect, useState } from "react";
import { api } from "../api";
import type { Corrida, FinCorrida, LineaLog, TipoCorrida } from "../tipos";

const MAXIMO_LINEAS = 2000;

export interface ValorCorrida {
  corrida: Corrida | null;
  conectado: boolean;
  terminadas: number;
  enCurso: boolean;
  bloqueaEdicion: boolean;
  iniciar: (tipo: TipoCorrida) => Promise<void>;
  cancelar: () => Promise<void>;
}

export const useCorrida = (): ValorCorrida => {
  const [corrida, setCorrida] = useState<Corrida | null>(null);
  const [conectado, setConectado] = useState(true);
  const [terminadas, setTerminadas] = useState(0);

  useEffect(() => {
    const fuente = new EventSource("/api/corridas/eventos");
    const alIniciar = (evento: MessageEvent<string>) => setCorrida(JSON.parse(evento.data) as Corrida | null);
    const alRecibirLinea = (evento: MessageEvent<string>) => {
      const linea = JSON.parse(evento.data) as LineaLog;
      setCorrida((actual) => actual && { ...actual, lineas: [...actual.lineas, linea].slice(-MAXIMO_LINEAS) });
    };
    const alTerminar = (evento: MessageEvent<string>) => {
      const final = JSON.parse(evento.data) as FinCorrida;
      setCorrida((actual) => actual && { ...actual, ...final });
      setTerminadas((cantidad) => cantidad + 1);
    };
    fuente.onopen = () => setConectado(true);
    fuente.onerror = () => setConectado(false);
    fuente.addEventListener("inicio", alIniciar);
    fuente.addEventListener("linea", alRecibirLinea);
    fuente.addEventListener("fin", alTerminar);
    return () => fuente.close();
  }, []);

  const iniciar = useCallback(async (tipo: TipoCorrida) => {
    await api.iniciarCorrida(tipo);
  }, []);

  const cancelar = useCallback(async () => {
    await api.cancelarCorrida();
  }, []);

  const enCurso = corrida?.estado === "corriendo";
  const bloqueaEdicion = corrida?.estado === "corriendo" && corrida.tipo !== "login";

  return { corrida, conectado, terminadas, enCurso, bloqueaEdicion, iniciar, cancelar };
};
```

`panel/src/contexto/CorridaContext.tsx`:

```tsx
import type { ReactNode } from "react";
import { useCorrida, type ValorCorrida } from "../hooks/useCorrida";
import { crearContexto } from "./crearContexto";

const [ProveedorValorCorrida, useCorridaActual] = crearContexto<ValorCorrida>("CorridaContext");

interface ProveedorCorridaProps {
  children: ReactNode;
}

const ProveedorCorrida = ({ children }: ProveedorCorridaProps) => {
  const valor = useCorrida();
  return <ProveedorValorCorrida value={valor}>{children}</ProveedorValorCorrida>;
};

export { ProveedorCorrida, ProveedorValorCorrida, useCorridaActual };
```

`panel/src/hooks/useProductos.ts`:

```ts
import { useCallback } from "react";
import { api, type ErrorApi } from "../api";
import { useCorridaActual } from "../contexto/CorridaContext";
import { reemplazarProducto } from "../productos";
import type { Producto, ProductoGuardable } from "../tipos";
import { useCarga } from "./useCarga";

export interface ValorProductos {
  productos: Producto[];
  cargando: boolean;
  error: ErrorApi | null;
  guardar: (clave: string, cuerpo: ProductoGuardable) => Promise<Producto>;
  borrar: (clave: string) => Promise<void>;
}

export const useProductos = (): ValorProductos => {
  const { terminadas } = useCorridaActual();
  const { datos, setDatos, cargando, error } = useCarga(api.productos, [terminadas]);

  const guardar = useCallback(
    async (clave: string, cuerpo: ProductoGuardable) => {
      const guardado = await api.guardarProducto(clave, cuerpo);
      setDatos((actuales) => reemplazarProducto(actuales ?? [], guardado));
      return guardado;
    },
    [setDatos],
  );

  const borrar = useCallback(
    async (clave: string) => {
      await api.borrarProducto(clave);
      setDatos((actuales) => (actuales ?? []).filter((producto) => producto.clave !== clave));
    },
    [setDatos],
  );

  return { productos: datos ?? [], cargando, error, guardar, borrar };
};
```

`panel/src/contexto/ProductosContext.tsx`:

```tsx
import type { ReactNode } from "react";
import { useProductos, type ValorProductos } from "../hooks/useProductos";
import { crearContexto } from "./crearContexto";

const [ProveedorValorProductos, useProductosActuales] = crearContexto<ValorProductos>("ProductosContext");

interface ProveedorProductosProps {
  children: ReactNode;
}

const ProveedorProductos = ({ children }: ProveedorProductosProps) => {
  const valor = useProductos();
  return <ProveedorValorProductos value={valor}>{children}</ProveedorValorProductos>;
};

export { ProveedorProductos, ProveedorValorProductos, useProductosActuales };
```

- [ ] **Step 3: Páginas provisorias y App**

`panel/src/paginas/Productos/Productos.tsx`:

```tsx
const Productos = () => <h2>Productos</h2>;

export default Productos;
```

`panel/src/paginas/Ajustes/Ajustes.tsx`:

```tsx
const Ajustes = () => <h2>Ajustes</h2>;

export default Ajustes;
```

`panel/src/paginas/Corridas/Corridas.tsx`:

```tsx
const Corridas = () => <h2>Corridas</h2>;

export default Corridas;
```

`panel/src/App.tsx` (reemplazo completo):

```tsx
import clsx from "clsx";
import type { ComponentType } from "react";
import Aviso from "./componentes/Aviso/Aviso";
import { ProveedorCorrida, useCorridaActual } from "./contexto/CorridaContext";
import { ProveedorProductos, useProductosActuales } from "./contexto/ProductosContext";
import { NOMBRE_CORRIDA } from "./etiquetas";
import { armarHash, type Pestana, useNavegacion } from "./navegacion";
import Ajustes from "./paginas/Ajustes/Ajustes";
import Corridas from "./paginas/Corridas/Corridas";
import Productos from "./paginas/Productos/Productos";
import { contarPorFiltro } from "./productos";
import styles from "./App.module.css";

const PESTANAS: { id: Pestana; etiqueta: string }[] = [
  { id: "productos", etiqueta: "Productos" },
  { id: "ajustes", etiqueta: "Ajustes" },
  { id: "corridas", etiqueta: "Corridas" },
];

const PAGINAS: Record<Pestana, ComponentType> = { productos: Productos, ajustes: Ajustes, corridas: Corridas };

const Panel = () => {
  const { pestana } = useNavegacion();
  const { conectado, corrida, bloqueaEdicion } = useCorridaActual();
  const { productos } = useProductosActuales();
  const paraRevisar = contarPorFiltro(productos).revisar;
  const corriendo = corrida?.estado === "corriendo";
  const corridaQueBloquea = bloqueaEdicion && pestana !== "corridas" ? corrida : null;
  const pestanas = PESTANAS.map(({ id, etiqueta }) => ({
    id,
    etiqueta,
    activa: id === pestana,
    contador: id === "productos" ? paraRevisar : 0,
    corriendo: id === "corridas" && corriendo,
  }));
  const Pagina = PAGINAS[pestana];

  return (
    <div className={styles.panel}>
      <header className={styles.encabezado}>
        <h1 className={styles.titulo}>Compras Coto</h1>
        <nav aria-label="Secciones">
          <ul className={styles.pestanas}>
            {pestanas.map(({ id, etiqueta, activa, contador, corriendo: marcarCorriendo }) => (
              <li key={id}>
                <a
                  href={armarHash(id)}
                  aria-current={activa ? "page" : undefined}
                  className={clsx(styles.pestana, { [styles.activa]: activa })}
                >
                  {etiqueta}
                  {contador > 0 && <span className={styles.contador}>{contador}</span>}
                  {marcarCorriendo && <span className={styles.punto} aria-label="Hay una corrida en curso" />}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </header>
      {!conectado && (
        <Aviso tono="error">
          El panel no responde. ¿Sigue corriendo <code>npm run panel</code>?
        </Aviso>
      )}
      {corridaQueBloquea && (
        <Aviso tono="aviso">
          Corriendo {NOMBRE_CORRIDA[corridaQueBloquea.tipo]}… <a href={armarHash("corridas")}>ver log</a>
        </Aviso>
      )}
      <main className={styles.contenido}>
        <Pagina />
      </main>
    </div>
  );
};

const App = () => (
  <ProveedorCorrida>
    <ProveedorProductos>
      <Panel />
    </ProveedorProductos>
  </ProveedorCorrida>
);

export default App;
```

`panel/src/App.module.css`:

```css
.panel {
  display: grid;
  gap: var(--espacio-4);
  max-width: 1100px;
  margin: 0 auto;
  padding: var(--espacio-6) var(--espacio-4) var(--espacio-8);
}

.encabezado {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--espacio-4);
}

.titulo {
  margin: 0;
  font-size: var(--texto-titulo);
}

.pestanas {
  display: flex;
  gap: var(--espacio-1);
  margin: 0;
  padding: var(--espacio-1);
  border-radius: var(--radio-grande);
  background: var(--color-neutro-fondo);
  list-style: none;
}

.pestana {
  display: inline-flex;
  align-items: center;
  gap: var(--espacio-2);
  padding: var(--espacio-2) var(--espacio-4);
  border-radius: var(--radio);
  color: var(--color-texto-suave);
  font-weight: 600;
  text-decoration: none;
}

.pestana:hover {
  color: var(--color-texto);
}

.pestana:focus-visible {
  outline: 2px solid var(--color-foco);
  outline-offset: 2px;
}

.activa {
  background: var(--color-superficie);
  box-shadow: var(--sombra-suave);
  color: var(--color-texto);
}

.contador {
  min-width: 1.5em;
  padding: 0 var(--espacio-1);
  border-radius: 999px;
  background: var(--color-aviso-fondo);
  color: var(--color-aviso);
  font-size: var(--texto-chico);
  text-align: center;
}

.punto {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--color-aviso);
  animation: latido 1.2s ease-in-out infinite;
}

.contenido {
  min-width: 0;
}

@keyframes latido {
  50% {
    opacity: 0.3;
  }
}

@media (prefers-reduced-motion: reduce) {
  .punto {
    animation: none;
  }
}
```

En `panel/src/main.tsx`, agregá debajo del import de `App`:

```tsx
import "./tokens.css";
```

- [ ] **Step 4: Tests y tipos**

Run: `npm test && npm run tipos`
Expected: PASS y `tsc` sin errores.

- [ ] **Step 5: Ver la barra en el navegador**

Run (en segundo plano): `npx vite --port 5199 --strictPort`. Abrí `http://127.0.0.1:5199/#/productos`.
Expected:
- Se ven las pestañas Productos, Ajustes y Corridas. Al hacer click cambian el hash y el título de la página.
- Productos muestra un badge con el resultado de `node -e "console.log(Object.values(require('./productos.json')).filter(p => p.revisar).length)"` (hoy 12).
- No aparece el aviso de "El panel no responde".

Pará el server: aparece el aviso de "El panel no responde". Levantalo de nuevo: el aviso desaparece solo. Pará el server.

- [ ] **Step 6: Stage**

```bash
git add panel/src
```

---

### Task 11: Página Productos

**Files:**
- Create: `panel/src/paginas/Productos/BarraProductos.tsx`, `panel/src/paginas/Productos/FilaProducto.tsx`, `panel/src/paginas/Productos/ListadoProductos.tsx`, `panel/src/paginas/Productos/Productos.module.css`
- Modify: `panel/src/paginas/Productos/Productos.tsx` (reemplazo completo)

**Interfaces:**
- Consumes:
  - `useProductosActuales` y `useCorridaActual` (Task 10), y `useNavegacion`/`armarHash` (Task 9).
  - De `productos.ts`: `Filtro`, `contarPorFiltro`, `filtrarProductos`, `filtroInicial`, `esIgnorado` y `sinRevisar`.
  - `textoCantidad` (`formato.ts`), `aErrorApi` y los componentes `Boton`, `Estado`, `Aviso` y `Oculto`.
- Produces:
  - `ListadoProductos({ total, visibles, deshabilitado, onEditar(clave), onMarcarRevisado(producto) })`.
  - La página que abre el editor con `#/productos?editar=<clave>` y `#/productos?agregar=<clave>`. El editor se monta en la Task 12.

- [ ] **Step 1: Componentes**

`panel/src/paginas/Productos/BarraProductos.tsx`:

```tsx
import clsx from "clsx";
import Boton from "../../componentes/Boton/Boton";
import Oculto from "../../componentes/Oculto/Oculto";
import type { Filtro } from "../../productos";
import styles from "./Productos.module.css";

const FILTROS: { id: Filtro; etiqueta: string }[] = [
  { id: "revisar", etiqueta: "Para revisar" },
  { id: "todos", etiqueta: "Todos" },
  { id: "ignorados", etiqueta: "Ignorados" },
];

interface BarraProductosProps {
  texto: string;
  filtro: Filtro;
  contadores: Record<Filtro, number>;
  deshabilitado: boolean;
  onTexto: (texto: string) => void;
  onFiltro: (filtro: Filtro) => void;
  onAgregar: () => void;
}

const BarraProductos = ({
  texto,
  filtro,
  contadores,
  deshabilitado,
  onTexto,
  onFiltro,
  onAgregar,
}: BarraProductosProps) => (
  <div className={styles.barra}>
    <label className={styles.buscador}>
      <Oculto>Filtrar productos</Oculto>
      <input
        type="search"
        value={texto}
        placeholder="Filtrar por clave, nombre o PLU"
        onChange={(evento) => onTexto(evento.target.value)}
      />
    </label>
    <div role="group" aria-label="Mostrar" className={styles.filtros}>
      {FILTROS.map(({ id, etiqueta }) => (
        <button
          key={id}
          type="button"
          aria-pressed={id === filtro}
          className={clsx(styles.filtro, { [styles.filtroActivo]: id === filtro })}
          onClick={() => onFiltro(id)}
        >
          {etiqueta} <span className={styles.cantidad}>{contadores[id]}</span>
        </button>
      ))}
    </div>
    <Boton variante="primario" onClick={onAgregar} disabled={deshabilitado}>
      Agregar
    </Boton>
  </div>
);

export default BarraProductos;
```

`panel/src/paginas/Productos/FilaProducto.tsx`:

```tsx
import Boton from "../../componentes/Boton/Boton";
import Estado from "../../componentes/Estado/Estado";
import { textoCantidad } from "../../formato";
import { esIgnorado } from "../../productos";
import type { Producto, ProductoMapeado, Tono } from "../../tipos";
import styles from "./Productos.module.css";

interface FilaProductoProps {
  producto: Producto;
  deshabilitado: boolean;
  onEditar: (clave: string) => void;
  onMarcarRevisado: (producto: ProductoMapeado) => void;
}

const estadoDe = (producto: Producto): { texto: string; tono: Tono } => {
  if (esIgnorado(producto)) return { texto: "IGNORADO", tono: "neutro" };
  if (producto.revisar) return { texto: "REVISAR", tono: "aviso" };
  return { texto: "OK", tono: "ok" };
};

const descripcionDe = (producto: Producto) => {
  if (esIgnorado(producto)) return "No se compra en Coto";
  return producto.nombre || "Sin producto elegido";
};

const FilaProducto = ({ producto, deshabilitado, onEditar, onMarcarRevisado }: FilaProductoProps) => {
  const estado = estadoDe(producto);
  const mapeado = esIgnorado(producto) ? null : producto;
  const marcable = mapeado !== null && mapeado.revisar === true && mapeado.plu !== "" ? mapeado : null;
  const cantidad = mapeado ? textoCantidad(mapeado.cantidad, mapeado.pesable) : "";

  return (
    <tr>
      <th scope="row" className={styles.clave}>
        {producto.clave}
      </th>
      <td>{descripcionDe(producto)}</td>
      <td className={styles.plu}>{mapeado?.plu}</td>
      <td>{cantidad}</td>
      <td>
        <Estado tono={estado.tono}>{estado.texto}</Estado>
      </td>
      <td>
        <div className={styles.acciones}>
          {marcable && (
            <Boton
              variante="texto"
              disabled={deshabilitado}
              onClick={() => onMarcarRevisado(marcable)}
              aria-label={`Marcar ${producto.clave} como revisado`}
              title="Está bien: marcar como revisado"
            >
              ✓
            </Boton>
          )}
          <Boton variante="texto" disabled={deshabilitado} onClick={() => onEditar(producto.clave)}>
            Editar
          </Boton>
        </div>
      </td>
    </tr>
  );
};

export default FilaProducto;
```

`panel/src/paginas/Productos/ListadoProductos.tsx`:

```tsx
import Oculto from "../../componentes/Oculto/Oculto";
import { armarHash } from "../../navegacion";
import type { Producto, ProductoMapeado } from "../../tipos";
import FilaProducto from "./FilaProducto";
import styles from "./Productos.module.css";

interface ListadoProductosProps {
  total: number;
  visibles: Producto[];
  deshabilitado: boolean;
  onEditar: (clave: string) => void;
  onMarcarRevisado: (producto: ProductoMapeado) => void;
}

const ListadoProductos = ({ total, visibles, deshabilitado, onEditar, onMarcarRevisado }: ListadoProductosProps) => {
  if (total === 0) {
    return (
      <p className={styles.mensaje}>
        Todavía no hay productos. Corré <a href={armarHash("corridas")}>Sugerir</a> para completarlos desde tu lista.
      </p>
    );
  }
  if (visibles.length === 0) return <p className={styles.mensaje}>No hay productos que coincidan.</p>;

  return (
    <div className={styles.tablaContenedor}>
      <table className={styles.tabla}>
        <thead>
          <tr>
            <th scope="col">Clave</th>
            <th scope="col">Producto</th>
            <th scope="col">PLU</th>
            <th scope="col">Cantidad</th>
            <th scope="col">Estado</th>
            <th scope="col">
              <Oculto>Acciones</Oculto>
            </th>
          </tr>
        </thead>
        <tbody>
          {visibles.map((producto) => (
            <FilaProducto
              key={producto.clave}
              producto={producto}
              deshabilitado={deshabilitado}
              onEditar={onEditar}
              onMarcarRevisado={onMarcarRevisado}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default ListadoProductos;
```

`panel/src/paginas/Productos/Productos.tsx` (reemplazo completo):

```tsx
import { useState } from "react";
import { aErrorApi } from "../../api";
import Aviso from "../../componentes/Aviso/Aviso";
import Oculto from "../../componentes/Oculto/Oculto";
import { useCorridaActual } from "../../contexto/CorridaContext";
import { useProductosActuales } from "../../contexto/ProductosContext";
import { useNavegacion } from "../../navegacion";
import { contarPorFiltro, type Filtro, filtrarProductos, filtroInicial, sinRevisar } from "../../productos";
import type { ProductoMapeado } from "../../tipos";
import BarraProductos from "./BarraProductos";
import ListadoProductos from "./ListadoProductos";
import styles from "./Productos.module.css";

const Productos = () => {
  const { productos, cargando, error, guardar } = useProductosActuales();
  const { bloqueaEdicion } = useCorridaActual();
  const { ir } = useNavegacion();
  const [filtro, setFiltro] = useState<Filtro | null>(null);
  const [texto, setTexto] = useState("");
  const [errorAccion, setErrorAccion] = useState<string | null>(null);

  if (cargando) return <p className={styles.mensaje}>Cargando productos…</p>;
  if (error) return <Aviso tono="error">{error.message}</Aviso>;

  const filtroActivo = filtro ?? filtroInicial(productos);
  const visibles = filtrarProductos(productos, filtroActivo, texto);

  const editar = (clave: string) => ir("productos", { editar: clave });
  const agregar = () => ir("productos", { agregar: "" });
  const marcarRevisado = async (producto: ProductoMapeado) => {
    setErrorAccion(null);
    try {
      await guardar(producto.clave, sinRevisar(producto));
    } catch (causa) {
      setErrorAccion(aErrorApi(causa).message);
    }
  };

  return (
    <section className={styles.productos} aria-labelledby="titulo-productos">
      <h2 id="titulo-productos">
        <Oculto>Productos</Oculto>
      </h2>
      <BarraProductos
        texto={texto}
        filtro={filtroActivo}
        contadores={contarPorFiltro(productos)}
        deshabilitado={bloqueaEdicion}
        onTexto={setTexto}
        onFiltro={setFiltro}
        onAgregar={agregar}
      />
      {errorAccion && <Aviso tono="error">{errorAccion}</Aviso>}
      <ListadoProductos
        total={productos.length}
        visibles={visibles}
        deshabilitado={bloqueaEdicion}
        onEditar={editar}
        onMarcarRevisado={marcarRevisado}
      />
    </section>
  );
};

export default Productos;
```

`panel/src/paginas/Productos/Productos.module.css`:

```css
.productos {
  display: grid;
  gap: var(--espacio-4);
}

.productos h2 {
  margin: 0;
}

.barra {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--espacio-3);
}

.buscador {
  flex: 1 1 240px;
}

.buscador input {
  width: 100%;
  padding: var(--espacio-2) var(--espacio-3);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
  background: var(--color-superficie);
  color: var(--color-texto);
}

.buscador input:focus-visible {
  outline: 2px solid var(--color-foco);
  outline-offset: 1px;
}

.filtros {
  display: flex;
  gap: var(--espacio-1);
  padding: var(--espacio-1);
  border-radius: var(--radio-grande);
  background: var(--color-neutro-fondo);
}

.filtro {
  display: inline-flex;
  gap: var(--espacio-2);
  padding: var(--espacio-1) var(--espacio-3);
  border: 0;
  border-radius: var(--radio);
  background: transparent;
  color: var(--color-texto-suave);
  font-weight: 600;
  cursor: pointer;
}

.filtro:focus-visible {
  outline: 2px solid var(--color-foco);
}

.filtroActivo {
  background: var(--color-superficie);
  box-shadow: var(--sombra-suave);
  color: var(--color-texto);
}

.cantidad {
  color: var(--color-texto-suave);
  font-variant-numeric: tabular-nums;
}

.tablaContenedor {
  overflow-x: auto;
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
  background: var(--color-superficie);
}

.tabla {
  width: 100%;
  border-collapse: collapse;
}

.tabla :is(th, td) {
  padding: var(--espacio-2) var(--espacio-3);
  border-bottom: 1px solid var(--color-borde);
  text-align: left;
  vertical-align: middle;
}

.tabla thead th {
  color: var(--color-texto-suave);
  font-size: var(--texto-chico);
  font-weight: 600;
}

.tabla tbody tr:last-child :is(th, td) {
  border-bottom: 0;
}

.clave {
  font-weight: 600;
  white-space: nowrap;
}

.plu {
  color: var(--color-texto-suave);
  font-family: var(--fuente-mono);
  font-size: var(--texto-chico);
}

.acciones {
  display: flex;
  justify-content: flex-end;
  gap: var(--espacio-1);
  white-space: nowrap;
}

.mensaje {
  color: var(--color-texto-suave);
}
```

- [ ] **Step 2: Tests y tipos**

Run: `npm test && npm run tipos`
Expected: PASS y `tsc` sin errores.

- [ ] **Step 3: Probar en el navegador**

Antes de tocar datos reales: `cp productos.json data/productos.antes.json`.
Run (en segundo plano): `npx vite --port 5199 --strictPort`. Abrí `http://127.0.0.1:5199/#/productos`.
Expected:
- Arranca en "Para revisar" con 12 filas. "Todos" muestra 14 e "Ignorados" 0.
- Escribir "yerba" deja solo `yerba playadito`.
- El `✓` de `azucar` le saca REVISAR: `git diff productos.json` muestra que se borró `"revisar": true` de `azucar`, y el badge baja a 11.
- "Editar" y "Agregar" cambian el hash a `?editar=…` y `?agregar=`. Todavía no abren nada.

Al terminar: `cp data/productos.antes.json productos.json` y pará el server.

- [ ] **Step 4: Stage**

```bash
git add panel/src/paginas/Productos
```

---

### Task 12: Editor de producto

**Files:**
- Create: `panel/src/paginas/Productos/Editor/borrador.ts`, `panel/src/paginas/Productos/Editor/borrador.test.ts`
- Create: `panel/src/hooks/useAtraparFoco.ts`, `panel/src/hooks/useBusqueda.ts`, `panel/src/hooks/useReferencia.ts`
- Create: `panel/src/paginas/Productos/Editor/useEditor.ts`
- Create: `panel/src/paginas/Productos/Editor/BuscadorCoto.tsx`, `panel/src/paginas/Productos/Editor/ReferenciaPlu.tsx`, `panel/src/paginas/Productos/Editor/SeccionProducto.tsx`, `panel/src/paginas/Productos/Editor/Editor.tsx`, `panel/src/paginas/Productos/Editor/Editor.module.css`
- Test: `panel/src/paginas/Productos/Editor/Editor.test.tsx`
- Modify: `panel/src/paginas/Productos/Productos.tsx` (reemplazo completo, monta el editor)

**Interfaces:**
- Consumes:
  - `useProductosActuales` (`guardar` y `borrar`), `ProveedorValorProductos` y `useCorridaActual` (Task 10).
  - `api.buscar` y `api.producto` (Task 9), y `esIgnorado` (Task 9).
  - Los componentes `Boton`, `Aviso`, `Campo` y `Casilla`.
- Produces:
  - `borrador.ts`:
    - Tipos `Borrador = { clave, ignorar, plu, nombre, pesable, cantidad: string }` y `Eleccion = { plu, nombre, pesable }`.
    - `borradorInicial(producto?, claveNueva)`, `conEleccion(borrador, eleccion)`, `pasoDeCantidad(pesable)`.
    - `validarBorrador(borrador): Errores`, `armarGuardado(borrador): ProductoGuardable`, `hayCambios(inicial, actual)`.
  - `useAtraparFoco(ref, alEscapar)`.
  - `useBusqueda() → { resultados, estado: "inicial" | "buscando" | "listo" | "error", error, buscar(texto) }`.
  - `useReferencia(onResolver) → { buscando, error, resolver(referencia) }`.
  - `Editor({ producto?, claveNueva?, bloqueado, onCerrar })`.

- [ ] **Step 1: Escribir los tests puros que fallan**

`panel/src/paginas/Productos/Editor/borrador.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import type { ProductoMapeado } from "../../../tipos";
import { armarGuardado, borradorInicial, conEleccion, hayCambios, pasoDeCantidad, validarBorrador } from "./borrador";

const leche: ProductoMapeado = {
  clave: "leche",
  plu: "00251876",
  nombre: "Leche 1l",
  pesable: false,
  cantidad: 2,
  revisar: true,
};

describe("borrador del editor", () => {
  it("arranca desde un producto, uno ignorado o uno nuevo", () => {
    expect(borradorInicial(leche, "")).toEqual({
      clave: "leche",
      ignorar: false,
      plu: "00251876",
      nombre: "Leche 1l",
      pesable: false,
      cantidad: "2",
    });
    expect(borradorInicial({ clave: "vino", ignorar: true }, "")).toMatchObject({ clave: "vino", ignorar: true });
    expect(borradorInicial(undefined, "salsa rancha")).toEqual({
      clave: "salsa rancha",
      ignorar: false,
      plu: "",
      nombre: "",
      pesable: false,
      cantidad: "",
    });
  });

  it("guarda sin revisar y con la cantidad como número, aceptando coma decimal", () => {
    const borrador = borradorInicial(leche, "");
    expect(armarGuardado(borrador)).toEqual({ plu: "00251876", nombre: "Leche 1l", pesable: false, cantidad: 2 });
    expect(armarGuardado({ ...borrador, cantidad: " " })).toEqual({ plu: "00251876", nombre: "Leche 1l", pesable: false });
    expect(armarGuardado({ ...borrador, pesable: true, cantidad: "1,5" })).toEqual({
      plu: "00251876",
      nombre: "Leche 1l",
      pesable: true,
      cantidad: 1.5,
    });
    expect(armarGuardado({ ...borrador, ignorar: true })).toEqual({ ignorar: true });
  });

  it("valida clave, producto elegido, nombre y cantidad", () => {
    expect(validarBorrador(borradorInicial(leche, ""))).toEqual({});
    expect(Object.keys(validarBorrador(borradorInicial(undefined, " "))).sort()).toEqual(["clave", "nombre", "plu"]);
    expect(validarBorrador({ ...borradorInicial(leche, ""), cantidad: "0" })).toHaveProperty("cantidad");
    expect(validarBorrador({ ...borradorInicial(undefined, "vino"), ignorar: true })).toEqual({});
  });

  it("pide elegir un producto si el mapeo no tiene PLU", () => {
    const sinPlu = borradorInicial({ clave: "pan", plu: "", nombre: "Pan", pesable: false, revisar: true }, "");
    expect(validarBorrador(sinPlu)).toEqual({ plu: "Elegí un producto de Coto" });
  });

  it("elegir un resultado cambia PLU, nombre y pesable y conserva el resto", () => {
    expect(conEleccion(borradorInicial(leche, ""), { plu: "00000446", nombre: "Banana", pesable: true })).toEqual({
      clave: "leche",
      ignorar: false,
      plu: "00000446",
      nombre: "Banana",
      pesable: true,
      cantidad: "2",
    });
  });

  it("usa pasos de 0,25 para pesables y detecta cambios", () => {
    expect(pasoDeCantidad(true)).toBe(0.25);
    expect(pasoDeCantidad(false)).toBe(1);
    const inicial = borradorInicial(leche, "");
    expect(hayCambios(inicial, { ...inicial })).toBe(false);
    expect(hayCambios(inicial, { ...inicial, cantidad: "3" })).toBe(true);
  });
});
```

- [ ] **Step 2: Correr y ver que fallan**

Run: `npx vitest run panel/src/paginas/Productos/Editor/borrador.test.ts`
Expected: FAIL con `Failed to resolve import "./borrador"`.

- [ ] **Step 3: Implementar `borrador.ts`**

`panel/src/paginas/Productos/Editor/borrador.ts`:

```ts
import { esIgnorado } from "../../../productos";
import type { Errores, Producto, ProductoGuardable } from "../../../tipos";

export interface Borrador {
  clave: string;
  ignorar: boolean;
  plu: string;
  nombre: string;
  pesable: boolean;
  cantidad: string;
}

export interface Eleccion {
  plu: string;
  nombre: string;
  pesable: boolean;
}

const VACIO = { ignorar: false, plu: "", nombre: "", pesable: false, cantidad: "" };

export const borradorInicial = (producto: Producto | undefined, claveNueva: string): Borrador => {
  if (!producto) return { clave: claveNueva, ...VACIO };
  if (esIgnorado(producto)) return { ...VACIO, clave: producto.clave, ignorar: true };
  return {
    clave: producto.clave,
    ignorar: false,
    plu: producto.plu,
    nombre: producto.nombre,
    pesable: producto.pesable,
    cantidad: producto.cantidad === undefined ? "" : String(producto.cantidad),
  };
};

export const conEleccion = (borrador: Borrador, { plu, nombre, pesable }: Eleccion): Borrador => ({
  ...borrador,
  plu,
  nombre,
  pesable,
});

export const pasoDeCantidad = (pesable: boolean) => (pesable ? 0.25 : 1);

const leerCantidad = (texto: string) => Number(texto.trim().replace(",", "."));

export const validarBorrador = (borrador: Borrador): Errores => {
  const errores: Errores = {};
  if (!borrador.clave.trim()) errores.clave = "Escribí cómo aparece en tu lista";
  if (borrador.ignorar) return errores;
  if (!/^\d{1,8}$/.test(borrador.plu)) errores.plu = "Elegí un producto de Coto";
  if (!borrador.nombre.trim()) errores.nombre = "Escribí el nombre del producto";
  if (borrador.cantidad.trim() && !(leerCantidad(borrador.cantidad) > 0)) {
    errores.cantidad = "Tiene que ser un número mayor a 0";
  }
  return errores;
};

export const armarGuardado = (borrador: Borrador): ProductoGuardable => {
  if (borrador.ignorar) return { ignorar: true };
  const cantidad = borrador.cantidad.trim() ? { cantidad: leerCantidad(borrador.cantidad) } : {};
  return { plu: borrador.plu, nombre: borrador.nombre.trim(), pesable: borrador.pesable, ...cantidad };
};

export const hayCambios = (inicial: Borrador, actual: Borrador) => JSON.stringify(inicial) !== JSON.stringify(actual);
```

- [ ] **Step 4: Correr y ver que pasan**

Run: `npx vitest run panel/src/paginas/Productos/Editor/borrador.test.ts`
Expected: PASS (6 tests).

- [ ] **Step 5: Escribir el test del editor que falla**

`panel/src/paginas/Productos/Editor/Editor.test.tsx`:

```tsx
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "../../../api";
import { ProveedorValorProductos } from "../../../contexto/ProductosContext";
import type { Producto, ProductoMapeado } from "../../../tipos";
import Editor from "./Editor";

vi.mock("../../../api", async (importarOriginal) => {
  const original = await importarOriginal<typeof import("../../../api")>();
  return { ...original, api: { ...original.api, buscar: vi.fn(), producto: vi.fn() } };
});

const leche: ProductoMapeado = {
  clave: "leche",
  plu: "00251876",
  nombre: "Leche 1l",
  pesable: false,
  cantidad: 2,
  revisar: true,
};

const montar = (producto: Producto | undefined, claveNueva = "") => {
  const usuario = userEvent.setup();
  const guardar = vi.fn().mockResolvedValue(leche);
  const borrar = vi.fn().mockResolvedValue(undefined);
  const onCerrar = vi.fn();
  render(
    <ProveedorValorProductos value={{ productos: [], cargando: false, error: null, guardar, borrar }}>
      <Editor producto={producto} claveNueva={claveNueva} bloqueado={false} onCerrar={onCerrar} />
    </ProveedorValorProductos>,
  );
  return { usuario, guardar, borrar, onCerrar };
};

beforeEach(() => {
  vi.mocked(api.buscar).mockReset();
  vi.mocked(api.producto).mockReset();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("Editor", () => {
  it("elegir un resultado de Coto y guardar lo da por revisado", async () => {
    vi.mocked(api.buscar).mockResolvedValue([{ plu: "00251877", nombre: "Leche Entera 1l", precio: 1500, pesable: false }]);
    const { usuario, guardar, onCerrar } = montar(leche);
    await usuario.click(screen.getByRole("button", { name: "Buscar" }));
    expect(api.buscar).toHaveBeenCalledWith("leche");
    await usuario.click(await screen.findByRole("button", { name: "Elegir" }));
    await usuario.click(screen.getByRole("button", { name: "Guardar" }));
    expect(guardar).toHaveBeenCalledWith("leche", {
      plu: "00251877",
      nombre: "Leche Entera 1l",
      pesable: false,
      cantidad: 2,
    });
    await vi.waitFor(() => expect(onCerrar).toHaveBeenCalledTimes(1));
  });

  it("ignorar guarda solo ignorar", async () => {
    const { usuario, guardar } = montar(leche);
    await usuario.click(screen.getByLabelText("Ignorar: no lo compro en Coto"));
    await usuario.click(screen.getByRole("button", { name: "Guardar" }));
    expect(guardar).toHaveBeenCalledWith("leche", { ignorar: true });
  });

  it("un PLU que Coto no conoce pide el nombre antes de guardar", async () => {
    vi.mocked(api.producto).mockResolvedValue({ plu: "00999999", nombre: null, precio: null, pesable: false });
    const { usuario, guardar } = montar(undefined, "fideos");
    await usuario.click(screen.getByRole("button", { name: "PLU o link" }));
    await usuario.type(screen.getByLabelText("PLU o link del producto"), "999999");
    await usuario.click(screen.getByRole("button", { name: "Usar" }));
    const nombre = await screen.findByLabelText("Nombre");
    await usuario.click(screen.getByRole("button", { name: "Guardar" }));
    expect(guardar).not.toHaveBeenCalled();
    expect(screen.getByText("Escribí el nombre del producto")).toBeTruthy();
    await usuario.type(nombre, "Fideos Tirabuzón");
    await usuario.click(screen.getByRole("button", { name: "Guardar" }));
    expect(guardar).toHaveBeenCalledWith("fideos", { plu: "00999999", nombre: "Fideos Tirabuzón", pesable: false });
  });

  it("cerrar con cambios sin guardar pide confirmación", async () => {
    const confirmar = vi.spyOn(window, "confirm").mockReturnValue(false);
    const { usuario, onCerrar } = montar(leche);
    const cantidad = screen.getByLabelText("Cantidad por defecto");
    await usuario.clear(cantidad);
    await usuario.type(cantidad, "3");
    await usuario.keyboard("{Escape}");
    expect(confirmar).toHaveBeenCalledTimes(1);
    expect(onCerrar).not.toHaveBeenCalled();
    confirmar.mockReturnValue(true);
    await usuario.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(onCerrar).toHaveBeenCalledTimes(1);
  });

  it("sin cambios cierra directo con Escape", async () => {
    const confirmar = vi.spyOn(window, "confirm");
    const { usuario, onCerrar } = montar(leche);
    await usuario.keyboard("{Escape}");
    expect(confirmar).not.toHaveBeenCalled();
    expect(onCerrar).toHaveBeenCalledTimes(1);
  });
});
```

- [ ] **Step 6: Correr y ver que falla**

Run: `npx vitest run panel/src/paginas/Productos/Editor/Editor.test.tsx`
Expected: FAIL con `Failed to resolve import "./Editor"`.

- [ ] **Step 7: Hooks del editor**

`panel/src/hooks/useAtraparFoco.ts`:

```ts
import { type RefObject, useEffect, useRef } from "react";

const ENFOCABLES =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export const useAtraparFoco = (contenedor: RefObject<HTMLElement | null>, alEscapar: () => void) => {
  const alEscaparActual = useRef(alEscapar);

  useEffect(() => {
    alEscaparActual.current = alEscapar;
  });

  useEffect(() => {
    const elemento = contenedor.current;
    if (!elemento) return undefined;
    const anterior = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const enfocables = () => [...elemento.querySelectorAll<HTMLElement>(ENFOCABLES)];
    (elemento.querySelector<HTMLElement>("input, select") ?? enfocables()[0])?.focus();

    const alPresionar = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") {
        evento.preventDefault();
        alEscaparActual.current();
        return;
      }
      if (evento.key !== "Tab") return;
      const lista = enfocables();
      const primero = lista[0];
      const ultimo = lista.at(-1);
      if (evento.shiftKey && document.activeElement === primero) {
        evento.preventDefault();
        ultimo?.focus();
      }
      if (!evento.shiftKey && document.activeElement === ultimo) {
        evento.preventDefault();
        primero?.focus();
      }
    };

    elemento.addEventListener("keydown", alPresionar);
    return () => {
      elemento.removeEventListener("keydown", alPresionar);
      anterior?.focus();
    };
  }, [contenedor]);
};
```

`panel/src/hooks/useBusqueda.ts`:

```ts
import { useCallback, useRef, useState } from "react";
import { aErrorApi, api } from "../api";
import type { ResultadoBusqueda } from "../tipos";

export type EstadoBusqueda = "inicial" | "buscando" | "listo" | "error";

export const useBusqueda = () => {
  const [resultados, setResultados] = useState<ResultadoBusqueda[]>([]);
  const [estado, setEstado] = useState<EstadoBusqueda>("inicial");
  const [error, setError] = useState<string | null>(null);
  const ultimoPedido = useRef(0);

  const buscar = useCallback(async (texto: string) => {
    ultimoPedido.current += 1;
    const pedido = ultimoPedido.current;
    setEstado("buscando");
    setError(null);
    try {
      const encontrados = await api.buscar(texto);
      if (pedido !== ultimoPedido.current) return;
      setResultados(encontrados);
      setEstado("listo");
    } catch (causa) {
      if (pedido !== ultimoPedido.current) return;
      setError(aErrorApi(causa).message);
      setEstado("error");
    }
  }, []);

  return { resultados, estado, error, buscar };
};
```

`panel/src/hooks/useReferencia.ts`:

```ts
import { useCallback, useState } from "react";
import { aErrorApi, api } from "../api";
import type { DetalleProducto } from "../tipos";

export const useReferencia = (onResolver: (detalle: DetalleProducto) => void) => {
  const [buscando, setBuscando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resolver = useCallback(
    async (referencia: string) => {
      setBuscando(true);
      setError(null);
      try {
        onResolver(await api.producto(referencia));
      } catch (causa) {
        setError(aErrorApi(causa).message);
      } finally {
        setBuscando(false);
      }
    },
    [onResolver],
  );

  return { buscando, error, resolver };
};
```

`panel/src/paginas/Productos/Editor/useEditor.ts`:

```ts
import { useCallback, useMemo, useState } from "react";
import { aErrorApi } from "../../../api";
import { useProductosActuales } from "../../../contexto/ProductosContext";
import type { DetalleProducto, Errores, Producto } from "../../../tipos";
import {
  armarGuardado,
  type Borrador,
  borradorInicial,
  conEleccion,
  type Eleccion,
  hayCambios,
  validarBorrador,
} from "./borrador";

interface OpcionesEditor {
  producto?: Producto;
  claveNueva: string;
  onCerrar: () => void;
}

export const useEditor = ({ producto, claveNueva, onCerrar }: OpcionesEditor) => {
  const { guardar, borrar } = useProductosActuales();
  const inicial = useMemo(() => borradorInicial(producto, claveNueva), [producto, claveNueva]);
  const [borrador, setBorrador] = useState(inicial);
  const [nombreManual, setNombreManual] = useState(() => !inicial.ignorar && inicial.plu !== "" && !inicial.nombre);
  const [errores, setErrores] = useState<Errores>({});
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const cambiar = useCallback(<K extends keyof Borrador>(campo: K, valor: Borrador[K]) => {
    setBorrador((actual) => ({ ...actual, [campo]: valor }));
  }, []);

  const elegir = useCallback((eleccion: Eleccion) => {
    setBorrador((actual) => conEleccion(actual, eleccion));
    setNombreManual(false);
  }, []);

  const resolverReferencia = useCallback(({ plu, nombre, pesable }: DetalleProducto) => {
    setBorrador((actual) => conEleccion(actual, { plu, nombre: nombre ?? "", pesable }));
    setNombreManual(nombre === null);
  }, []);

  const cerrar = () => {
    if (hayCambios(inicial, borrador) && !window.confirm("Tenés cambios sin guardar. ¿Los descartás?")) return;
    onCerrar();
  };

  const ejecutar = async (accion: () => Promise<unknown>) => {
    setOcupado(true);
    setErrorGeneral(null);
    try {
      await accion();
      onCerrar();
    } catch (causa) {
      const fallo = aErrorApi(causa);
      setErrores(fallo.campos);
      setErrorGeneral(fallo.message);
      setOcupado(false);
    }
  };

  const guardarBorrador = () => {
    const encontrados = validarBorrador(borrador);
    setErrores(encontrados);
    if (Object.keys(encontrados).length) return;
    ejecutar(() => guardar(borrador.clave, armarGuardado(borrador)));
  };

  const borrarProducto = () => {
    if (!window.confirm(`¿Borrar "${borrador.clave}" de productos.json?`)) return;
    ejecutar(() => borrar(borrador.clave));
  };

  return {
    borrador,
    nombreManual,
    errores,
    errorGeneral,
    ocupado,
    esNuevo: !producto,
    cambiar,
    elegir,
    resolverReferencia,
    cerrar,
    guardar: guardarBorrador,
    borrar: borrarProducto,
  };
};
```

- [ ] **Step 8: Componentes del editor**

`panel/src/paginas/Productos/Editor/BuscadorCoto.tsx`:

```tsx
import clsx from "clsx";
import { type KeyboardEvent, useState } from "react";
import Aviso from "../../../componentes/Aviso/Aviso";
import Boton from "../../../componentes/Boton/Boton";
import Campo from "../../../componentes/Campo/Campo";
import { formatearPesos } from "../../../formato";
import { type EstadoBusqueda, useBusqueda } from "../../../hooks/useBusqueda";
import type { ResultadoBusqueda } from "../../../tipos";
import styles from "./Editor.module.css";

const detalleDe = ({ plu, precio, pesable }: ResultadoBusqueda) =>
  [`PLU ${plu}`, precio === null ? null : formatearPesos(precio), pesable ? "por kg" : null].filter(Boolean).join(" · ");

interface ResultadosBusquedaProps {
  estado: EstadoBusqueda;
  error: string | null;
  resultados: ResultadoBusqueda[];
  pluElegido: string;
  onElegir: (resultado: ResultadoBusqueda) => void;
  onReintentar: () => void;
}

const ResultadosBusqueda = ({ estado, error, resultados, pluElegido, onElegir, onReintentar }: ResultadosBusquedaProps) => {
  if (estado === "inicial") return null;
  if (estado === "buscando") {
    return (
      <p className={styles.nota} role="status">
        Buscando en Coto… La primera vez abre el Chrome de compras y puede tardar unos segundos.
      </p>
    );
  }
  if (estado === "error") {
    return (
      <Aviso tono="error">
        {error}{" "}
        <Boton variante="texto" onClick={onReintentar}>
          Reintentar
        </Boton>
      </Aviso>
    );
  }
  if (!resultados.length) return <p className={styles.nota}>Sin resultados. Probá con otras palabras.</p>;

  return (
    <ul className={styles.resultados}>
      {resultados.map((resultado) => {
        const elegido = resultado.plu === pluElegido;
        return (
          <li key={resultado.plu} className={clsx(styles.resultado, { [styles.resultadoElegido]: elegido })}>
            <div>
              <p className={styles.nombreResultado}>{resultado.nombre}</p>
              <p className={styles.detalleResultado}>{detalleDe(resultado)}</p>
            </div>
            <Boton onClick={() => onElegir(resultado)} disabled={elegido}>
              {elegido ? "Elegido" : "Elegir"}
            </Boton>
          </li>
        );
      })}
    </ul>
  );
};

interface BuscadorCotoProps {
  textoInicial: string;
  pluElegido: string;
  deshabilitado: boolean;
  onElegir: (resultado: ResultadoBusqueda) => void;
}

const BuscadorCoto = ({ textoInicial, pluElegido, deshabilitado, onElegir }: BuscadorCotoProps) => {
  const [texto, setTexto] = useState(textoInicial);
  const { resultados, estado, error, buscar } = useBusqueda();
  const puedeBuscar = texto.trim() !== "" && estado !== "buscando" && !deshabilitado;

  const buscarTexto = () => buscar(texto.trim());
  const alPresionar = (evento: KeyboardEvent<HTMLInputElement>) => {
    if (evento.key !== "Enter") return;
    evento.preventDefault();
    if (puedeBuscar) buscarTexto();
  };

  return (
    <div className={styles.busqueda}>
      <Campo id="buscar-coto" etiqueta="Buscar en Coto">
        <div className={styles.fila}>
          <input
            id="buscar-coto"
            type="search"
            value={texto}
            onChange={(evento) => setTexto(evento.target.value)}
            onKeyDown={alPresionar}
          />
          <Boton onClick={buscarTexto} disabled={!puedeBuscar}>
            Buscar
          </Boton>
        </div>
      </Campo>
      <ResultadosBusqueda
        estado={estado}
        error={error}
        resultados={resultados}
        pluElegido={pluElegido}
        onElegir={onElegir}
        onReintentar={buscarTexto}
      />
    </div>
  );
};

export default BuscadorCoto;
```

`panel/src/paginas/Productos/Editor/ReferenciaPlu.tsx`:

```tsx
import { type KeyboardEvent, useState } from "react";
import Aviso from "../../../componentes/Aviso/Aviso";
import Boton from "../../../componentes/Boton/Boton";
import Campo from "../../../componentes/Campo/Campo";
import { useReferencia } from "../../../hooks/useReferencia";
import type { DetalleProducto } from "../../../tipos";
import styles from "./Editor.module.css";

interface ReferenciaPluProps {
  deshabilitado: boolean;
  onResolver: (detalle: DetalleProducto) => void;
}

const ReferenciaPlu = ({ deshabilitado, onResolver }: ReferenciaPluProps) => {
  const [referencia, setReferencia] = useState("");
  const { buscando, error, resolver } = useReferencia(onResolver);
  const puedeUsar = referencia.trim() !== "" && !buscando && !deshabilitado;
  const textoBoton = buscando ? "Buscando…" : "Usar";

  const usar = () => resolver(referencia.trim());
  const alPresionar = (evento: KeyboardEvent<HTMLInputElement>) => {
    if (evento.key !== "Enter") return;
    evento.preventDefault();
    if (puedeUsar) usar();
  };

  return (
    <div className={styles.busqueda}>
      <Campo
        id="referencia-plu"
        etiqueta="PLU o link del producto"
        ayuda="Pegá el link de la página del producto en Coto o su número de PLU."
      >
        <div className={styles.fila}>
          <input
            id="referencia-plu"
            value={referencia}
            onChange={(evento) => setReferencia(evento.target.value)}
            onKeyDown={alPresionar}
          />
          <Boton onClick={usar} disabled={!puedeUsar}>
            {textoBoton}
          </Boton>
        </div>
      </Campo>
      {error && <Aviso tono="error">{error}</Aviso>}
    </div>
  );
};

export default ReferenciaPlu;
```

`panel/src/paginas/Productos/Editor/SeccionProducto.tsx`:

```tsx
import clsx from "clsx";
import { useState } from "react";
import Campo from "../../../componentes/Campo/Campo";
import Casilla from "../../../componentes/Campo/Casilla";
import type { DetalleProducto, Errores } from "../../../tipos";
import { type Borrador, type Eleccion, pasoDeCantidad } from "./borrador";
import BuscadorCoto from "./BuscadorCoto";
import ReferenciaPlu from "./ReferenciaPlu";
import styles from "./Editor.module.css";

type Modo = "buscar" | "referencia";

const MODOS: { id: Modo; etiqueta: string }[] = [
  { id: "buscar", etiqueta: "Buscar en Coto" },
  { id: "referencia", etiqueta: "PLU o link" },
];

interface SeccionProductoProps {
  borrador: Borrador;
  errores: Errores;
  nombreManual: boolean;
  deshabilitado: boolean;
  onCambiar: <K extends keyof Borrador>(campo: K, valor: Borrador[K]) => void;
  onElegir: (eleccion: Eleccion) => void;
  onResolverReferencia: (detalle: DetalleProducto) => void;
}

const SeccionProducto = ({
  borrador,
  errores,
  nombreManual,
  deshabilitado,
  onCambiar,
  onElegir,
  onResolverReferencia,
}: SeccionProductoProps) => {
  const [modo, setModo] = useState<Modo>("buscar");
  const paso = pasoDeCantidad(borrador.pesable);
  const elegido = borrador.plu ? `${borrador.nombre || "Sin nombre"} · PLU ${borrador.plu}` : "Todavía no elegiste un producto.";
  const ayudaCantidad = borrador.pesable
    ? "En kilos, de a 0,25. Vacío es 1 kg. Si la lista dice otra cantidad, se usa esa."
    : "Vacío es 1. Si la lista dice otra cantidad, se usa esa.";
  const selector =
    modo === "buscar" ? (
      <BuscadorCoto
        textoInicial={borrador.clave}
        pluElegido={borrador.plu}
        deshabilitado={deshabilitado}
        onElegir={onElegir}
      />
    ) : (
      <ReferenciaPlu deshabilitado={deshabilitado} onResolver={onResolverReferencia} />
    );

  return (
    <>
      <div className={styles.elegido}>
        <p className={styles.etiquetaElegido}>Producto en Coto</p>
        <p className={styles.valorElegido}>{elegido}</p>
        {errores.plu && (
          <p className={styles.error} role="alert">
            {errores.plu}
          </p>
        )}
      </div>
      {nombreManual && (
        <Campo
          id="nombre"
          etiqueta="Nombre"
          ayuda="Coto no devolvió el nombre de ese PLU: escribilo vos."
          error={errores.nombre}
        >
          <input id="nombre" value={borrador.nombre} onChange={(evento) => onCambiar("nombre", evento.target.value)} />
        </Campo>
      )}
      <div role="group" aria-label="Cómo elegir el producto" className={styles.modos}>
        {MODOS.map(({ id, etiqueta }) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === modo}
            className={clsx(styles.modo, { [styles.modoActivo]: id === modo })}
            onClick={() => setModo(id)}
          >
            {etiqueta}
          </button>
        ))}
      </div>
      {selector}
      <Campo id="cantidad" etiqueta="Cantidad por defecto" ayuda={ayudaCantidad} error={errores.cantidad}>
        <input
          id="cantidad"
          type="number"
          inputMode="decimal"
          min={paso}
          step={paso}
          placeholder="1"
          value={borrador.cantidad}
          aria-invalid={errores.cantidad ? true : undefined}
          onChange={(evento) => onCambiar("cantidad", evento.target.value)}
        />
      </Campo>
      <Casilla
        id="pesable"
        etiqueta="Se vende por kilo"
        marcada={borrador.pesable}
        onCambiar={(marcada) => onCambiar("pesable", marcada)}
      />
    </>
  );
};

export default SeccionProducto;
```

`panel/src/paginas/Productos/Editor/Editor.tsx`:

```tsx
import { type FormEvent, useRef } from "react";
import Aviso from "../../../componentes/Aviso/Aviso";
import Boton from "../../../componentes/Boton/Boton";
import Campo from "../../../componentes/Campo/Campo";
import Casilla from "../../../componentes/Campo/Casilla";
import { useAtraparFoco } from "../../../hooks/useAtraparFoco";
import type { Producto } from "../../../tipos";
import SeccionProducto from "./SeccionProducto";
import { useEditor } from "./useEditor";
import styles from "./Editor.module.css";

interface EditorProps {
  producto?: Producto;
  claveNueva?: string;
  bloqueado: boolean;
  onCerrar: () => void;
}

const Editor = ({ producto, claveNueva = "", bloqueado, onCerrar }: EditorProps) => {
  const editor = useEditor({ producto, claveNueva, onCerrar });
  const panel = useRef<HTMLElement>(null);
  useAtraparFoco(panel, editor.cerrar);

  const { borrador, errores } = editor;
  const titulo = editor.esNuevo ? "Agregar producto" : `Editar "${borrador.clave}"`;
  const deshabilitado = bloqueado || editor.ocupado;
  const textoGuardar = editor.ocupado ? "Guardando…" : "Guardar";

  const alEnviar = (evento: FormEvent) => {
    evento.preventDefault();
    editor.guardar();
  };

  return (
    <div className={styles.fondo} onMouseDown={editor.cerrar}>
      <aside
        ref={panel}
        className={styles.panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-editor"
        onMouseDown={(evento) => evento.stopPropagation()}
      >
        <header className={styles.encabezado}>
          <h2 id="titulo-editor" className={styles.titulo}>
            {titulo}
          </h2>
          <Boton variante="texto" onClick={editor.cerrar} aria-label="Cerrar">
            ✕
          </Boton>
        </header>
        <form className={styles.formulario} onSubmit={alEnviar}>
          {bloqueado && <Aviso tono="aviso">Hay una corrida en curso. Vas a poder guardar cuando termine.</Aviso>}
          {editor.esNuevo && (
            <Campo
              id="clave"
              etiqueta="Clave"
              ayuda="Cómo aparece en tu lista de Recordatorios, sin la cantidad."
              error={errores.clave}
            >
              <input id="clave" value={borrador.clave} onChange={(evento) => editor.cambiar("clave", evento.target.value)} />
            </Campo>
          )}
          <Casilla
            id="ignorar"
            etiqueta="Ignorar: no lo compro en Coto"
            marcada={borrador.ignorar}
            onCambiar={(marcada) => editor.cambiar("ignorar", marcada)}
          />
          {!borrador.ignorar && (
            <SeccionProducto
              borrador={borrador}
              errores={errores}
              nombreManual={editor.nombreManual}
              deshabilitado={deshabilitado}
              onCambiar={editor.cambiar}
              onElegir={editor.elegir}
              onResolverReferencia={editor.resolverReferencia}
            />
          )}
          {editor.errorGeneral && <Aviso tono="error">{editor.errorGeneral}</Aviso>}
          <footer className={styles.pie}>
            {!editor.esNuevo && (
              <Boton variante="peligro" onClick={editor.borrar} disabled={deshabilitado}>
                Borrar
              </Boton>
            )}
            <span className={styles.separador} />
            <Boton onClick={editor.cerrar}>Cancelar</Boton>
            <Boton variante="primario" type="submit" disabled={deshabilitado}>
              {textoGuardar}
            </Boton>
          </footer>
        </form>
      </aside>
    </div>
  );
};

export default Editor;
```

`panel/src/paginas/Productos/Editor/Editor.module.css`:

```css
.fondo {
  position: fixed;
  inset: 0;
  z-index: 10;
  display: flex;
  justify-content: flex-end;
  background: var(--color-velo);
}

.panel {
  display: flex;
  flex-direction: column;
  width: min(480px, 100%);
  height: 100%;
  overflow-y: auto;
  background: var(--color-superficie);
  box-shadow: var(--sombra-panel);
}

.encabezado {
  position: sticky;
  top: 0;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--espacio-3);
  padding: var(--espacio-4) var(--espacio-6);
  border-bottom: 1px solid var(--color-borde);
  background: var(--color-superficie);
}

.titulo {
  margin: 0;
  font-size: var(--texto-titulo);
}

.formulario {
  display: grid;
  gap: var(--espacio-4);
  padding: var(--espacio-6);
}

.elegido {
  padding: var(--espacio-3) var(--espacio-4);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
}

.etiquetaElegido {
  margin: 0;
  color: var(--color-texto-suave);
  font-size: var(--texto-chico);
}

.valorElegido {
  margin: var(--espacio-1) 0 0;
  font-weight: 600;
}

.error {
  margin: var(--espacio-1) 0 0;
  color: var(--color-error);
  font-size: var(--texto-chico);
  font-weight: 600;
}

.modos {
  display: flex;
  gap: var(--espacio-1);
  padding: var(--espacio-1);
  border-radius: var(--radio-grande);
  background: var(--color-neutro-fondo);
}

.modo {
  flex: 1;
  padding: var(--espacio-1) var(--espacio-3);
  border: 0;
  border-radius: var(--radio);
  background: transparent;
  color: var(--color-texto-suave);
  font-weight: 600;
  cursor: pointer;
}

.modo:focus-visible {
  outline: 2px solid var(--color-foco);
}

.modoActivo {
  background: var(--color-superficie);
  box-shadow: var(--sombra-suave);
  color: var(--color-texto);
}

.busqueda {
  display: grid;
  gap: var(--espacio-3);
}

.fila {
  display: flex;
  gap: var(--espacio-2);
}

.fila input {
  flex: 1;
  min-width: 0;
}

.nota {
  margin: 0;
  color: var(--color-texto-suave);
  font-size: var(--texto-chico);
}

.resultados {
  display: grid;
  gap: var(--espacio-2);
  margin: 0;
  padding: 0;
  list-style: none;
}

.resultado {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--espacio-3);
  padding: var(--espacio-2) var(--espacio-3);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
}

.resultadoElegido {
  border-color: var(--color-ok);
  background: var(--color-ok-fondo);
}

.nombreResultado {
  margin: 0;
  font-weight: 600;
}

.detalleResultado {
  margin: 0;
  color: var(--color-texto-suave);
  font-size: var(--texto-chico);
}

.pie {
  position: sticky;
  bottom: 0;
  display: flex;
  gap: var(--espacio-2);
  padding: var(--espacio-4) 0;
  border-top: 1px solid var(--color-borde);
  background: var(--color-superficie);
}

.separador {
  flex: 1;
}
```

- [ ] **Step 9: Montar el editor en la página**

`panel/src/paginas/Productos/Productos.tsx` (reemplazo completo):

```tsx
import { useState } from "react";
import { aErrorApi } from "../../api";
import Aviso from "../../componentes/Aviso/Aviso";
import Oculto from "../../componentes/Oculto/Oculto";
import { useCorridaActual } from "../../contexto/CorridaContext";
import { useProductosActuales } from "../../contexto/ProductosContext";
import { useNavegacion } from "../../navegacion";
import { contarPorFiltro, type Filtro, filtrarProductos, filtroInicial, sinRevisar } from "../../productos";
import type { ProductoMapeado } from "../../tipos";
import BarraProductos from "./BarraProductos";
import Editor from "./Editor/Editor";
import ListadoProductos from "./ListadoProductos";
import styles from "./Productos.module.css";

const Productos = () => {
  const { productos, cargando, error, guardar } = useProductosActuales();
  const { bloqueaEdicion } = useCorridaActual();
  const { parametros, ir } = useNavegacion();
  const [filtro, setFiltro] = useState<Filtro | null>(null);
  const [texto, setTexto] = useState("");
  const [errorAccion, setErrorAccion] = useState<string | null>(null);

  if (cargando) return <p className={styles.mensaje}>Cargando productos…</p>;
  if (error) return <Aviso tono="error">{error.message}</Aviso>;

  const filtroActivo = filtro ?? filtroInicial(productos);
  const visibles = filtrarProductos(productos, filtroActivo, texto);
  const claveEditada = parametros.get("editar");
  const claveNueva = parametros.get("agregar");
  const productoEditado = productos.find(({ clave }) => clave === claveEditada);
  const editorAbierto = claveNueva !== null || productoEditado !== undefined;
  const claveDelEditor = productoEditado ? `editar-${productoEditado.clave}` : `agregar-${claveNueva}`;

  const editar = (clave: string) => ir("productos", { editar: clave });
  const agregar = () => ir("productos", { agregar: "" });
  const cerrarEditor = () => ir("productos");
  const marcarRevisado = async (producto: ProductoMapeado) => {
    setErrorAccion(null);
    try {
      await guardar(producto.clave, sinRevisar(producto));
    } catch (causa) {
      setErrorAccion(aErrorApi(causa).message);
    }
  };

  return (
    <section className={styles.productos} aria-labelledby="titulo-productos">
      <h2 id="titulo-productos">
        <Oculto>Productos</Oculto>
      </h2>
      <BarraProductos
        texto={texto}
        filtro={filtroActivo}
        contadores={contarPorFiltro(productos)}
        deshabilitado={bloqueaEdicion}
        onTexto={setTexto}
        onFiltro={setFiltro}
        onAgregar={agregar}
      />
      {errorAccion && <Aviso tono="error">{errorAccion}</Aviso>}
      <ListadoProductos
        total={productos.length}
        visibles={visibles}
        deshabilitado={bloqueaEdicion}
        onEditar={editar}
        onMarcarRevisado={marcarRevisado}
      />
      {editorAbierto && (
        <Editor
          key={claveDelEditor}
          producto={productoEditado}
          claveNueva={claveNueva ?? ""}
          bloqueado={bloqueaEdicion}
          onCerrar={cerrarEditor}
        />
      )}
    </section>
  );
};

export default Productos;
```

- [ ] **Step 10: Tests y tipos**

Run: `npm test && npm run tipos`
Expected: PASS (incluye los 5 tests de `Editor.test.tsx` y los 6 de `borrador.test.ts`) y `tsc` sin errores.

- [ ] **Step 11: Probar en el navegador (abre el Chrome de compras)**

`cp productos.json data/productos.antes.json`. Run (en segundo plano): `npx vite --port 5199 --strictPort` y abrí `http://127.0.0.1:5199/#/productos`.
Expected:
- "Editar" en `leche` abre el panel lateral con el foco en el primer campo. `Tab` no sale del panel.
- "Buscar" muestra resultados reales con precio. La primera vez aparece el mensaje de que abre el Chrome de compras, y la ventana de Chrome no pasa al frente.
- "Elegir" marca el resultado. "Guardar" cierra el panel y la fila queda OK.
- En modo "PLU o link", pegar `https://www.coto.com.ar/productos/shampoo-elvive-hialuronico-pure-400ml-/_/R-00566998-00566998-200` y "Usar" muestra "Shampoo ELVIVE Hialuronico Pure 400ml · PLU 00566998".
- "Agregar" con clave `prueba`, "Ignorar" y "Guardar" agrega `prueba` como IGNORADO. "Editar", "Borrar" y aceptar la confirmación la saca.
- Cambiar la cantidad y apretar `Escape` pide confirmación.

Al terminar: `cp data/productos.antes.json productos.json` y pará el server.

- [ ] **Step 12: Stage**

```bash
git add panel/src/hooks panel/src/paginas/Productos
```

---

### Task 13: Página Ajustes

**Files:**
- Create: `panel/src/paginas/Ajustes/campos.ts`, `panel/src/paginas/Ajustes/campos.test.ts`
- Create: `panel/src/hooks/useAjustes.ts`
- Create: `panel/src/paginas/Ajustes/CampoAjuste.tsx`, `panel/src/paginas/Ajustes/Ajustes.module.css`
- Modify: `panel/src/paginas/Ajustes/Ajustes.tsx` (reemplazo completo)

**Interfaces:**
- Consumes: `api.ajustes` y `api.guardarAjustes` (Task 9), `useCarga` (Task 10) y los componentes `Campo`, `Casilla`, `Aviso` y `Boton`.
- Produces:
  - `campos.ts`:
    - `GRUPOS: GrupoDeCampos[]`.
    - El tipo `FormularioAjustes`, con los booleanos como `boolean` y el resto como `string`.
    - `aFormulario(ajustes)` y `aAjustes(formulario)`.
  - `useAjustes() → { formulario, cargando, error, errores, guardando, aviso, hayCambios, cambiar, guardar }`.

- [ ] **Step 1: Escribir el test que falla**

`panel/src/paginas/Ajustes/campos.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import type { Ajustes } from "../../tipos";
import { aAjustes, aFormulario, GRUPOS } from "./campos";

const ajustes: Ajustes = {
  listaRecordatorios: "Compras",
  sucursal: "090",
  appChrome: "Google Chrome",
  puertoChrome: 9333,
  esperaLoginMinutos: 5,
  guardarNuevos: true,
  pausaEntreProductosMs: 300,
  claveBusqueda: null,
};

describe("campos de ajustes", () => {
  it("pasa números a texto y la clave vacía a null, ida y vuelta", () => {
    const formulario = aFormulario(ajustes);
    expect(formulario.puertoChrome).toBe("9333");
    expect(formulario.claveBusqueda).toBe("");
    expect(aAjustes(formulario)).toEqual(ajustes);
    expect(aAjustes({ ...formulario, claveBusqueda: " key_abc ", pausaEntreProductosMs: "0" })).toMatchObject({
      claveBusqueda: "key_abc",
      pausaEntreProductosMs: 0,
    });
  });

  it("cubre cada ajuste una sola vez", () => {
    const campos = GRUPOS.flatMap(({ campos: definiciones }) => definiciones.map(({ campo }) => campo));
    expect([...campos].sort()).toEqual(Object.keys(ajustes).sort());
  });
});
```

- [ ] **Step 2: Correr y ver que falla**

Run: `npx vitest run panel/src/paginas/Ajustes/campos.test.ts`
Expected: FAIL con `Failed to resolve import "./campos"`.

- [ ] **Step 3: Implementar**

`panel/src/paginas/Ajustes/campos.ts`:

```ts
import type { Ajustes } from "../../tipos";

export type FormularioAjustes = { [Campo in keyof Ajustes]: Ajustes[Campo] extends boolean ? boolean : string };

export interface DefinicionCampo {
  campo: keyof Ajustes;
  etiqueta: string;
  ayuda: string;
  tipo: "texto" | "numero" | "si-no";
}

export interface GrupoDeCampos {
  titulo: string;
  campos: DefinicionCampo[];
}

export const GRUPOS: GrupoDeCampos[] = [
  {
    titulo: "Recordatorios",
    campos: [
      { campo: "listaRecordatorios", etiqueta: "Lista", ayuda: "Nombre de la lista en la app Recordatorios.", tipo: "texto" },
    ],
  },
  {
    titulo: "Coto",
    campos: [
      {
        campo: "sucursal",
        etiqueta: "Sucursal",
        ayuda: "Sucursal que Coto Digital usa para tu dirección de envío.",
        tipo: "texto",
      },
      {
        campo: "claveBusqueda",
        etiqueta: "Clave de búsqueda",
        ayuda: "Respaldo por si no se puede leer la clave de búsqueda del sitio. Normalmente queda vacía.",
        tipo: "texto",
      },
    ],
  },
  {
    titulo: "Chrome",
    campos: [
      { campo: "appChrome", etiqueta: "App", ayuda: "Nombre de la app de Chrome que se abre.", tipo: "texto" },
      {
        campo: "puertoChrome",
        etiqueta: "Puerto",
        ayuda: "Puerto de depuración del Chrome de compras.",
        tipo: "numero",
      },
    ],
  },
  {
    titulo: "Corridas",
    campos: [
      {
        campo: "esperaLoginMinutos",
        etiqueta: "Espera de login (minutos)",
        ayuda: "Si no hay sesión iniciada, cuánto espera a que te loguees.",
        tipo: "numero",
      },
      {
        campo: "pausaEntreProductosMs",
        etiqueta: "Pausa entre productos (ms)",
        ayuda: "Pausa entre cada producto que carga al carrito.",
        tipo: "numero",
      },
      {
        campo: "guardarNuevos",
        etiqueta: "Guardar productos nuevos",
        ayuda: "Guarda en productos.json lo que encontró por búsqueda, marcado para revisar.",
        tipo: "si-no",
      },
    ],
  },
];

export const aFormulario = (ajustes: Ajustes): FormularioAjustes => ({
  listaRecordatorios: ajustes.listaRecordatorios,
  sucursal: ajustes.sucursal,
  appChrome: ajustes.appChrome,
  puertoChrome: String(ajustes.puertoChrome),
  esperaLoginMinutos: String(ajustes.esperaLoginMinutos),
  guardarNuevos: ajustes.guardarNuevos,
  pausaEntreProductosMs: String(ajustes.pausaEntreProductosMs),
  claveBusqueda: ajustes.claveBusqueda ?? "",
});

export const aAjustes = (formulario: FormularioAjustes): Ajustes => ({
  listaRecordatorios: formulario.listaRecordatorios,
  sucursal: formulario.sucursal,
  appChrome: formulario.appChrome,
  puertoChrome: Number(formulario.puertoChrome),
  esperaLoginMinutos: Number(formulario.esperaLoginMinutos),
  guardarNuevos: formulario.guardarNuevos,
  pausaEntreProductosMs: Number(formulario.pausaEntreProductosMs),
  claveBusqueda: formulario.claveBusqueda.trim() || null,
});
```

`panel/src/hooks/useAjustes.ts`:

```ts
import { useState } from "react";
import { aErrorApi, api } from "../api";
import { aAjustes, aFormulario, type FormularioAjustes } from "../paginas/Ajustes/campos";
import type { Errores, Tono } from "../tipos";
import { useCarga } from "./useCarga";

interface AvisoFormulario {
  tono: Tono;
  texto: string;
}

export const useAjustes = () => {
  const { datos, setDatos, cargando, error } = useCarga(api.ajustes, []);
  const [cambios, setCambios] = useState<FormularioAjustes | null>(null);
  const [errores, setErrores] = useState<Errores>({});
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState<AvisoFormulario | null>(null);
  const guardados = datos && aFormulario(datos);
  const formulario = cambios ?? guardados;
  const hayCambios = cambios !== null && JSON.stringify(cambios) !== JSON.stringify(guardados);

  const cambiar = (campo: keyof FormularioAjustes, valor: string | boolean) => {
    if (!formulario) return;
    setCambios({ ...formulario, [campo]: valor });
    setAviso(null);
  };

  const guardar = async () => {
    if (!formulario) return;
    setGuardando(true);
    setErrores({});
    try {
      setDatos(await api.guardarAjustes(aAjustes(formulario)));
      setCambios(null);
      setAviso({ tono: "ok", texto: "Guardado. Se aplica en la próxima corrida." });
    } catch (causa) {
      const fallo = aErrorApi(causa);
      setErrores(fallo.campos);
      setAviso({ tono: "error", texto: fallo.message });
    } finally {
      setGuardando(false);
    }
  };

  return { formulario, cargando, error, errores, guardando, aviso, hayCambios, cambiar, guardar };
};
```

`panel/src/paginas/Ajustes/CampoAjuste.tsx`:

```tsx
import Campo from "../../componentes/Campo/Campo";
import Casilla from "../../componentes/Campo/Casilla";
import type { DefinicionCampo, FormularioAjustes } from "./campos";

interface CampoAjusteProps {
  definicion: DefinicionCampo;
  valor: string | boolean;
  error?: string;
  onCambiar: (campo: keyof FormularioAjustes, valor: string | boolean) => void;
}

const CampoAjuste = ({ definicion: { campo, etiqueta, ayuda, tipo }, valor, error, onCambiar }: CampoAjusteProps) => {
  if (tipo === "si-no") {
    return (
      <Casilla
        id={campo}
        etiqueta={etiqueta}
        ayuda={ayuda}
        marcada={valor === true}
        onCambiar={(marcada) => onCambiar(campo, marcada)}
      />
    );
  }

  const esNumero = tipo === "numero";
  return (
    <Campo id={campo} etiqueta={etiqueta} ayuda={ayuda} error={error}>
      <input
        id={campo}
        type={esNumero ? "number" : "text"}
        inputMode={esNumero ? "numeric" : undefined}
        value={String(valor)}
        aria-invalid={error ? true : undefined}
        onChange={(evento) => onCambiar(campo, evento.target.value)}
      />
    </Campo>
  );
};

export default CampoAjuste;
```

`panel/src/paginas/Ajustes/Ajustes.tsx` (reemplazo completo):

```tsx
import type { FormEvent } from "react";
import Aviso from "../../componentes/Aviso/Aviso";
import Boton from "../../componentes/Boton/Boton";
import { useAjustes } from "../../hooks/useAjustes";
import CampoAjuste from "./CampoAjuste";
import { GRUPOS } from "./campos";
import styles from "./Ajustes.module.css";

const Ajustes = () => {
  const { formulario, cargando, error, errores, guardando, aviso, hayCambios, cambiar, guardar } = useAjustes();

  if (cargando) return <p className={styles.mensaje}>Cargando ajustes…</p>;
  if (error) return <Aviso tono="error">{error.message}</Aviso>;
  if (!formulario) return null;

  const textoGuardar = guardando ? "Guardando…" : "Guardar";
  const alEnviar = (evento: FormEvent) => {
    evento.preventDefault();
    guardar();
  };

  return (
    <form className={styles.formulario} onSubmit={alEnviar}>
      {GRUPOS.map(({ titulo, campos }) => (
        <fieldset key={titulo} className={styles.grupo}>
          <legend className={styles.titulo}>{titulo}</legend>
          {campos.map((definicion) => (
            <CampoAjuste
              key={definicion.campo}
              definicion={definicion}
              valor={formulario[definicion.campo]}
              error={errores[definicion.campo]}
              onCambiar={cambiar}
            />
          ))}
        </fieldset>
      ))}
      <div className={styles.pie}>
        {aviso && <Aviso tono={aviso.tono}>{aviso.texto}</Aviso>}
        <Boton variante="primario" type="submit" disabled={!hayCambios || guardando}>
          {textoGuardar}
        </Boton>
      </div>
    </form>
  );
};

export default Ajustes;
```

`panel/src/paginas/Ajustes/Ajustes.module.css`:

```css
.formulario {
  display: grid;
  gap: var(--espacio-6);
  max-width: 640px;
}

.grupo {
  display: grid;
  gap: var(--espacio-4);
  margin: 0;
  padding: var(--espacio-4) var(--espacio-6) var(--espacio-6);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
  background: var(--color-superficie);
}

.titulo {
  padding: 0 var(--espacio-2);
  font-weight: 700;
}

.pie {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: var(--espacio-3);
}

.mensaje {
  color: var(--color-texto-suave);
}
```

- [ ] **Step 4: Tests y tipos**

Run: `npm test && npm run tipos`
Expected: PASS y `tsc` sin errores.

- [ ] **Step 5: Probar en el navegador**

`cp ajustes.json data/ajustes.antes.json`. Run (en segundo plano): `npx vite --port 5199 --strictPort` y abrí `http://127.0.0.1:5199/#/ajustes`.
Expected:
- Aparecen los cuatro grupos con los valores actuales y su ayuda.
- "Guardar" queda deshabilitado hasta que cambiás algo.
- Con sucursal `09` y "Guardar", aparece "Tienen que ser 3 dígitos, por ejemplo 090" debajo del campo y `ajustes.json` no cambia.
- Con sucursal `090` y pausa `250`, "Guardar" muestra "Guardado. Se aplica en la próxima corrida." y `git diff ajustes.json` muestra `250`.

Al terminar: `cp data/ajustes.antes.json ajustes.json` y pará el server.

- [ ] **Step 6: Stage**

```bash
git add panel/src/hooks/useAjustes.ts panel/src/paginas/Ajustes
```

---

### Task 14: Página Corridas

**Files:**
- Create: `panel/src/hooks/useReporte.ts`, `panel/src/hooks/useTranscurrido.ts`, `panel/src/hooks/useAccionesCorrida.ts`
- Create: `panel/src/paginas/Corridas/Acciones.tsx`, `panel/src/paginas/Corridas/Log.tsx`, `panel/src/paginas/Corridas/UltimoReporte.tsx`, `panel/src/paginas/Corridas/Corridas.module.css`
- Modify: `panel/src/paginas/Corridas/Corridas.tsx` (reemplazo completo)

**Interfaces:**
- Consumes:
  - `useCorridaActual` (`corrida`, `enCurso`, `terminadas`, `iniciar`, `cancelar`) y `useProductosActuales` (`productos`).
  - `useNavegacion().ir`, `useCarga`, `api.reporte` y `api.ajustes`.
  - De `etiquetas.ts`: `NOMBRE_CORRIDA`, `ESTADO_CORRIDA` y `ESTADO_RESULTADO`.
  - De `formato.ts`: `formatearPesos`, `formatearFecha`, `formatearDuracion` y `textoCantidad`.
  - El tipo `VarianteBoton`.
- Produces: la página completa de corridas.
  - "Revisar" lleva a `#/productos?editar=<clave>` si la clave existe, o a `#/productos?agregar=<clave>` si no.

- [ ] **Step 1: Hooks**

`panel/src/hooks/useReporte.ts`:

```ts
import { useEffect, useState } from "react";
import { api } from "../api";
import { useCorridaActual } from "../contexto/CorridaContext";
import { useCarga } from "./useCarga";

export const useReporte = () => {
  const { terminadas } = useCorridaActual();
  const [vueltas, setVueltas] = useState(0);

  useEffect(() => {
    const alVolver = () => {
      if (document.visibilityState === "visible") setVueltas((cantidad) => cantidad + 1);
    };
    document.addEventListener("visibilitychange", alVolver);
    window.addEventListener("focus", alVolver);
    return () => {
      document.removeEventListener("visibilitychange", alVolver);
      window.removeEventListener("focus", alVolver);
    };
  }, []);

  return useCarga(api.reporte, [terminadas, vueltas]);
};
```

`panel/src/hooks/useTranscurrido.ts`:

```ts
import { useEffect, useState } from "react";
import { formatearDuracion } from "../formato";

export const useTranscurrido = (inicio: string, fin: string | null) => {
  const [ahora, setAhora] = useState(() => Date.now());

  useEffect(() => {
    if (fin) return undefined;
    const intervalo = window.setInterval(() => setAhora(Date.now()), 1000);
    return () => window.clearInterval(intervalo);
  }, [fin]);

  return formatearDuracion((fin ? Date.parse(fin) : ahora) - Date.parse(inicio));
};
```

`panel/src/hooks/useAccionesCorrida.ts`:

```ts
import { useState } from "react";
import { aErrorApi, api } from "../api";
import { useCorridaActual } from "../contexto/CorridaContext";
import { useProductosActuales } from "../contexto/ProductosContext";
import { useNavegacion } from "../navegacion";
import type { ResultadoReporte, TipoCorrida } from "../tipos";

export const useAccionesCorrida = () => {
  const { iniciar, cancelar } = useCorridaActual();
  const { productos } = useProductosActuales();
  const { ir } = useNavegacion();
  const [error, setError] = useState<string | null>(null);

  const intentar = async (accion: () => Promise<void>) => {
    setError(null);
    try {
      await accion();
    } catch (causa) {
      setError(aErrorApi(causa).message);
    }
  };

  const correr = (tipo: TipoCorrida) =>
    intentar(async () => {
      if (tipo === "start") {
        const { listaRecordatorios } = await api.ajustes();
        const seguir = window.confirm(`Esto carga el carrito real de Coto con tu lista "${listaRecordatorios}". ¿Seguir?`);
        if (!seguir) return;
      }
      await iniciar(tipo);
    });

  const cancelarCorrida = () => intentar(cancelar);

  const revisar = ({ clave }: ResultadoReporte) => {
    const existe = productos.some((producto) => producto.clave === clave);
    ir("productos", existe ? { editar: clave } : { agregar: clave });
  };

  return { error, correr, cancelarCorrida, revisar };
};
```

- [ ] **Step 2: Componentes**

`panel/src/paginas/Corridas/Acciones.tsx`:

```tsx
import Boton, { type VarianteBoton } from "../../componentes/Boton/Boton";
import { NOMBRE_CORRIDA } from "../../etiquetas";
import type { TipoCorrida } from "../../tipos";
import styles from "./Corridas.module.css";

const ACCIONES: { tipo: TipoCorrida; descripcion: string; variante: VarianteBoton }[] = [
  { tipo: "sugerir", descripcion: "Lee tu lista y completa productos. No toca el carrito.", variante: "secundario" },
  { tipo: "start", descripcion: "Carga el carrito real de Coto con tu lista.", variante: "primario" },
  { tipo: "login", descripcion: "Abre el Chrome de compras para iniciar sesión.", variante: "secundario" },
];

interface AccionesProps {
  deshabilitado: boolean;
  onCorrer: (tipo: TipoCorrida) => void;
}

const Acciones = ({ deshabilitado, onCorrer }: AccionesProps) => (
  <ul className={styles.acciones}>
    {ACCIONES.map(({ tipo, descripcion, variante }) => (
      <li key={tipo} className={styles.accion}>
        <Boton variante={variante} disabled={deshabilitado} onClick={() => onCorrer(tipo)}>
          {NOMBRE_CORRIDA[tipo]}
        </Boton>
        <p className={styles.descripcion}>{descripcion}</p>
      </li>
    ))}
  </ul>
);

export default Acciones;
```

`panel/src/paginas/Corridas/Log.tsx`:

```tsx
import { useEffect, useRef } from "react";
import Boton from "../../componentes/Boton/Boton";
import Estado from "../../componentes/Estado/Estado";
import { ESTADO_CORRIDA, NOMBRE_CORRIDA } from "../../etiquetas";
import { useTranscurrido } from "../../hooks/useTranscurrido";
import type { Corrida } from "../../tipos";
import styles from "./Corridas.module.css";

interface LogProps {
  corrida: Corrida;
  onCancelar: () => void;
}

const Log = ({ corrida, onCancelar }: LogProps) => {
  const contenedor = useRef<HTMLDivElement>(null);
  const duracion = useTranscurrido(corrida.inicio, corrida.fin);
  const estado = ESTADO_CORRIDA[corrida.estado];
  const corriendo = corrida.estado === "corriendo";

  useEffect(() => {
    const elemento = contenedor.current;
    if (elemento) elemento.scrollTop = elemento.scrollHeight;
  }, [corrida.lineas]);

  return (
    <section className={styles.bloque} aria-labelledby="titulo-log">
      <header className={styles.encabezado}>
        <h2 id="titulo-log" className={styles.titulo}>
          {NOMBRE_CORRIDA[corrida.tipo]}
        </h2>
        <Estado tono={estado.tono}>{estado.texto}</Estado>
        <span className={styles.duracion}>{duracion}</span>
        <span className={styles.separador} />
        {corriendo && (
          <Boton variante="peligro" onClick={onCancelar}>
            Cancelar
          </Boton>
        )}
      </header>
      <div ref={contenedor} className={styles.lineas} role="log" aria-live="polite">
        {corrida.lineas.map(({ n, texto }) => (
          <div key={n}>{texto}</div>
        ))}
      </div>
    </section>
  );
};

export default Log;
```

`panel/src/paginas/Corridas/UltimoReporte.tsx`:

```tsx
import type { ErrorApi } from "../../api";
import Aviso from "../../componentes/Aviso/Aviso";
import Boton from "../../componentes/Boton/Boton";
import Estado from "../../componentes/Estado/Estado";
import { ESTADO_RESULTADO } from "../../etiquetas";
import { formatearFecha, formatearPesos, textoCantidad } from "../../formato";
import type { EstadoResultado, Reporte, ResultadoReporte } from "../../tipos";
import styles from "./Corridas.module.css";

const REVISABLES = new Set<EstadoResultado>(["nuevo", "noEncontrado", "error"]);

interface FilaResultadoProps {
  resultado: ResultadoReporte;
  onRevisar: (resultado: ResultadoReporte) => void;
}

const FilaResultado = ({ resultado, onRevisar }: FilaResultadoProps) => {
  const estado = ESTADO_RESULTADO[resultado.estado];
  const producto = resultado.producto
    ? `${resultado.producto.nombre} ${textoCantidad(resultado.cantidad ?? undefined, Boolean(resultado.producto.pesable))}`
    : "";
  const revisable = REVISABLES.has(resultado.estado);

  return (
    <li className={styles.resultado}>
      <Estado tono={estado.tono}>{estado.texto}</Estado>
      <span className={styles.original}>{resultado.original}</span>
      <span className={styles.producto}>{producto}</span>
      <span>
        {revisable && (
          <Boton variante="texto" onClick={() => onRevisar(resultado)}>
            Revisar
          </Boton>
        )}
      </span>
      {resultado.mensaje && <span className={styles.mensajeResultado}>{resultado.mensaje}</span>}
    </li>
  );
};

interface UltimoReporteProps {
  reporte: Reporte | null;
  cargando: boolean;
  error: ErrorApi | null;
  onRevisar: (resultado: ResultadoReporte) => void;
}

const UltimoReporte = ({ reporte, cargando, error, onRevisar }: UltimoReporteProps) => {
  if (cargando) return <p className={styles.nota}>Cargando el último reporte…</p>;
  if (error) return <Aviso tono="error">{error.message}</Aviso>;
  if (!reporte) return <p className={styles.nota}>Todavía no hay reportes. Corré Sugerir o Llenar carrito.</p>;

  const resumen = [formatearFecha(reporte.fecha), reporte.resumen, reporte.total ? formatearPesos(reporte.total) : null]
    .filter(Boolean)
    .join(" · ");

  return (
    <section className={styles.bloque} aria-labelledby="titulo-reporte">
      <header className={styles.encabezado}>
        <h2 id="titulo-reporte" className={styles.titulo}>
          Último reporte
        </h2>
        {reporte.simulado && <Estado tono="neutro">simulación</Estado>}
      </header>
      <p className={styles.resumen}>{resumen}</p>
      <ul className={styles.resultados}>
        {reporte.resultados.map((resultado) => (
          <FilaResultado key={resultado.id} resultado={resultado} onRevisar={onRevisar} />
        ))}
      </ul>
    </section>
  );
};

export default UltimoReporte;
```

`panel/src/paginas/Corridas/Corridas.tsx` (reemplazo completo):

```tsx
import Aviso from "../../componentes/Aviso/Aviso";
import { useCorridaActual } from "../../contexto/CorridaContext";
import { useAccionesCorrida } from "../../hooks/useAccionesCorrida";
import { useReporte } from "../../hooks/useReporte";
import Acciones from "./Acciones";
import Log from "./Log";
import UltimoReporte from "./UltimoReporte";
import styles from "./Corridas.module.css";

const Corridas = () => {
  const { corrida, enCurso } = useCorridaActual();
  const { datos: reporte, cargando, error } = useReporte();
  const { error: errorAccion, correr, cancelarCorrida, revisar } = useAccionesCorrida();

  return (
    <div className={styles.corridas}>
      <Acciones deshabilitado={enCurso} onCorrer={correr} />
      {errorAccion && <Aviso tono="error">{errorAccion}</Aviso>}
      {corrida && <Log corrida={corrida} onCancelar={cancelarCorrida} />}
      <UltimoReporte reporte={reporte} cargando={cargando} error={error} onRevisar={revisar} />
    </div>
  );
};

export default Corridas;
```

`panel/src/paginas/Corridas/Corridas.module.css`:

```css
.corridas {
  display: grid;
  gap: var(--espacio-6);
}

.acciones {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: var(--espacio-3);
  margin: 0;
  padding: 0;
  list-style: none;
}

.accion {
  display: grid;
  align-content: start;
  justify-items: start;
  gap: var(--espacio-2);
  padding: var(--espacio-4);
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
  background: var(--color-superficie);
}

.descripcion {
  margin: 0;
  color: var(--color-texto-suave);
  font-size: var(--texto-chico);
}

.bloque {
  display: grid;
  gap: var(--espacio-3);
}

.encabezado {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--espacio-3);
}

.titulo {
  margin: 0;
  font-size: var(--texto-titulo);
}

.duracion {
  color: var(--color-texto-suave);
  font-variant-numeric: tabular-nums;
}

.separador {
  flex: 1;
}

.lineas {
  max-height: 320px;
  overflow-y: auto;
  padding: var(--espacio-3) var(--espacio-4);
  border-radius: var(--radio);
  background: var(--color-neutro-fondo);
  font-family: var(--fuente-mono);
  font-size: var(--texto-chico);
  white-space: pre-wrap;
}

.resumen {
  margin: 0;
  color: var(--color-texto-suave);
}

.resultados {
  display: grid;
  margin: 0;
  padding: 0;
  border: 1px solid var(--color-borde);
  border-radius: var(--radio);
  background: var(--color-superficie);
  list-style: none;
}

.resultado {
  display: grid;
  grid-template-columns: 130px minmax(120px, 1fr) minmax(160px, 2fr) auto;
  align-items: center;
  gap: var(--espacio-3);
  padding: var(--espacio-2) var(--espacio-3);
  border-bottom: 1px solid var(--color-borde);
}

.resultado:last-child {
  border-bottom: 0;
}

.original {
  font-weight: 600;
}

.producto {
  color: var(--color-texto-suave);
}

.mensajeResultado {
  grid-column: 2 / -1;
  color: var(--color-error);
  font-size: var(--texto-chico);
}

.nota {
  color: var(--color-texto-suave);
}

@media (max-width: 640px) {
  .resultado {
    grid-template-columns: auto 1fr;
  }

  .mensajeResultado {
    grid-column: 1 / -1;
  }
}
```

- [ ] **Step 3: Tests y tipos**

Run: `npm test && npm run tipos`
Expected: PASS y `tsc` sin errores.

- [ ] **Step 4: Probar en el navegador (corre Sugerir de verdad)**

`cp productos.json data/productos.antes.json`. Run (en segundo plano): `npx vite --port 5199 --strictPort` y abrí `http://127.0.0.1:5199/#/corridas`.
Expected:
- Se ve el último reporte del 5/10, con "Total" y la fila ERROR de "Bolsa" con su mensaje y "Revisar".
- "Revisar" en Bolsa abre Productos con el editor de `bolsa`. Volvé a Corridas.
- "Sugerir" deshabilita las tres acciones y muestra el log en vivo con el tiempo corriendo. En Productos aparece el aviso "Corriendo Sugerir… ver log" y la edición queda deshabilitada.
- Recargar la página a mitad de la corrida muestra el log completo, sin líneas repetidas.
- Al terminar, el estado pasa a "Terminó bien", el reporte se recarga con la etiqueta "simulación" y los productos se recargan.
- "Llenar carrito" muestra la confirmación con la lista "Compras". **Elegí Cancelar** (no cargues el carrito real) y no arranca ninguna corrida.

Al terminar: `cp data/productos.antes.json productos.json` y pará el server.

- [ ] **Step 5: Stage**

```bash
git add panel/src/hooks panel/src/paginas/Corridas
```

---

### Task 15: README y verificación de punta a punta

**Files:**
- Modify: `README.md`

**Interfaces:**
- Consumes: todo lo anterior.
- Produces: documentación actualizada.

- [ ] **Step 1: Sección "Panel"**

En `README.md`, inmediatamente antes de `## productos.json`, agregá:

````md
## Panel

```sh
npm run panel
```

Abre en el navegador un panel que solo escucha en tu Mac (`127.0.0.1`) con tres pestañas:

- **Productos**: los que dicen REVISAR primero. Con `✓` los das por buenos. Con **Editar** cambiás el producto, buscándolo en Coto o pegando el link o el PLU, la cantidad por defecto, si es pesable o si se ignora.
- **Ajustes**: lista de Recordatorios, sucursal, Chrome y tiempos. Se guardan en `ajustes.json` y se aplican en la próxima corrida.
- **Corridas**: Sugerir, Llenar carrito e Iniciar sesión, con el log en vivo y el último reporte. Desde el reporte, **Revisar** te lleva al producto.

Para buscar en Coto usa el Chrome de compras: si está cerrado, lo abre sin traerlo al frente. Mientras corre Sugerir o Llenar carrito no se pueden editar productos.
````

- [ ] **Step 2: Instalación, comandos, configuración y estructura**

En "Instalación (una sola vez)", reemplazá el párrafo que empieza con "Después de `npm run sugerir`, abrí `productos.json`…" por:

```md
Después de `npm run sugerir`, abrí el panel (`npm run panel`) y revisá los productos marcados REVISAR. También podés editar `productos.json` a mano: si alguno no es el que comprás, cambiá el `plu` (es el número de la URL o de la foto del producto en Coto, con ceros adelante hasta 8 dígitos) y borrá `"revisar"`.
```

En la tabla de "Comandos", agregá estas filas debajo de `npm run login`:

```md
| `npm run panel` | Abre el panel de configuración en el navegador |
| `npm run tipos` | Revisa los tipos del front del panel |
```

y cambiá la fila de `npm test` por:

```md
| `npm test` | Tests de lo que no depende del navegador (Node y front del panel) |
```

Reemplazá la sección "## Configuración" completa por:

```md
## Configuración

En `ajustes.json`, o desde la pestaña Ajustes del panel: nombre de la lista de Recordatorios, sucursal de Coto (`090`), app y puerto de Chrome, cuánto espera a que te loguees si la sesión se venció, la pausa entre productos y si guarda los productos nuevos. Si falta el archivo se usan esos valores por defecto.
```

En "## Estructura", reemplazá el bloque por:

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
src/coto.js          API de Coto (corre dentro de la página)
src/navegador.js     abre Chrome y se conecta por CDP
src/recordatorios.js Recordatorios, stdin y notificaciones
src/reporte.js       resumen de cada corrida
panel/api/           API del panel (montada en Vite)
panel/src/           front del panel (React + TypeScript)
```

- [ ] **Step 3: Verificación final**

Run: `npm test && npm run tipos`
Expected: todo en verde.

Run: `npm run probar`
Expected: el CLI sigue andando igual que antes. Abre el Chrome de compras, lista los productos de `ejemplos/lista.txt` y termina con "(simulación, no toqué el carrito)".

Run: `git status --short`
Expected: solo archivos de este plan. `productos.json` y `ajustes.json` sin cambios: si los hay, restaurá las copias de `data/`.

- [ ] **Step 4: Stage**

```bash
git add README.md
```

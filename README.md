# Cartly

Every Monday morning, Cartly reads your **Compras** list in macOS Reminders, loads those products into your Coto Digital cart and leaves Chrome open on the cart. You do the paying.

![Cartly panel with sample data](docs/screenshot.png)

## Overview

[Coto Digital](https://www.coto.com.ar/) is the online store of Coto, an Argentine supermarket chain. Cartly is a personal automation for macOS: it turns the free-text items on a Reminders list (`Leche x2`, `Banana x 1,5`) into Coto products, fills the cart through the site's own API from a dedicated Chrome profile, ticks off what it loaded, and stops before checkout. A local web panel lets you review product mappings, browse current offers, change settings and launch runs.

The code, file names, npm scripts and UI are in Spanish. This README keeps every identifier, command, file name and label verbatim, so you can type or find them as written, and explains them in English.

## How it works

1. Reads the pending (not completed) reminders from the list, for example `Leche x2`, `Banana x 1,5`, `Yerba Playadito`. The list is **Compras** by default (setting `listaRecordatorios`). With `--archivo` or `--stdin` it reads the list from a file or from standard input instead.
2. Splits each line into a key and a quantity (see [Writing the list](#writing-the-list)).
3. Looks up each key in `productos.json`. If it is not there, it searches Coto (the first 5 results available at your branch), picks the result that shares the most words with what you wrote (the first one on a tie) and, when `guardarNuevos` is on (the default), saves it to `productos.json` with `"revisar": true` so you can review it.
4. Opens Chrome with its own profile, signed in to Coto, and fills the cart with the site's API (the same one the "Agregar" button uses). Quantities are set, not added, and lines that point to the same product are combined.
5. Ticks (marks as completed) in Reminders the items that made it into the cart. Ignored items, items not found and items that failed stay unticked. `npm run sugerir` ticks nothing.
6. Leaves Chrome on `coto.com.ar/carrito` (dry runs skip this), sends a macOS notification titled `Compra de Coto` with the summary, prints the report with the cart total and saves the details to `data/ultimo-reporte.json`.

If there is no Coto session, it sends a notification and waits `esperaLoginMinutos` (5 by default) for you to sign in in that Chrome window; after that it fails and asks you to run `npm run login`. Any error ends with a "No pude armar el carrito: ..." notification. Chrome stays open after the script exits.

Each list line ends up with one of these statuses in the report (also shown under Runs in the panel):

| Status | Meaning |
|---|---|
| `OK` | Found in `productos.json` and loaded |
| `NUEVO` | Not in `productos.json`; found by search, loaded and flagged for review |
| `NO ENCONTRADO` | Not in `productos.json` and the search returned nothing |
| `IGNORADO` | Marked `"ignorar": true` in `productos.json`, skipped |
| `ERROR` | Coto rejected the cart update; the message is shown next to it |

## Features

- Reads the shopping list from Reminders, a text file or standard input.
- Free-text quantities (`x4`, `2 Leche`, `x 1,5` kg) that ignore package sizes such as `500 g` or `2,25 L`.
- Remembers which Coto product each list item maps to, and maps new items automatically with a review flag.
- Idempotent cart filling: running it twice leaves the same cart.
- Dry runs (`sugerir`, `probar`) that map products without touching the cart or ticking reminders.
- Ticks off loaded reminders and reports what happened by notification, console and JSON file.
- Local panel to review mappings, browse supermarket offers at your branch, add offers to the list in one click, edit settings and launch runs with a live log.
- A `Cartly.app` desktop shortcut that opens the panel with a double-click, starting it in the background if it is not running.
- Unattended Monday runs with `pmset` and a Shortcuts automation.

## Tech stack

- Node.js 22 or later, ES modules.
- [`playwright-core`](https://playwright.dev/) to drive your installed Chrome over the Chrome DevTools Protocol. No browser is downloaded.
- JavaScript for Automation (JXA) through `osascript` to read, tick and add reminders and to show notifications.
- Panel: a Vite dev server with a custom plugin that mounts the panel API as middleware, a React 19 + TypeScript front end, CSS Modules with `clsx`, and Server-Sent Events for the live run log.
- Tests: `node:test` for the Node code, Vitest with Testing Library and jsdom for the panel front end.

## Project structure

```text
.
├── ajustes.json            editable settings (list, branch, Chrome, timings)
├── config.js               builds the runtime config from ajustes.json and src/constantes.js
├── productos.json          list key -> Coto product
├── package.json            npm scripts and dependencies
├── vite.config.js          panel dev server: root panel/, 127.0.0.1:5273, API plugin
├── vitest.config.js        Vitest setup for the panel front end (jsdom)
├── data/                   generated at runtime, git-ignored
│   ├── ultimo-reporte.json     report of the last run
│   ├── ultima-corrida.log      log of the last run (scripts/correr.sh or the panel)
│   ├── panel.log               log of the panel server started by Cartly.app
│   ├── lista.txt               list received on stdin by scripts/correr.sh
│   ├── ofertas.json            reviewed offers (written by the panel)
│   └── historial-coto.json     Coto order history (written by the panel)
├── docs/superpowers/       design specs and implementation plans (in Spanish)
├── ejemplos/lista.txt      sample list used by npm run probar
├── panel/                  local panel
│   ├── index.html              page entry
│   ├── public/icono.svg        app icon, also the panel's favicon
│   ├── tsconfig.json           TypeScript config used by npm run tipos
│   ├── api/                    panel API, mounted in Vite (plugin.js)
│   │   ├── corridas.js             starts Sugerir, Llenar carrito and Iniciar sesión and streams the log
│   │   ├── coto.js                 shared connection to the shopping Chrome for searches and offers
│   │   ├── ofertas.js              Ofertas view and routes
│   │   ├── ocupado.js              blocks Sugerir and Llenar carrito while offers are being reviewed
│   │   └── ...                     productos, ajustes, reporte, busqueda, plu, routing and HTTP helpers
│   └── src/                    front end (React + TypeScript): paginas/, componentes/, hooks/, contexto/
├── scripts/                shell entry points
│   ├── correr.sh               entry point for Shortcuts or manual runs
│   ├── entorno.sh              PATH setup (nvm, Homebrew) shared by the scripts
│   ├── crear-acceso-directo.sh builds Cartly.app and its icon
│   ├── abrir-panel.sh          what Cartly.app runs
│   └── servidor-panel.sh       what launchd runs to start the panel server
├── src/                    command line and core logic
│   ├── index.js                orchestration
│   ├── login.js                opens the shopping Chrome to sign in
│   ├── abrirPanel.js           starts the panel server if needed and opens it (used by Cartly.app)
│   ├── instalarServidor.js     registers the panel server with launchd
│   ├── servidorPanel.js        panel URL and health check, launchd agent
│   ├── ajustes.js              defaults, validation and reading/writing of ajustes.json
│   ├── constantes.js           file paths, URLs, Chrome profile, panel port and launchd label
│   ├── lista.js                list parsing and quantities
│   ├── productos.js            mapping, result picking, quantities and safe writes to productos.json
│   ├── ofertas.js              Coto offers by category, labels and promo quantities
│   ├── historial.js            Coto orders and purchase counts
│   ├── agregarOferta.js        reminder text and saved product when you click + Lista
│   ├── coto.js                 unofficial Coto API (runs inside the page)
│   ├── navegador.js            opens Chrome and connects over CDP
│   ├── recordatorios.js        Reminders, stdin and notifications
│   ├── reporte.js              summary of each run
│   └── util.js                 sequential runs, retries and atomic JSON writes
└── test/                   node:test suites for src/ and panel/api/, with Coto fixtures
```

## Requirements

- macOS with the Reminders app. Cartly uses `osascript`, `open` and macOS notifications. The scheduled run uses `pmset` and a Shortcuts automation (macOS Tahoe).
- Node.js 22 or later.
- Google Chrome, or another Chromium-based browser set in `appChrome`.
- A Coto Digital account.

## Installation

Do this once:

```sh
git clone <repo-url> Cartly
cd Cartly
npm install
npm run login      # opens the shopping Chrome: sign in to Coto there
npm run sugerir    # reads your real list and fills in productos.json WITHOUT touching the cart
```

If your list is not called **Compras** or your branch is not `090`, change them first in `ajustes.json` or in the panel's Settings tab (see [Configuration](#configuration)).

After `npm run sugerir`, open the panel (`npm run panel`) and review the products marked `REVISAR`. You can also edit `productos.json` by hand: if a product is not the one you buy, change its `plu` (the number in the product's URL or image on Coto, padded with leading zeros to 8 digits) and remove `"revisar"`.

To try it end to end, `npm start` fills the cart with your current list.

## Usage

### Writing the list

Write one product per reminder. Quantities go as `Yogur x4`, `x4 Yogur`, `2 Leche` or `Banana x 1,5` (kg). Sizes such as `Coca Cola x 2,25 L` or `Yerba 500 g` are not taken as quantities. Leading bullets (`-`, `*`, `•`, `·`) are ignored.

The quantity is **set**, not added: if you run the script twice, the cart ends up the same. Whatever was already in the cart and is not on the list is left alone. When a line has no quantity, the product's `cantidad` from `productos.json` is used, or 1.

### The panel

```sh
npm run panel
```

Starts a local server that only listens on your Mac (`127.0.0.1`, port `5273`) and opens the panel, titled **Compras Coto**, in your browser. If the panel is already running (from `Cartly.app`, for example), it stops with `Port 5273 is already in use`: open `http://127.0.0.1:5273/` instead. It has four tabs.

**Products** (`Productos`) lists `productos.json`.

- The tab badge counts the products to review. When there are any, the tab opens on the `Para revisar` (to review) filter; `Todos` (all) and `Ignorados` (ignored) show the rest, and the search box filters by key, name or PLU.
- `✓` accepts a flagged product as it is.
- **Editar** (edit) changes a product: pick it by searching Coto (`Buscar en Coto`) or by pasting its link or PLU (`PLU o link`), and set the default quantity (`Cantidad por defecto`), whether it is sold by the kilo (`Se vende por kilo`) or whether to skip it (`Ignorar: no lo compro en Coto`). Saving clears the review flag. **Borrar** deletes the entry.
- **Agregar** (add) creates a mapping for a new key by hand.

**Offers** (`Ofertas`) shows the supermarket offers at your branch.

- When you open it, it fetches offers on its own only if they were never fetched or if what is saved is from another day (or another branch); otherwise it shows the saved ones. **Revisar ofertas** fetches them again.
- Offers are grouped by category (Frescos, Perfumería, Bebidas, Limpieza, Almacén, Congelados) and subcategory, with counts, a search box and a summary line with the branch and when they were fetched.
- `★ Lo tuyo` (yours) gathers the offers on things you already buy, from `productos.json` and from your Coto orders, sorted by how many times you bought them. Inside each category they also come first, marked `En tus productos` or `Comprado N veces`.
- `+ Lista` creates the reminder with the quantity the promo needs (a 2X1 becomes `x2`) and saves that exact product in `productos.json`, so the next run loads it instead of searching. An offer that is already on the list shows `✓ En la lista`.
- Reading your orders requires a session started with your password: Runs → Sign in (`Corridas → Iniciar sesión`). A session restored from cookies is not enough; the tab tells you when the history is missing.
- While offers are being reviewed, Sugerir and Llenar carrito cannot be started.

**Settings** (`Ajustes`) edits the Reminders list, the branch, Chrome and timings. They are saved to `ajustes.json`, validated, and apply from the next run.

**Runs** (`Corridas`) launches **Sugerir** (dry run), **Llenar carrito** (fill cart, asks for confirmation first) and **Iniciar sesión** (sign in), one at a time, with a live log (**Cancelar** stops a running run) and the last report. From the report, **Revisar** (review) on a `NUEVO`, `NO ENCONTRADO` or `ERROR` line takes you to that product. The log is also written to `data/ultima-corrida.log`.

To search Coto, the panel uses the shopping Chrome and opens it if it is closed. It never navigates your Coto tab (the cart tab, for example): if that tab cannot be used to search, it opens a tab of its own and reuses it. While Sugerir or Llenar carrito is running, products cannot be edited and offers cannot be reviewed or added to the list.

### Desktop shortcut

```sh
npm run acceso-directo
```

Creates `Cartly.app` on your Desktop, with the Cartly icon (a cart with a tick). Double-click it, or drag it to the Dock, to open the panel without a terminal: if the panel server is not running it starts it in the background, waits for it and opens `http://127.0.0.1:5273/` in your default browser. Each double-click opens a new tab. The server keeps running after you close the tab, and its log goes to `data/panel.log`.

To create it in another folder, pass it as an argument: `npm run acceso-directo -- ~/Applications`. If that folder already has a `Cartly.app` that is not this shortcut, the command stops without touching it.

macOS stops whatever an app leaves running as soon as the app quits, so `Cartly.app` cannot start the server itself. Instead, `npm run acceso-directo` also registers a launchd agent, `~/Library/LaunchAgents/local.cartly.panel.plist`, that never starts on its own, and the app asks launchd to start it (`launchctl kickstart`). macOS may notify you that a background item was added; it shows up in **System Settings → General → Login Items & Extensions**.

The app and the agent point to this clone: if you move it, or change Node versions with nvm, run `npm run acceso-directo` again. To stop the server: `launchctl kill TERM gui/$(id -u)/local.cartly.panel`. To remove everything:

```sh
launchctl bootout gui/$(id -u)/local.cartly.panel
rm ~/Library/LaunchAgents/local.cartly.panel.plist
rm -r ~/Desktop/Cartly.app
```

### productos.json

```json
{
  "leche": { "plu": "00251876", "nombre": "Leche Larga Vida ... La Serenisima 1l", "cantidad": 2 },
  "banana": { "plu": "00000446", "nombre": "Banana Cavendish X Kg", "pesable": true },
  "vino": { "ignorar": true }
}
```

- The key is what you write in the reminder, without the quantity, in lowercase and without accents.
- `plu`: Coto's product number, 8 digits with leading zeros.
- `nombre`: the product name on Coto, for display.
- `cantidad`: the quantity used when the reminder does not give one.
- `pesable`: sold by the kilo, in 250 g steps. Quantities are rounded to 0.25 kg; other products are rounded to whole units.
- `ignorar`: skips it (things on the list you do not buy at Coto).
- `revisar`: added to products found by search; remove it once you have checked the product.

The file is kept sorted by key and written atomically.

### Command line

The npm scripts wrap `node src/index.js`, which accepts:

| Option | Effect |
|---|---|
| (none) | Reads the Reminders list set in `listaRecordatorios` |
| `--archivo <file>` | Reads the list from a text file, one item per line |
| `--stdin` | Reads the list from standard input |
| `--simular` | Dry run: maps products but does not touch the cart or tick reminders |

A dry run still opens Chrome, searches Coto for unmapped items, saves them to `productos.json` (if `guardarNuevos` is on) and writes `data/ultimo-reporte.json`. Ticking always works on the Reminders list from the settings, whatever the source of the list.

## Scheduling it for Mondays

### 1. Wake the Mac on its own

```sh
sudo pmset repeat wakeorpoweron M 07:55:00
```

### 2. Shortcuts automation (macOS Tahoe)

Labels are shown in English with the Spanish macOS label in parentheses.

1. Open **Shortcuts → Automation → New Automation → Time of Day** (`Atajos → Automatización → Nueva automatización → Hora del día`): 8:00, weekly, Monday. Choose **Run Immediately** (`Ejecutar inmediatamente`).
2. Add **Find Reminders** (`Buscar recordatorios`), filtered to the **Compras** list and not completed (`Lista es Compras`, `Está completado es No`).
3. Add **Run Shell Script** (`Ejecutar script de shell`): shell `zsh`, input the Reminders from the previous step (`Recordatorios`), pass input `to stdin` (`a stdin`), and this script, using the path of your clone:

   ```sh
   /path/to/Cartly/scripts/correr.sh
   ```

If you would rather have the script read Reminders itself, step 3 without input is enough. The first time, macOS asks for permission to access Reminders.

`scripts/correr.sh` loads `nvm` if it is installed and adds the Homebrew paths, because Shortcuts runs with a minimal `PATH`. If it receives the list on stdin it saves it to `data/lista.txt` and runs `node src/index.js --archivo data/lista.txt`; otherwise it reads Reminders directly. Extra arguments are passed through (for example `scripts/correr.sh --simular`), and the output is copied to `data/ultima-corrida.log`.

## Commands

| Command | What it does |
|---|---|
| `npm start` | Reads Reminders, fills the cart and ticks what it loaded |
| `npm run sugerir` | Reads Reminders and fills in `productos.json` without touching the cart |
| `npm run probar` | Same as `sugerir`, but with `ejemplos/lista.txt` |
| `npm run login` | Opens the shopping Chrome to sign in |
| `npm run panel` | Opens the configuration panel in the browser |
| `npm run acceso-directo` | Creates `Cartly.app` on the Desktop and registers the panel server with launchd |
| `npm run tipos` | Type-checks the panel front end (`tsc -p panel`) |
| `npm test` | Tests for everything that does not depend on the browser (Node and the panel front end) |
| `node src/index.js --archivo lista.txt` | Uses a list from a file |
| `node src/index.js --stdin` | Reads the list from standard input |
| `scripts/correr.sh` | Shortcuts entry point; also works by hand |

## Configuration

Settings live in `ajustes.json` and can also be edited from the panel's Settings tab (`Ajustes`). Missing keys, or a missing file, fall back to the defaults below. The panel validates values when saving; hand edits are read as they are.

| Key | Default | Panel label | Meaning |
|---|---|---|---|
| `listaRecordatorios` | `"Compras"` | `Lista` | Reminders list to read, tick and add offers to |
| `sucursal` | `"090"` | `Sucursal` | Coto branch (3 digits) that Coto Digital uses for your delivery address; filters searches and offers |
| `claveBusqueda` | `null` | `Clave de búsqueda` | Fallback for the site's search key, which is normally read from the page. Leave it empty |
| `appChrome` | `"Google Chrome"` | `App` | Name of the Chrome app to open |
| `puertoChrome` | `9333` | `Puerto` | Remote debugging port of the shopping Chrome (1024 to 65535) |
| `esperaLoginMinutos` | `5` | `Espera de login (minutos)` | How long to wait for you to sign in if the session expired |
| `pausaEntreProductosMs` | `300` | `Pausa entre productos (ms)` | Pause between products when filling the cart |
| `guardarNuevos` | `true` | `Guardar productos nuevos` | Save products found by search to `productos.json`, flagged for review |

`config.js` combines these settings with the fixed values in `src/constantes.js`: the paths of `ajustes.json`, `productos.json` and `data/`, the Coto URLs and the Chrome profile folder.

## Testing

```sh
npm test
npm run tipos
```

`npm test` runs `node --test` over `test/**/*.test.js` (list parsing, mapping, reports, offers, order history, Coto API calls with a mocked `fetch`, and the panel API against a local test server) and then Vitest over `panel/src/**/*.test.{ts,tsx}` (front-end helpers and components in jsdom). Neither needs Chrome, Reminders or a Coto account; Coto responses come from `test/fixtures/`. `npm run tipos` type-checks the panel.

## Caveats

- It uses Coto Digital's internal API, which is not public: if Coto changes the site, it may stop working.
- The shopping Chrome uses a separate profile (`~/Library/Application Support/cartly/chrome`) with a local debugging port (9333 by default) while it is open. Do not keep other accounts there.
- If the Coto session expired, you get a notification and the script waits 5 minutes (`esperaLoginMinutos`) for you to sign in in that window.
- It never confirms the purchase: the last click is yours.
- The panel has no authentication. It only listens on `127.0.0.1` and rejects write requests that do not come from the panel itself as JSON.
- When `Cartly.app` starts the panel, the panel's runs are started by launchd instead of Terminal, so the first run that reads Reminders may ask for permission again.

## License

Released under the [MIT License](LICENSE).

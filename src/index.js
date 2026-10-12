// Lee la lista de compras, la traduce a productos de Coto y llena el carrito.
//   node src/index.js                  lee la lista de Recordatorios (config.listaRecordatorios)
//   node src/index.js --stdin          lee la lista de la entrada estándar
//   node src/index.js --archivo x.txt  lee la lista de un archivo
//   --simular                          busca los productos pero no toca el carrito
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import config from "../config.js";
import { llamar } from "./coto.js";
import { parsearLista } from "./lista.js";
import { abrirChrome, conectar } from "./navegador.js";
import {
  agregarNuevos,
  agruparPorPlu,
  cargarProductos,
  conProductoNuevo,
  elegirResultado,
  guardarProductos,
  resolverItem,
} from "./productos.js";
import {
  elegirParaTildar,
  leerEntradaEstandar,
  leerPendientes,
  leerRecordatorios,
  notificar,
  tildarRecordatorios,
} from "./recordatorios.js";
import { armarReporte } from "./reporte.js";
import { enSerie, esperar, esperarHasta } from "./util.js";

const { values: opciones } = parseArgs({
  options: {
    archivo: { type: "string" },
    stdin: { type: "boolean", default: false },
    simular: { type: "boolean", default: false },
  },
});

const leerLista = () => {
  if (opciones.archivo) return readFile(opciones.archivo, "utf8");
  if (opciones.stdin) return leerEntradaEstandar();
  return leerRecordatorios(config.listaRecordatorios);
};

const esperarSitioListo = async (page) => {
  const listo = await esperarHasta(async () => {
    const estado = await llamar(page, "estado");
    return estado.sesion && (estado.claveBusqueda || Boolean(config.claveBusqueda));
  });
  if (!listo) throw new Error("La página de Coto no terminó de cargar (no encontré la sesión o la clave de búsqueda)");
};

const asegurarLogin = async (page) => {
  if (await llamar(page, "estaLogueado")) return;
  await notificar("Iniciá sesión en Coto en la ventana de Chrome que se abrió");
  console.log(`No hay sesión iniciada en Coto. Espero ${config.esperaLoginMinutos} minutos a que te loguees...`);
  const logueado = await esperarHasta(() => llamar(page, "estaLogueado"), {
    intentos: config.esperaLoginMinutos * 12,
    intervaloMs: 5000,
  });
  if (!logueado) throw new Error("No hay sesión iniciada en Coto. Corré `npm run login` y volvé a intentar.");
  await page.goto(config.urlInicio, { waitUntil: "domcontentloaded" });
  await esperarSitioListo(page);
};

const buscarSiFalta = (page) => async (item) => {
  if (item.estado !== "sinMapeo") return item;
  const resultados = await llamar(page, "buscar", {
    texto: item.nombre,
    sucursal: config.sucursal,
    clave: config.claveBusqueda,
  });
  return conProductoNuevo(item, elegirResultado(item.nombre, resultados));
};

const cargarCarrito = async (page, items) => {
  const respuestas = await enSerie(async ({ plu, cantidad }) => {
    const respuesta = await llamar(page, "fijarCantidad", { plu, cantidad });
    await esperar(config.pausaEntreProductosMs);
    return [plu, respuesta];
  })(agruparPorPlu(items));
  const porPlu = Object.fromEntries(respuestas);
  return items.map((item) =>
    item.producto && !porPlu[item.producto.plu].ok
      ? { ...item, estado: "error", mensaje: porPlu[item.producto.plu].mensaje }
      : item,
  );
};

const tildarCargados = (resultados) =>
  leerPendientes(config.listaRecordatorios)
    .then((pendientes) => tildarRecordatorios(elegirParaTildar(pendientes, resultados)))
    .catch((error) => {
      console.error(`No pude tildar los recordatorios: ${error.message}`);
      return null;
    });

const guardarReporte = async (reporte) => {
  await mkdir(config.carpetaDatos, { recursive: true });
  const contenido = JSON.stringify({ fecha: new Date().toISOString(), ...reporte }, null, 2);
  await writeFile(path.join(config.carpetaDatos, "ultimo-reporte.json"), `${contenido}\n`);
};

const main = async () => {
  const items = parsearLista(await leerLista());
  if (!items.length) {
    console.log("La lista está vacía, no hay nada para cargar.");
    return notificar("La lista de compras está vacía");
  }

  const productos = await cargarProductos(config.archivoProductos);
  await abrirChrome(config.chrome, config.urlInicio);
  const page = await conectar(config.chrome, config.urlInicio);
  await esperarSitioListo(page);
  await asegurarLogin(page);

  const resueltos = await enSerie(buscarSiFalta(page))(items.map(resolverItem(productos)));
  if (config.guardarNuevos) await guardarProductos(config.archivoProductos, agregarNuevos(productos, resueltos));

  const resultados = opciones.simular ? resueltos : await cargarCarrito(page, resueltos);
  const carrito = opciones.simular ? [] : await llamar(page, "leerCarrito");
  if (!opciones.simular) await page.goto(config.urlCarrito, { waitUntil: "domcontentloaded" });
  const tildados = opciones.simular ? undefined : await tildarCargados(resultados);

  const reporte = armarReporte(resultados, carrito, { simulado: opciones.simular, tildados });
  console.log(reporte.texto);
  await guardarReporte(reporte);
  await notificar(reporte.resumen);
};

// Salgo sin cerrar el navegador: Chrome queda abierto con el carrito
main()
  .then(() => process.exit(0))
  .catch(async (error) => {
    console.error(error);
    await notificar(`No pude armar el carrito: ${error.message}`);
    process.exit(1);
  });

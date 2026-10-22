import assert from "node:assert/strict";
import { mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { after, before, beforeEach, describe, test } from "node:test";
import { ErrorApi } from "../../panel/api/http.js";
import { crearOcupado } from "../../panel/api/ocupado.js";
import { armarVista, crearOfertas, rutasDeOfertas } from "../../panel/api/ofertas.js";
import { HISTORIAL_VACIO } from "../../src/historial.js";
import { esperar } from "../../src/util.js";
import { carpetaTemporal, levantarRutas } from "./ayudas.js";

const fixture = async (nombre) => JSON.parse(await readFile(new URL(`../fixtures/${nombre}`, import.meta.url), "utf8"));

const OFERTAS_DE_COTO = (await fixture("coto-ofertas.json")).response.results.map(({ data }) => data);
const PRODUCTOS = { manteca: { plu: "00228676", nombre: "Manteca TONADITA 200g", pesable: false } };
const AJUSTES = { listaRecordatorios: "Compras", sucursal: "090" };
const DETALLE = {
  domicilio: {
    Frescos: [
      {
        cantidad: 1,
        commerceItem: { catalogRefId: "sku00000446", productDisplayName: "Banana Cavendish X Kg", quantity: 1000 },
      },
    ],
  },
};
const ahora = () => new Date("2026-10-22T12:00:00Z");

const categoriaRaiz = (data) => data.groups.find(({ path: ruta }) => ruta === "/categoria").group_id;

const porGrupo = (ofertas) =>
  ofertas.reduce(
    (grupos, data) => ({ ...grupos, [categoriaRaiz(data)]: [...(grupos[categoriaRaiz(data)] ?? []), data] }),
    {},
  );

const manteca = OFERTAS_DE_COTO.find(({ sku_plu }) => String(sku_plu) === "228676");

const sinteticas = (cantidad, desde = 0) =>
  Array.from({ length: cantidad }, (_, posicion) => ({ ...manteca, sku_plu: 900000 + desde + posicion }));

const crearCotoFalso = ({
  grupos = porGrupo(OFERTAS_DE_COTO),
  totalDe = (grupo, delGrupo) => delGrupo.length,
  pedidos = "coto-pedidos.json",
  detalleQueFalla = null,
} = {}) => {
  const llamadas = { paginas: [], detalles: [], fallarOfertas: false, detalleQueFalla };
  const coto = {
    ofertas: async ({ grupo, pagina }) => {
      llamadas.paginas = [...llamadas.paginas, { grupo, pagina }];
      if (llamadas.fallarOfertas) throw new ErrorApi(502, "No pude hablar con Coto: x");
      const delGrupo = grupos[grupo] ?? [];
      return { total: totalDe(grupo, delGrupo), resultados: delGrupo.slice((pagina - 1) * 200, pagina * 200) };
    },
    pedidos: () => fixture(pedidos),
    detallePedido: async (orderId) => {
      llamadas.detalles = [...llamadas.detalles, orderId];
      if (orderId === llamadas.detalleQueFalla) throw new ErrorApi(502, "No pude hablar con Coto: detalle");
      return DETALLE;
    },
  };
  return { coto, llamadas };
};

const paginasDe = (llamadas, grupo) =>
  llamadas.paginas.filter((llamada) => llamada.grupo === grupo).map(({ pagina }) => pagina);

const corridas = {
  ocupada: false,
  asegurarLibre() {
    if (this.ocupada) throw new ErrorApi(409, "Hay una corrida en curso");
  },
};

let registro;

const recordatorios = {
  leerPendientes: async () => {
    await registro.alLeer();
    if (registro.fallarAlLeer) throw new Error("Recordatorios no respondió");
    return registro.pendientes;
  },
  agregarRecordatorio: async (lista, texto) => {
    if (registro.fallarAlAgregar) throw new Error("Recordatorios no respondió");
    await new Promise((resolver) => setTimeout(resolver, registro.demoraAlAgregar));
    registro.agregados = [...registro.agregados, { lista, texto }];
    registro.pendientes = [...registro.pendientes, { id: String(registro.pendientes.length + 1), nombre: texto }];
  },
};

const prepararCarpeta = async () => {
  const carpeta = await carpetaTemporal();
  const archivos = {
    archivoAjustes: path.join(carpeta, "ajustes.json"),
    archivoProductos: path.join(carpeta, "productos.json"),
    carpetaDatos: path.join(carpeta, "data"),
  };
  await writeFile(archivos.archivoAjustes, JSON.stringify(AJUSTES));
  await writeFile(archivos.archivoProductos, JSON.stringify(PRODUCTOS));
  return archivos;
};

const levantarOfertas = async (coto) => {
  const archivos = await prepararCarpeta();
  const ocupado = crearOcupado();
  const errores = [];
  const anotarError = (mensaje) => errores.push(mensaje);
  const ofertas = crearOfertas({ ...archivos, coto, corridas, ocupado, recordatorios, ahora, anotarError });
  return { ...archivos, ocupado, errores, servidor: await levantarRutas(rutasDeOfertas({ ofertas })) };
};

const levantarParaTest = async (t, coto) => {
  const levantado = await levantarOfertas(coto);
  t.after(() => levantado.servidor.cerrar());
  return levantado;
};

let principal;

before(async () => {
  principal = await levantarOfertas(crearCotoFalso().coto);
});

after(() => principal.servidor.cerrar());

beforeEach(async () => {
  corridas.ocupada = false;
  await writeFile(principal.archivoProductos, JSON.stringify(PRODUCTOS));
  registro = {
    pendientes: [{ id: "1", nombre: "Manteca x2" }],
    agregados: [],
    fallarAlLeer: false,
    fallarAlAgregar: false,
    demoraAlAgregar: 0,
    alLeer: async () => undefined,
  };
});

test("GET sin haber revisado devuelve null", async () => {
  assert.equal((await principal.servidor.pedir("GET", "/api/ofertas")).datos, null);
});

test("revisar guarda las ofertas de las 6 categorías y arma la vista", async () => {
  const { status, datos } = await principal.servidor.pedir("POST", "/api/ofertas/revisar");
  assert.equal(status, 200);
  assert.equal(datos.ofertas.length, 13);
  assert.equal(datos.fecha, "2026-10-22T12:00:00.000Z");
  assert.equal(datos.sucursal, "090");
  assert.equal(datos.vencido, false);
  assert.deepEqual(datos.historial, { disponible: true, pedidos: 5, actualizado: "2026-10-22T12:00:00.000Z" });
  assert.deepEqual(datos.categorias.map(({ nombre }) => nombre), ["Frescos", "Bebidas", "Congelados", "Perfumería"]);
  const banana = datos.ofertas.find(({ plu }) => plu === "00000446");
  assert.equal(banana.vecesComprado, 5);
  assert.equal(banana.etiqueta, "−50%");
  const manteca = datos.ofertas.find(({ plu }) => plu === "00228676");
  assert.equal(manteca.enProductos, true);
  assert.equal(manteca.enLista, true);
  const coca = datos.ofertas.find(({ plu }) => plu === "00470498");
  assert.equal(coca.cantidadSugerida, 8);
  assert.equal(coca.condicion, "c/u llevando 8");
  assert.deepEqual(coca, {
    plu: "00470498",
    nombre: "Gaseosa Coca-Cola Sin Azúcar 220 Ml",
    imagen: "https://static.cotodigital3.com.ar/sitios/fotos/medium/00470400/00470498.jpg",
    pesable: false,
    categoriaId: "catv00001256",
    categoria: "Bebidas",
    subcategoria: "Gaseosas",
    precio: 825,
    precioNormal: 1100,
    etiqueta: "8X6",
    condicion: "c/u llevando 8",
    cantidadSugerida: 8,
    enProductos: false,
    vecesComprado: 0,
    enLista: false,
  });
  assert.deepEqual((await principal.servidor.pedir("GET", "/api/ofertas")).datos, datos);
  const guardado = JSON.parse(await readFile(path.join(principal.carpetaDatos, "ofertas.json"), "utf8"));
  assert.deepEqual(Object.keys(guardado), ["fecha", "sucursal", "historialDisponible", "ofertas"]);
  assert.equal(guardado.ofertas.length, 13);
});

test("pagina de a 200 hasta completar el total y no repite PLU", async (t) => {
  const { coto, llamadas } = crearCotoFalso({
    grupos: { catv00001254: sinteticas(250), catv00001255: sinteticas(1) },
  });
  const { servidor: propio } = await levantarParaTest(t, coto);
  const { status, datos } = await propio.pedir("POST", "/api/ofertas/revisar");
  assert.equal(status, 200);
  assert.equal(datos.ofertas.length, 250);
  assert.equal(new Set(datos.ofertas.map(({ plu }) => plu)).size, 250);
  assert.deepEqual(paginasDe(llamadas, "catv00001254"), [1, 2]);
  assert.deepEqual(paginasDe(llamadas, "catv00001255"), [1]);
});

test("sin total corta en la página incompleta y con el total justo no pide de más", async (t) => {
  const { coto, llamadas } = crearCotoFalso({
    grupos: { catv00001254: sinteticas(205), catv00001256: sinteticas(200, 500) },
    totalDe: (grupo, delGrupo) => (grupo === "catv00001254" ? undefined : delGrupo.length),
  });
  const { servidor: propio } = await levantarParaTest(t, coto);
  const { status, datos } = await propio.pedir("POST", "/api/ofertas/revisar");
  assert.equal(status, 200);
  assert.equal(datos.ofertas.length, 405);
  assert.deepEqual(paginasDe(llamadas, "catv00001254"), [1, 2]);
  assert.deepEqual(paginasDe(llamadas, "catv00001256"), [1]);
});

test("sin sesión fuerte usa el historial guardado y lo avisa", async (t) => {
  const { coto, llamadas } = crearCotoFalso({ pedidos: "coto-pedidos-sin-sesion.json" });
  const { servidor: propio, carpetaDatos } = await levantarParaTest(t, coto);
  const archivoHistorial = path.join(carpetaDatos, "historial-coto.json");
  const historial = {
    actualizado: "2026-09-02T00:00:00.000Z",
    pedidos: {
      "1000000099": {
        fecha: "2026-09-01T00:00:00.000Z",
        estado: "Entregado",
        productos: [{ plu: "00000446", nombre: "Banana", cantidad: 1 }],
      },
    },
  };
  await mkdir(carpetaDatos, { recursive: true });
  await writeFile(archivoHistorial, JSON.stringify(historial));
  const { status, datos } = await propio.pedir("POST", "/api/ofertas/revisar");
  assert.equal(status, 200);
  assert.deepEqual(datos.historial, { disponible: false, pedidos: 1, actualizado: "2026-09-02T00:00:00.000Z" });
  assert.equal(datos.ofertas.find(({ plu }) => plu === "00000446").vecesComprado, 1);
  assert.deepEqual(llamadas.detalles, []);
  assert.equal(await readFile(archivoHistorial, "utf8"), JSON.stringify(historial));
});

test("si Coto falla responde 502, no pisa lo guardado y libera la revisión", async (t) => {
  const { coto, llamadas } = crearCotoFalso();
  const { servidor: propio, carpetaDatos } = await levantarParaTest(t, coto);
  const archivoOfertas = path.join(carpetaDatos, "ofertas.json");
  const guardado = { fecha: "2026-10-21T12:00:00.000Z", sucursal: "090", historialDisponible: true, ofertas: [] };
  const anterior = `${JSON.stringify(guardado, null, 2)}\n`;
  await mkdir(carpetaDatos, { recursive: true });
  await writeFile(archivoOfertas, anterior);
  llamadas.fallarOfertas = true;
  const fallida = await propio.pedir("POST", "/api/ofertas/revisar");
  assert.equal(fallida.status, 502);
  assert.equal(fallida.datos.error, "No pude hablar con Coto: x");
  assert.equal(await readFile(archivoOfertas, "utf8"), anterior);
  llamadas.fallarOfertas = false;
  const { status, datos } = await propio.pedir("POST", "/api/ofertas/revisar");
  assert.equal(status, 200);
  assert.equal(datos.ofertas.length, 13);
});

test("si falla el detalle de un pedido, guarda las ofertas igual", async (t) => {
  const { coto } = crearCotoFalso({ detalleQueFalla: "1000000003" });
  const { servidor: propio, carpetaDatos } = await levantarParaTest(t, coto);
  const { status, datos } = await propio.pedir("POST", "/api/ofertas/revisar");
  assert.equal(status, 200);
  assert.equal(datos.ofertas.length, 13);
  assert.deepEqual(datos.historial, { disponible: false, pedidos: 4, actualizado: null });
  const guardado = JSON.parse(await readFile(path.join(carpetaDatos, "historial-coto.json"), "utf8"));
  assert.equal(Object.keys(guardado.pedidos).length, 4);
});

test("si falla el detalle de un pedido, lo anota en una línea", async (t) => {
  const { coto } = crearCotoFalso({ detalleQueFalla: "1000000003" });
  const { servidor: propio, errores } = await levantarParaTest(t, coto);
  await propio.pedir("POST", "/api/ofertas/revisar");
  assert.deepEqual(errores, ["No pude actualizar el historial de Coto: No pude hablar con Coto: detalle"]);
});

test("un pedido cuyo detalle falló se vuelve a bajar en la próxima revisión", async (t) => {
  const { coto, llamadas } = crearCotoFalso({ detalleQueFalla: "1000000003" });
  const { servidor: propio, carpetaDatos } = await levantarParaTest(t, coto);
  await propio.pedir("POST", "/api/ofertas/revisar");
  const archivoHistorial = path.join(carpetaDatos, "historial-coto.json");
  assert.equal("1000000003" in JSON.parse(await readFile(archivoHistorial, "utf8")).pedidos, false);
  llamadas.detalleQueFalla = null;
  llamadas.detalles = [];
  const { datos } = await propio.pedir("POST", "/api/ofertas/revisar");
  assert.equal(llamadas.detalles.includes("1000000003"), true);
  assert.deepEqual(datos.historial, { disponible: true, pedidos: 5, actualizado: "2026-10-22T12:00:00.000Z" });
});

test("corta una categoría a las 20 páginas aunque Coto siga mandando páginas llenas", async (t) => {
  const { coto, llamadas } = crearCotoFalso();
  const siempreLlena = {
    ...coto,
    ofertas: async ({ grupo, pagina }) => {
      llamadas.paginas = [...llamadas.paginas, { grupo, pagina }];
      const llena = grupo === "catv00001254" && pagina <= 30;
      return { total: 99999, resultados: llena ? sinteticas(200) : [] };
    },
  };
  const { servidor: propio } = await levantarParaTest(t, siempreLlena);
  const { status, datos } = await propio.pedir("POST", "/api/ofertas/revisar");
  assert.equal(status, 200);
  assert.deepEqual(paginasDe(llamadas, "catv00001254"), Array.from({ length: 20 }, (_, posicion) => posicion + 1));
  assert.equal(datos.ofertas.length, 200);
});

test("usa como raíz la categoría que se le pidió a Coto", async (t) => {
  const { coto } = crearCotoFalso({ grupos: { catv00001254: sinteticas(1) } });
  const { servidor: propio } = await levantarParaTest(t, coto);
  const { datos } = await propio.pedir("POST", "/api/ofertas/revisar");
  assert.deepEqual(datos.categorias, [{ id: "catv00001254", nombre: "Almacén", cantidad: 1, subcategorias: [] }]);
  assert.equal(datos.ofertas[0].categoria, "Almacén");
});

test("reemplaza ofertas.json con un archivo nuevo en vez de escribir encima", async (t) => {
  const { coto } = crearCotoFalso();
  const { servidor: propio, carpetaDatos } = await levantarParaTest(t, coto);
  const archivoOfertas = path.join(carpetaDatos, "ofertas.json");
  await mkdir(carpetaDatos, { recursive: true });
  await writeFile(archivoOfertas, "{}");
  const { ino } = await stat(archivoOfertas);
  assert.equal((await propio.pedir("POST", "/api/ofertas/revisar")).status, 200);
  assert.notEqual((await stat(archivoOfertas)).ino, ino);
  assert.deepEqual((await readdir(carpetaDatos)).sort(), ["historial-coto.json", "ofertas.json"]);
});

test("409 si hay una corrida o ya hay una revisión en curso", async () => {
  corridas.ocupada = true;
  assert.equal((await principal.servidor.pedir("POST", "/api/ofertas/revisar")).status, 409);
  corridas.ocupada = false;
  const liberar = principal.ocupado.ocupar("Hay una revisión de ofertas en curso");
  try {
    const { status, datos } = await principal.servidor.pedir("POST", "/api/ofertas/revisar");
    assert.equal(status, 409);
    assert.equal(datos.error, "Hay una revisión de ofertas en curso");
  } finally {
    liberar();
  }
  assert.equal((await principal.servidor.pedir("POST", "/api/ofertas/revisar")).status, 200);
});

test("si Recordatorios falla, el GET responde igual con enLista en false", async () => {
  await principal.servidor.pedir("POST", "/api/ofertas/revisar");
  const antes = (await principal.servidor.pedir("GET", "/api/ofertas")).datos;
  assert.equal(antes.ofertas.find(({ plu }) => plu === "00228676").enLista, true);
  registro.fallarAlLeer = true;
  const { status, datos } = await principal.servidor.pedir("GET", "/api/ofertas");
  assert.equal(status, 200);
  assert.equal(datos.ofertas.length, 13);
  assert.equal(datos.ofertas.every(({ enLista }) => enLista === false), true);
});

test("marca vencido lo de otro día o de otra sucursal", () => {
  const vista = ({ fecha, sucursalDeAjustes = "090" }) =>
    armarVista({
      guardado: { fecha, sucursal: "090", historialDisponible: true, ofertas: [] },
      productos: {},
      historial: HISTORIAL_VACIO,
      pendientes: [],
      ajustes: { ...AJUSTES, sucursal: sucursalDeAjustes },
      ahora: ahora(),
    });
  assert.equal(vista({ fecha: "2026-10-21T12:00:00.000Z" }).vencido, true);
  assert.equal(vista({ fecha: ahora().toISOString(), sucursalDeAjustes: "091" }).vencido, true);
  assert.equal(vista({ fecha: ahora().toISOString() }).vencido, false);
});

describe("agregar a la lista", () => {
  before(async () => {
    await principal.servidor.pedir("POST", "/api/ofertas/revisar");
  });

  test("agrega un producto nuevo con la cantidad de la promo y su mapeo exacto", async () => {
    const { status, datos } = await principal.servidor.pedir("POST", "/api/ofertas/lista", { plu: "00470498" });
    assert.equal(status, 200);
    assert.deepEqual(datos, {
      clave: "gaseosa coca-cola sin azucar 220 ml",
      texto: "Gaseosa Coca-Cola Sin Azúcar 220 Ml x8",
      cantidad: 8,
    });
    assert.deepEqual(registro.agregados, [{ lista: "Compras", texto: "Gaseosa Coca-Cola Sin Azúcar 220 Ml x8" }]);
    const productos = JSON.parse(await readFile(principal.archivoProductos, "utf8"));
    assert.deepEqual(productos["gaseosa coca-cola sin azucar 220 ml"], {
      plu: "00470498",
      nombre: "Gaseosa Coca-Cola Sin Azúcar 220 Ml",
      pesable: false,
    });
  });

  test("con una clave existente no toca productos.json", async () => {
    registro.pendientes = [];
    const antes = await readFile(principal.archivoProductos, "utf8");
    const { datos } = await principal.servidor.pedir("POST", "/api/ofertas/lista", { plu: "00228676" });
    assert.deepEqual(datos, { clave: "manteca", texto: "Manteca", cantidad: 1 });
    assert.equal(await readFile(principal.archivoProductos, "utf8"), antes);
  });

  test("no agrega dos veces lo que ya está pendiente", async () => {
    registro.pendientes = [{ id: "1", nombre: "manteca" }];
    const { status, datos } = await principal.servidor.pedir("POST", "/api/ofertas/lista", { plu: "00228676" });
    assert.equal(status, 409);
    assert.equal(datos.error, "Ya está en la lista");
    assert.deepEqual(registro.agregados, []);
  });

  test("un doble click simultáneo crea un solo recordatorio", async () => {
    registro.demoraAlAgregar = 50;
    const pedido = () => principal.servidor.pedir("POST", "/api/ofertas/lista", { plu: "00470498" });
    const respuestas = await Promise.all([pedido(), pedido()]);
    assert.deepEqual(respuestas.map(({ status }) => status).sort(), [200, 409]);
    assert.equal(registro.agregados.length, 1);
  });

  test("dos + Lista simultáneos de productos nuevos guardan los dos mapeos", async () => {
    registro.pendientes = [];
    registro.alLeer = () => esperar(50);
    const pedido = (plu) => principal.servidor.pedir("POST", "/api/ofertas/lista", { plu });
    const respuestas = await Promise.all([pedido("00470498"), pedido("00224956")]);
    assert.deepEqual(respuestas.map(({ status }) => status), [200, 200]);
    const productos = JSON.parse(await readFile(principal.archivoProductos, "utf8"));
    assert.deepEqual(respuestas.map(({ datos }) => productos[datos.clave]?.plu), ["00470498", "00224956"]);
    assert.equal(productos.manteca.plu, "00228676");
    assert.equal(registro.agregados.length, 2);
  });

  test("si arranca una corrida mientras lee Recordatorios, no toca productos.json ni el recordatorio", async () => {
    registro.alLeer = async () => {
      corridas.ocupada = true;
    };
    const antes = await readFile(principal.archivoProductos, "utf8");
    const { status } = await principal.servidor.pedir("POST", "/api/ofertas/lista", { plu: "00470498" });
    assert.equal(status, 409);
    assert.equal(await readFile(principal.archivoProductos, "utf8"), antes);
    assert.deepEqual(registro.agregados, []);
  });

  test("si mientras lee Recordatorios se edita productos.json, guarda los dos cambios", async () => {
    registro.pendientes = [];
    const yerba = { plu: "00012345", nombre: "Yerba", pesable: false };
    registro.alLeer = () => writeFile(principal.archivoProductos, JSON.stringify({ ...PRODUCTOS, yerba }));
    const { status, datos } = await principal.servidor.pedir("POST", "/api/ofertas/lista", { plu: "00470498" });
    assert.equal(status, 200);
    const productos = JSON.parse(await readFile(principal.archivoProductos, "utf8"));
    assert.deepEqual(productos.yerba, yerba);
    assert.equal(productos[datos.clave].plu, "00470498");
    assert.equal(productos.manteca.plu, "00228676");
  });

  test("si no puede leer Recordatorios, responde un mensaje corto y no guarda nada", async () => {
    registro.fallarAlLeer = true;
    const antes = await readFile(principal.archivoProductos, "utf8");
    const { status, datos } = await principal.servidor.pedir("POST", "/api/ofertas/lista", { plu: "00470498" });
    assert.equal(status, 500);
    assert.equal(datos.error, "No pude leer la lista en Recordatorios");
    assert.equal(principal.errores.at(-1), "No pude leer la lista: Recordatorios no respondió");
    assert.equal(await readFile(principal.archivoProductos, "utf8"), antes);
    assert.deepEqual(registro.agregados, []);
  });

  test("valida el PLU y que la oferta exista", async () => {
    assert.equal((await principal.servidor.pedir("POST", "/api/ofertas/lista", {})).status, 400);
    const { status, datos } = await principal.servidor.pedir("POST", "/api/ofertas/lista", { plu: "00012345" });
    assert.equal(status, 404);
    assert.equal(datos.error, "Esa oferta ya no está: revisá las ofertas de nuevo");
  });

  test("no agrega mientras corre sugerir o start", async () => {
    corridas.ocupada = true;
    assert.equal((await principal.servidor.pedir("POST", "/api/ofertas/lista", { plu: "00470498" })).status, 409);
  });

  test("si Recordatorios falla, el mapeo queda guardado y responde el error", async () => {
    registro.fallarAlAgregar = true;
    const { status, datos } = await principal.servidor.pedir("POST", "/api/ofertas/lista", { plu: "00470498" });
    assert.equal(status, 500);
    assert.match(datos.error, /Recordatorios/);
    const productos = JSON.parse(await readFile(principal.archivoProductos, "utf8"));
    assert.ok(productos["gaseosa coca-cola sin azucar 220 ml"]);
  });

  test("si Recordatorios falla, responde un mensaje corto en vez del script", async () => {
    registro.fallarAlAgregar = true;
    const { status, datos } = await principal.servidor.pedir("POST", "/api/ofertas/lista", { plu: "00470498" });
    assert.equal(status, 500);
    assert.equal(datos.error, "No pude crear el recordatorio en Recordatorios");
  });
});

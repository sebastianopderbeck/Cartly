import path from "node:path";
import { armarAgregado, cantidadParaLista, clavePorPlu, pendientesPorPlu } from "../../src/agregarOferta.js";
import { leerAjustes } from "../../src/ajustes.js";
import {
  aListaDePedidos,
  aProductosDePedido,
  actualizarHistorial,
  contarCompras,
  guardarHistorial,
  leerHistorial,
} from "../../src/historial.js";
import {
  CATEGORIAS_SUPER,
  aOferta,
  condicionDeOferta,
  etiquetaDeOferta,
  resumirCategorias,
} from "../../src/ofertas.js";
import { cargarProductos, modificarProductos } from "../../src/productos.js";
import { agregarRecordatorio, leerPendientes } from "../../src/recordatorios.js";
import { guardarJson, leerJson } from "../../src/util.js";
import { ErrorApi } from "./http.js";

export const TAMANO_PAGINA = 200;

const MAXIMO_PAGINAS = 20;

const YA_EN_LISTA = "Ya está en la lista";

const MOTIVO_REVISION = "Hay una revisión de ofertas en curso";

const aOfertaVista = (oferta, { productos, compras, enLista }) => {
  const { plu, nombre, imagen, pesable, categoriaId, categoria, subcategoria, precio, precioNormal } = oferta;
  return {
    plu,
    nombre,
    imagen,
    pesable,
    categoriaId,
    categoria,
    subcategoria,
    precio,
    precioNormal,
    etiqueta: etiquetaDeOferta(oferta),
    condicion: condicionDeOferta(oferta),
    cantidadSugerida: cantidadParaLista(oferta, productos),
    enProductos: clavePorPlu(productos, plu) !== null,
    vecesComprado: compras[plu] ?? 0,
    enLista: enLista.has(plu),
  };
};

const esOtroDia = (fecha, ahora) => new Date(fecha).toDateString() !== ahora.toDateString();

export const armarVista = ({ guardado, productos, historial, pendientes, ajustes, ahora }) => {
  const { fecha, sucursal, historialDisponible, ofertas } = guardado;
  const calculos = { productos, compras: contarCompras(historial), enLista: pendientesPorPlu(pendientes, productos) };
  return {
    fecha,
    sucursal,
    vencido: esOtroDia(fecha, ahora) || sucursal !== ajustes.sucursal,
    historial: {
      disponible: historialDisponible,
      pedidos: Object.keys(historial.pedidos).length,
      actualizado: historial.actualizado,
    },
    categorias: resumirCategorias(ofertas),
    ofertas: ofertas.map((oferta) => aOfertaVista(oferta, calculos)),
  };
};

const sinPluRepetido = (ofertas) => [
  ...ofertas
    .reduce((porPlu, oferta) => (porPlu.has(oferta.plu) ? porPlu : porPlu.set(oferta.plu, oferta)), new Map())
    .values(),
];

export const crearOfertas = ({
  archivoAjustes,
  archivoProductos,
  carpetaDatos,
  coto,
  corridas,
  ocupado,
  recordatorios = { leerPendientes, agregarRecordatorio },
  ahora = () => new Date(),
  anotarError = console.error,
}) => {
  const archivoOfertas = path.join(carpetaDatos, "ofertas.json");
  const archivoHistorial = path.join(carpetaDatos, "historial-coto.json");

  const bajarCategoria = async (grupo, pagina = 1, juntadas = []) => {
    const { total, resultados } = await coto.ofertas({ grupo, pagina });
    const acumuladas = [...juntadas, ...resultados];
    const completa = resultados.length < TAMANO_PAGINA || acumuladas.length >= (total ?? Infinity);
    if (completa || pagina >= MAXIMO_PAGINAS) return acumuladas;
    return bajarCategoria(grupo, pagina + 1, acumuladas);
  };

  const bajarOfertasDe = async (categoria, sucursal) =>
    (await bajarCategoria(categoria.id)).map((data) => aOferta(data, sucursal, categoria));

  const bajarOfertas = async (sucursal) => {
    const pedidas = CATEGORIAS_SUPER.map((categoria) => bajarOfertasDe(categoria, sucursal));
    const categorias = await Promise.allSettled(pedidas);
    const fallo = categorias.find(({ status }) => status === "rejected");
    if (fallo) throw fallo.reason;
    return sinPluRepetido(categorias.flatMap(({ value }) => value));
  };

  const actualizarHistorialDeCoto = async () => {
    try {
      const { disponible, pedidos } = aListaDePedidos(await coto.pedidos());
      if (!disponible) return false;
      await actualizarHistorial({
        historial: await leerHistorial(archivoHistorial),
        lista: pedidos,
        bajarDetalle: async (id) => aProductosDePedido(await coto.detallePedido(id)),
        guardar: (historial) => guardarHistorial(archivoHistorial, historial),
        ahora: ahora(),
      });
      return true;
    } catch (error) {
      anotarError(`No pude actualizar el historial de Coto: ${error.message}`);
      return false;
    }
  };

  const pendientesSinFallar = async (lista) => {
    try {
      return await recordatorios.leerPendientes(lista);
    } catch {
      return [];
    }
  };

  const leer = async () => {
    const guardado = await leerJson(archivoOfertas, null);
    if (!guardado) return null;
    const [ajustes, productos, historial] = await Promise.all([
      leerAjustes(archivoAjustes),
      cargarProductos(archivoProductos),
      leerHistorial(archivoHistorial),
    ]);
    const pendientes = await pendientesSinFallar(ajustes.listaRecordatorios);
    return armarVista({ guardado, productos, historial, pendientes, ajustes, ahora: ahora() });
  };

  const revisar = async () => {
    corridas.asegurarLibre();
    const liberar = ocupado.ocupar(MOTIVO_REVISION);
    try {
      const { sucursal } = await leerAjustes(archivoAjustes);
      const ofertas = await bajarOfertas(sucursal);
      const historialDisponible = await actualizarHistorialDeCoto();
      await guardarJson(archivoOfertas, { fecha: ahora().toISOString(), sucursal, historialDisponible, ofertas });
      return await leer();
    } finally {
      liberar();
    }
  };

  const armarAgregadoDe = (oferta, productos) => {
    try {
      return armarAgregado(oferta, productos);
    } catch ({ message }) {
      throw new ErrorApi(500, message);
    }
  };

  const enRecordatorios = async (que, accion) => {
    try {
      return await accion();
    } catch (error) {
      anotarError(`${que}: ${error.stderr?.trim() || error.message}`);
      throw new ErrorApi(500, `${que} en Recordatorios`);
    }
  };

  const enCurso = new Set();

  const agregarLibre = async (plu) => {
    const guardado = await leerJson(archivoOfertas, null);
    const oferta = guardado?.ofertas.find((candidata) => candidata.plu === plu);
    if (!oferta) throw new ErrorApi(404, "Esa oferta ya no está: revisá las ofertas de nuevo");
    const [ajustes, productos] = await Promise.all([leerAjustes(archivoAjustes), cargarProductos(archivoProductos)]);
    const lista = ajustes.listaRecordatorios;
    const pendientes = await enRecordatorios("No pude leer la lista", () => recordatorios.leerPendientes(lista));
    if (pendientesPorPlu(pendientes, productos).has(plu)) throw new ErrorApi(409, YA_EN_LISTA);
    const { clave, texto, cantidad, mapeo } = armarAgregadoDe(oferta, productos);
    corridas.asegurarLibre();
    if (mapeo) await modificarProductos(archivoProductos, (actuales) => ({ ...actuales, [clave]: mapeo }));
    await enRecordatorios("No pude crear el recordatorio", () => recordatorios.agregarRecordatorio(lista, texto));
    return { clave, texto, cantidad };
  };

  const agregar = async (plu) => {
    corridas.asegurarLibre();
    if (enCurso.has(plu)) throw new ErrorApi(409, YA_EN_LISTA);
    enCurso.add(plu);
    try {
      return await agregarLibre(plu);
    } finally {
      enCurso.delete(plu);
    }
  };

  return { leer, revisar, agregar };
};

export const rutasDeOfertas = ({ ofertas }) => [
  { metodo: "GET", patron: "/api/ofertas", manejar: () => ofertas.leer() },
  { metodo: "POST", patron: "/api/ofertas/revisar", manejar: () => ofertas.revisar() },
  {
    metodo: "POST",
    patron: "/api/ofertas/lista",
    manejar: ({ cuerpo: { plu } }) => {
      if (typeof plu !== "string" || plu.trim() === "") throw new ErrorApi(400, "Falta el PLU");
      return ofertas.agregar(plu);
    },
  },
];

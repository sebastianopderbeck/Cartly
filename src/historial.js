import { guardarJson, leerJson } from "./util.js";

export const HISTORIAL_VACIO = { actualizado: null, pedidos: {} };

const DIAS_A_REVISAR = 14;
const MS_POR_DIA = 24 * 60 * 60 * 1000;
const PEDIDO_DESCARTADO = /cancel|anul|rechaz/i;

export const aListaDePedidos = (respuesta) => ({
  disponible: respuesta.codigoError === "0",
  pedidos: (respuesta.datosPedidosOut ?? []).map(({ orderID, fechaCompra, estado }) => ({
    id: String(orderID),
    fecha: new Date(fechaCompra.time).toISOString(),
    estado: estado.descripcion,
  })),
});

export const aProductosDePedido = (productos) =>
  Object.values(productos ?? {})
    .flatMap((categorias) => Object.values(categorias).flat())
    .map(({ cantidad, commerceItem }) => ({
      plu: commerceItem.catalogRefId.replace(/^sku/, ""),
      nombre: commerceItem.productDisplayName,
      cantidad: cantidad ?? commerceItem.quantity / 1000,
    }));

export const pedidosParaBajar = (pedidos, historial, ahora) => {
  const desde = ahora.getTime() - DIAS_A_REVISAR * MS_POR_DIA;
  return pedidos
    .filter(({ id, fecha }) => !(id in historial.pedidos) || Date.parse(fecha) >= desde)
    .map(({ id }) => id);
};

export const contarCompras = ({ pedidos }) =>
  Object.values(pedidos)
    .filter(({ estado }) => !PEDIDO_DESCARTADO.test(estado))
    .flatMap(({ productos }) => [...new Set(productos.map(({ plu }) => plu))])
    .reduce((cuentas, plu) => ({ ...cuentas, [plu]: (cuentas[plu] ?? 0) + 1 }), {});

export const leerHistorial = (archivo) => leerJson(archivo, HISTORIAL_VACIO);

export const guardarHistorial = (archivo, historial) => guardarJson(archivo, historial);

const conDatosDeLista = (historial, lista) => ({
  ...historial,
  pedidos: Object.fromEntries(
    Object.entries(historial.pedidos).map(([id, pedido]) => {
      const enLista = lista.find((candidato) => candidato.id === id);
      return [id, enLista ? { ...pedido, fecha: enLista.fecha, estado: enLista.estado } : pedido];
    }),
  ),
});

const bajarTanda = async (ids, lista, bajarDetalle) => {
  const resultados = await Promise.allSettled(ids.map((id) => bajarDetalle(id)));
  const bajados = ids.flatMap((id, posicion) => {
    if (resultados[posicion].status !== "fulfilled") return [];
    const { fecha, estado } = lista.find((pedido) => pedido.id === id);
    return [[id, { fecha, estado, productos: resultados[posicion].value }]];
  });
  const fallo = resultados.find(({ status }) => status === "rejected");
  return { bajados, fallo };
};

const enTandas = (ids, tamano) =>
  Array.from({ length: Math.ceil(ids.length / tamano) }, (_, tanda) => ids.slice(tanda * tamano, (tanda + 1) * tamano));

export const actualizarHistorial = async ({ historial, lista, bajarDetalle, guardar, ahora, paralelo = 5 }) => {
  const inicial = conDatosDeLista(historial, lista);
  const pendientes = enTandas(pedidosParaBajar(lista, inicial, ahora), paralelo);
  const acumulado = await pendientes.reduce(async (anterior, ids) => {
    const actual = await anterior;
    const { bajados, fallo } = await bajarTanda(ids, lista, bajarDetalle);
    const siguiente = { ...actual, pedidos: { ...actual.pedidos, ...Object.fromEntries(bajados) } };
    await guardar(siguiente);
    if (fallo) throw fallo.reason;
    return siguiente;
  }, Promise.resolve(inicial));
  const final = { ...acumulado, actualizado: ahora.toISOString() };
  await guardar(final);
  return final;
};

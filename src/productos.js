// Mapeo entre lo que escribís en la lista y el producto de Coto (productos.json).
import { normalizar } from "./lista.js";
import { guardarJson, leerJson } from "./util.js";

// Coto vende los pesables de a 250 g
const SALTO_PESABLE = 0.25;

export const ajustarCantidad = (cantidad, pesable = false) =>
  pesable
    ? Math.max(SALTO_PESABLE, Math.round(cantidad / SALTO_PESABLE) * SALTO_PESABLE)
    : Math.max(1, Math.round(cantidad));

export const resolverItem = (productos) => (item) => {
  const mapeo = productos[item.clave];
  if (mapeo?.ignorar) return { ...item, estado: "ignorado" };
  if (!mapeo?.plu) return { ...item, estado: "sinMapeo" };
  return {
    ...item,
    estado: "mapeado",
    producto: mapeo,
    cantidad: ajustarCantidad(item.cantidad ?? mapeo.cantidad ?? 1, mapeo.pesable),
  };
};

const palabras = (texto) =>
  normalizar(texto)
    .split(/[^a-z0-9]+/)
    .filter((palabra) => palabra.length > 1);

const coinciden = (a, b) => a.startsWith(b) || b.startsWith(a);

export const puntaje = (consulta, nombre) => {
  const delNombre = palabras(nombre);
  return palabras(consulta).filter((palabra) => delNombre.some((otra) => coinciden(otra, palabra))).length;
};

// Entre los resultados de la búsqueda, el que comparte más palabras con lo escrito (en empate, el primero)
export const elegirResultado = (consulta, resultados) =>
  resultados.reduce(
    (mejor, actual) => (mejor && puntaje(consulta, mejor.nombre) >= puntaje(consulta, actual.nombre) ? mejor : actual),
    null,
  );

export const conProductoNuevo = (item, resultado) =>
  resultado
    ? {
        ...item,
        estado: "nuevo",
        producto: { plu: resultado.plu, nombre: resultado.nombre, pesable: resultado.pesable, revisar: true },
        cantidad: ajustarCantidad(item.cantidad ?? 1, resultado.pesable),
      }
    : { ...item, estado: "noEncontrado" };

// Si dos ítems de la lista apuntan al mismo producto, suma las cantidades
export const agruparPorPlu = (items) =>
  Object.values(
    items
      .filter((item) => item.producto)
      .reduce(
        (acumulado, { producto, cantidad }) => ({
          ...acumulado,
          [producto.plu]: { plu: producto.plu, cantidad: (acumulado[producto.plu]?.cantidad ?? 0) + cantidad },
        }),
        {},
      ),
  );

export const agregarNuevos = (productos, items) =>
  items
    .filter((item) => item.estado === "nuevo" && !productos[item.clave])
    .reduce((acumulado, { clave, producto }) => ({ ...acumulado, [clave]: producto }), productos);

const ordenarPorClave = (objeto) => Object.fromEntries(Object.entries(objeto).sort(([a], [b]) => a.localeCompare(b)));

export const cargarProductos = (archivo) => leerJson(archivo, {});

export const guardarProductos = (archivo, productos) => guardarJson(archivo, ordenarPorClave(productos));

const cambiosEnCurso = new Map();

export const modificarProductos = (archivo, cambiar) => {
  const anterior = cambiosEnCurso.get(archivo) ?? Promise.resolve();
  const resultado = anterior.then(async () => {
    const productos = cambiar(await cargarProductos(archivo));
    await guardarProductos(archivo, productos);
    return productos;
  });
  cambiosEnCurso.set(archivo, resultado.catch(() => undefined));
  return resultado;
};

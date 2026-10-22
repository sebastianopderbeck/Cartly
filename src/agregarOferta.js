import { parsearLinea, normalizar } from "./lista.js";
import { ajustarCantidad } from "./productos.js";
import { cantidadDePromo } from "./ofertas.js";

export const limpiarNombre = (nombre) => nombre.replace(/(^|\s)x\s?(?=\d)/gi, "$1× ");

export const clavePorPlu = (productos, plu) =>
  Object.keys(productos)
    .sort((a, b) => a.localeCompare(b))
    .find((clave) => productos[clave].plu === plu && !productos[clave].ignorar) ?? null;

export const cantidadParaLista = (oferta, productos) =>
  ajustarCantidad(
    cantidadDePromo(oferta) ?? productos[clavePorPlu(productos, oferta.plu)]?.cantidad ?? 1,
    oferta.pesable,
  );

const mayuscularInicial = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1);

export const armarAgregado = (oferta, productos) => {
  const { plu, nombre, pesable } = oferta;
  const cantidad = cantidadParaLista(oferta, productos);
  const claveExistente = clavePorPlu(productos, plu);
  const base = claveExistente ?? limpiarNombre(nombre);
  const clave = claveExistente ?? normalizar(base);
  const mapeo = claveExistente ? null : { plu, nombre, pesable };
  const cantidadPorDefecto = ajustarCantidad(productos[claveExistente]?.cantidad ?? 1, pesable);
  const texto =
    mayuscularInicial(base) + (cantidad === cantidadPorDefecto ? "" : ` x${cantidad.toLocaleString("es-AR")}`);
  const leida = parsearLinea(texto);
  if (leida.clave !== clave || ajustarCantidad(leida.cantidad ?? cantidadPorDefecto, pesable) !== cantidad) {
    throw new Error(`No puedo armar un recordatorio para "${nombre}"`);
  }
  return { clave, texto, cantidad, mapeo };
};

export const pendientesPorPlu = (pendientes, productos) =>
  new Set(
    pendientes
      .map(({ nombre }) => productos[parsearLinea(nombre).clave])
      .filter((producto) => producto && !producto.ignorar)
      .map(({ plu }) => plu),
  );

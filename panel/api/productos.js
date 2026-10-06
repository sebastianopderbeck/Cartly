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

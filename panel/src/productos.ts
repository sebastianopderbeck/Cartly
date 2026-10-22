import type { MapeoGuardable, Producto, ProductoIgnorado, ProductoMapeado } from "./tipos";

export type Filtro = "revisar" | "todos" | "ignorados";

export const esIgnorado = (producto: Producto): producto is ProductoIgnorado => producto.ignorar === true;

export const esParaRevisar = (producto: Producto) => !esIgnorado(producto) && producto.revisar === true;

const CUMPLE_FILTRO: Record<Filtro, (producto: Producto) => boolean> = {
  revisar: esParaRevisar,
  todos: () => true,
  ignorados: esIgnorado,
};

export const sinTildes = (texto: string) =>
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

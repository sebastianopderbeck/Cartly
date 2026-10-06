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

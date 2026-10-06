import { useCallback } from "react";
import { api, type ErrorApi } from "../api";
import { useCorridaActual } from "../contexto/CorridaContext";
import { reemplazarProducto } from "../productos";
import type { Producto, ProductoGuardable } from "../tipos";
import { useCarga } from "./useCarga";

export interface ValorProductos {
  productos: Producto[];
  cargando: boolean;
  error: ErrorApi | null;
  guardar: (clave: string, cuerpo: ProductoGuardable) => Promise<Producto>;
  borrar: (clave: string) => Promise<void>;
}

export const useProductos = (): ValorProductos => {
  const { terminadas } = useCorridaActual();
  const { datos, setDatos, cargando, error } = useCarga(api.productos, [terminadas]);

  const guardar = useCallback(
    async (clave: string, cuerpo: ProductoGuardable) => {
      const guardado = await api.guardarProducto(clave, cuerpo);
      setDatos((actuales) => reemplazarProducto(actuales ?? [], guardado));
      return guardado;
    },
    [setDatos],
  );

  const borrar = useCallback(
    async (clave: string) => {
      await api.borrarProducto(clave);
      setDatos((actuales) => (actuales ?? []).filter((producto) => producto.clave !== clave));
    },
    [setDatos],
  );

  return { productos: datos ?? [], cargando, error, guardar, borrar };
};

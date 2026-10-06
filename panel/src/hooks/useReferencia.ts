import { useCallback, useState } from "react";
import { aErrorApi, api } from "../api";
import type { DetalleProducto } from "../tipos";

export interface ValorReferencia {
  buscando: boolean;
  error: string | null;
  resolver: (referencia: string) => Promise<void>;
}

export const useReferencia = (onResolver: (detalle: DetalleProducto) => void): ValorReferencia => {
  const [buscando, setBuscando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resolver = useCallback(
    async (referencia: string) => {
      setBuscando(true);
      setError(null);
      try {
        onResolver(await api.producto(referencia));
      } catch (causa) {
        setError(aErrorApi(causa).message);
      } finally {
        setBuscando(false);
      }
    },
    [onResolver],
  );

  return { buscando, error, resolver };
};

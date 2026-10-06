import { useCallback, useRef, useState } from "react";
import { aErrorApi, api } from "../api";
import type { ResultadoBusqueda } from "../tipos";

export type EstadoBusqueda = "inicial" | "buscando" | "listo" | "error";

export interface ValorBusqueda {
  resultados: ResultadoBusqueda[];
  estado: EstadoBusqueda;
  error: string | null;
  buscar: (texto: string) => Promise<void>;
}

export const useBusqueda = (): ValorBusqueda => {
  const [resultados, setResultados] = useState<ResultadoBusqueda[]>([]);
  const [estado, setEstado] = useState<EstadoBusqueda>("inicial");
  const [error, setError] = useState<string | null>(null);
  const ultimoPedido = useRef(0);

  const buscar = useCallback(async (texto: string) => {
    ultimoPedido.current += 1;
    const pedido = ultimoPedido.current;
    setEstado("buscando");
    setError(null);
    try {
      const encontrados = await api.buscar(texto);
      if (pedido !== ultimoPedido.current) return;
      setResultados(encontrados);
      setEstado("listo");
    } catch (causa) {
      if (pedido !== ultimoPedido.current) return;
      setError(aErrorApi(causa).message);
      setEstado("error");
    }
  }, []);

  return { resultados, estado, error, buscar };
};

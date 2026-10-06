import { useState } from "react";
import { aErrorApi, api } from "../api";
import { useCorridaActual } from "../contexto/CorridaContext";
import { useProductosActuales } from "../contexto/ProductosContext";
import { useNavegacion } from "../navegacion";
import type { ResultadoReporte, TipoCorrida } from "../tipos";

export interface AccionesCorrida {
  error: string | null;
  correr: (tipo: TipoCorrida) => Promise<void>;
  cancelarCorrida: () => Promise<void>;
  revisar: (resultado: ResultadoReporte) => void;
}

export const useAccionesCorrida = (): AccionesCorrida => {
  const { iniciar, cancelar } = useCorridaActual();
  const { productos } = useProductosActuales();
  const { ir } = useNavegacion();
  const [error, setError] = useState<string | null>(null);

  const intentar = async (accion: () => Promise<void>) => {
    setError(null);
    try {
      await accion();
    } catch (causa) {
      setError(aErrorApi(causa).message);
    }
  };

  const correr = (tipo: TipoCorrida) =>
    intentar(async () => {
      if (tipo === "start") {
        const { listaRecordatorios } = await api.ajustes();
        const seguir = window.confirm(`Esto carga el carrito real de Coto con tu lista "${listaRecordatorios}". ¿Seguir?`);
        if (!seguir) return;
      }
      await iniciar(tipo);
    });

  const cancelarCorrida = () => intentar(cancelar);

  const revisar = ({ clave }: ResultadoReporte) => {
    const existe = productos.some((producto) => producto.clave === clave);
    ir("productos", existe ? { editar: clave } : { agregar: clave });
  };

  return { error, correr, cancelarCorrida, revisar };
};

import { useEffect, useState } from "react";
import { api } from "../api";
import { useCorridaActual } from "../contexto/CorridaContext";
import type { Reporte } from "../tipos";
import { type Carga, useCarga } from "./useCarga";

export const useReporte = (): Carga<Reporte | null> => {
  const { terminadas } = useCorridaActual();
  const [vueltas, setVueltas] = useState(0);

  useEffect(() => {
    const alVolver = () => {
      if (document.visibilityState === "visible") setVueltas((cantidad) => cantidad + 1);
    };
    document.addEventListener("visibilitychange", alVolver);
    window.addEventListener("focus", alVolver);
    return () => {
      document.removeEventListener("visibilitychange", alVolver);
      window.removeEventListener("focus", alVolver);
    };
  }, []);

  return useCarga(api.reporte, [terminadas, vueltas]);
};

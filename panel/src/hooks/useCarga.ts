import { type Dispatch, type DependencyList, type SetStateAction, useEffect, useState } from "react";
import { aErrorApi, type ErrorApi } from "../api";

export interface Carga<T> {
  datos: T | null;
  setDatos: Dispatch<SetStateAction<T | null>>;
  cargando: boolean;
  error: ErrorApi | null;
  setError: Dispatch<SetStateAction<ErrorApi | null>>;
}

export const useCarga = <T>(cargar: () => Promise<T>, dependencias: DependencyList): Carga<T> => {
  const [datos, setDatos] = useState<T | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<ErrorApi | null>(null);

  useEffect(() => {
    let vigente = true;
    cargar()
      .then((nuevos) => {
        if (!vigente) return;
        setDatos(nuevos);
        setError(null);
      })
      .catch((causa: unknown) => {
        if (vigente) setError(aErrorApi(causa));
      })
      .finally(() => {
        if (vigente) setCargando(false);
      });
    return () => {
      vigente = false;
    };
  }, dependencias);

  return { datos, setDatos, cargando, error, setError };
};

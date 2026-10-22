import { useCallback, useRef, useState } from "react";
import { aErrorApi, api, type ErrorApi } from "../api";
import { useCorridaActual } from "../contexto/CorridaContext";
import { marcarEnLista } from "../ofertas";
import type { ResultadoOfertas } from "../tipos";
import { useCarga } from "./useCarga";

export interface ValorOfertas {
  resultado: ResultadoOfertas | null;
  cargando: boolean;
  error: ErrorApi | null;
  revisando: boolean;
  errorRevision: ErrorApi | null;
  necesitaRevisar: boolean;
  revisar: () => Promise<void>;
  agregar: (plu: string) => Promise<void>;
}

export const useOfertas = (): ValorOfertas => {
  const { terminadas } = useCorridaActual();
  const { datos, setDatos, cargando, error, setError } = useCarga(api.ofertas, [terminadas]);
  const [revisando, setRevisando] = useState(false);
  const [errorRevision, setErrorRevision] = useState<ErrorApi | null>(null);
  const revisionEnVuelo = useRef(false);

  const revisar = useCallback(async () => {
    if (revisionEnVuelo.current) return;
    revisionEnVuelo.current = true;
    setRevisando(true);
    setErrorRevision(null);
    try {
      setDatos(await api.revisarOfertas());
      setError(null);
    } catch (causa) {
      setErrorRevision(aErrorApi(causa));
    } finally {
      revisionEnVuelo.current = false;
      setRevisando(false);
    }
  }, [setDatos, setError]);

  const agregar = useCallback(
    async (plu: string) => {
      await api.agregarALista(plu);
      setDatos((actual) => (actual ? marcarEnLista(actual, plu) : actual));
    },
    [setDatos],
  );

  const necesitaRevisar =
    !cargando && !error && !revisando && errorRevision === null && (datos === null || datos.vencido);

  return { resultado: datos, cargando, error, revisando, errorRevision, necesitaRevisar, revisar, agregar };
};

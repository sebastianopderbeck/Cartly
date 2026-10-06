import { useCallback, useEffect, useState } from "react";
import { api } from "../api";
import type { Corrida, FinCorrida, LineaLog, TipoCorrida } from "../tipos";

const MAXIMO_LINEAS = 2000;

export interface ValorCorrida {
  corrida: Corrida | null;
  conectado: boolean;
  terminadas: number;
  enCurso: boolean;
  bloqueaEdicion: boolean;
  iniciar: (tipo: TipoCorrida) => Promise<void>;
  cancelar: () => Promise<void>;
}

export const useCorrida = (): ValorCorrida => {
  const [corrida, setCorrida] = useState<Corrida | null>(null);
  const [conectado, setConectado] = useState(true);
  const [terminadas, setTerminadas] = useState(0);

  useEffect(() => {
    const fuente = new EventSource("/api/corridas/eventos");
    const alIniciar = (evento: MessageEvent<string>) => setCorrida(JSON.parse(evento.data) as Corrida | null);
    const alRecibirLinea = (evento: MessageEvent<string>) => {
      const linea = JSON.parse(evento.data) as LineaLog;
      setCorrida((actual) => actual && { ...actual, lineas: [...actual.lineas, linea].slice(-MAXIMO_LINEAS) });
    };
    const alTerminar = (evento: MessageEvent<string>) => {
      const final = JSON.parse(evento.data) as FinCorrida;
      setCorrida((actual) => actual && { ...actual, ...final });
      setTerminadas((cantidad) => cantidad + 1);
    };
    fuente.onopen = () => setConectado(true);
    fuente.onerror = () => setConectado(false);
    fuente.addEventListener("inicio", alIniciar);
    fuente.addEventListener("linea", alRecibirLinea);
    fuente.addEventListener("fin", alTerminar);
    return () => fuente.close();
  }, []);

  const iniciar = useCallback(async (tipo: TipoCorrida) => {
    await api.iniciarCorrida(tipo);
  }, []);

  const cancelar = useCallback(async () => {
    await api.cancelarCorrida();
  }, []);

  const enCurso = corrida?.estado === "corriendo";
  const bloqueaEdicion = corrida?.estado === "corriendo" && corrida.tipo !== "login";

  return { corrida, conectado, terminadas, enCurso, bloqueaEdicion, iniciar, cancelar };
};

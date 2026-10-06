import type { EstadoCorrida, EstadoResultado, TipoCorrida, Tono } from "./tipos";

interface Etiqueta {
  texto: string;
  tono: Tono;
}

export const NOMBRE_CORRIDA: Record<TipoCorrida, string> = {
  sugerir: "Sugerir",
  start: "Llenar carrito",
  login: "Iniciar sesión",
};

export const ESTADO_CORRIDA: Record<EstadoCorrida, Etiqueta> = {
  corriendo: { texto: "Corriendo", tono: "aviso" },
  ok: { texto: "Terminó bien", tono: "ok" },
  error: { texto: "Terminó con error", tono: "error" },
  cancelada: { texto: "Cancelada", tono: "neutro" },
};

export const ESTADO_RESULTADO: Record<EstadoResultado, Etiqueta> = {
  mapeado: { texto: "OK", tono: "ok" },
  nuevo: { texto: "NUEVO", tono: "aviso" },
  noEncontrado: { texto: "NO ENCONTRADO", tono: "error" },
  ignorado: { texto: "IGNORADO", tono: "neutro" },
  error: { texto: "ERROR", tono: "error" },
};

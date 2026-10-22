import { ErrorApi } from "./http.js";

export const crearOcupado = () => {
  let motivoActual = null;

  const ocupar = (motivo) => {
    if (motivoActual !== null) throw new ErrorApi(409, motivoActual);
    motivoActual = motivo;
    let liberada = false;
    return () => {
      if (liberada) return;
      liberada = true;
      motivoActual = null;
    };
  };

  return { ocupar, motivo: () => motivoActual };
};

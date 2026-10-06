export const formatearPesos = (valor: number) =>
  `$${valor.toLocaleString("es-AR", { maximumFractionDigits: 2 })}`;

export const textoCantidad = (cantidad: number | undefined, pesable: boolean) => {
  const valor = cantidad ?? 1;
  return pesable ? `${valor.toLocaleString("es-AR")} kg` : `x${valor}`;
};

export const formatearDuracion = (milisegundos: number) => {
  const segundos = Math.max(0, Math.floor(milisegundos / 1000));
  return `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, "0")}`;
};

export const formatearFecha = (iso: string) =>
  new Date(iso).toLocaleString("es-AR", {
    weekday: "short",
    day: "numeric",
    month: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

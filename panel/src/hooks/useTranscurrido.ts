import { useEffect, useState } from "react";
import { formatearDuracion } from "../formato";

export const useTranscurrido = (inicio: string, fin: string | null): string => {
  const [ahora, setAhora] = useState(() => Date.now());

  useEffect(() => {
    if (fin) return undefined;
    const intervalo = window.setInterval(() => setAhora(Date.now()), 1000);
    return () => window.clearInterval(intervalo);
  }, [fin]);

  return formatearDuracion((fin ? Date.parse(fin) : ahora) - Date.parse(inicio));
};

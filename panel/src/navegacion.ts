import { useCallback, useEffect, useState } from "react";

export type Pestana = "productos" | "ofertas" | "ajustes" | "corridas";

interface Ubicacion {
  pestana: Pestana;
  parametros: URLSearchParams;
}

const PESTANAS: Pestana[] = ["productos", "ofertas", "ajustes", "corridas"];

export const leerHash = (hash: string): Ubicacion => {
  const [ruta = "", consulta = ""] = hash.replace(/^#\/?/, "").split("?");
  const pestana = PESTANAS.find((candidata) => candidata === ruta) ?? "productos";
  return { pestana, parametros: new URLSearchParams(consulta) };
};

export const armarHash = (pestana: Pestana, parametros: Record<string, string> = {}) => {
  const consulta = new URLSearchParams(parametros).toString();
  return consulta ? `#/${pestana}?${consulta}` : `#/${pestana}`;
};

export interface ValorNavegacion extends Ubicacion {
  ir: (pestana: Pestana, parametros?: Record<string, string>) => void;
}

export const useNavegacion = (): ValorNavegacion => {
  const [ubicacion, setUbicacion] = useState(() => leerHash(window.location.hash));

  useEffect(() => {
    const alCambiar = () => setUbicacion(leerHash(window.location.hash));
    window.addEventListener("hashchange", alCambiar);
    return () => window.removeEventListener("hashchange", alCambiar);
  }, []);

  const ir = useCallback((pestana: Pestana, parametros?: Record<string, string>) => {
    window.location.hash = armarHash(pestana, parametros);
  }, []);

  return { ...ubicacion, ir };
};

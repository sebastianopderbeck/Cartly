import { createContext, useContext } from "react";

export const crearContexto = <T>(nombre: string) => {
  const Contexto = createContext<T | null>(null);
  const usarContexto = () => {
    const valor = useContext(Contexto);
    if (valor === null) throw new Error(`${nombre} se usó fuera de su proveedor`);
    return valor;
  };
  return [Contexto.Provider, usarContexto] as const;
};

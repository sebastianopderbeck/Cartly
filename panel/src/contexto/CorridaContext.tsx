import type { ReactNode } from "react";
import { useCorrida, type ValorCorrida } from "../hooks/useCorrida";
import { crearContexto } from "./crearContexto";

const [ProveedorValorCorrida, useCorridaActual] = crearContexto<ValorCorrida>("CorridaContext");

interface ProveedorCorridaProps {
  children: ReactNode;
}

const ProveedorCorrida = ({ children }: ProveedorCorridaProps) => {
  const valor = useCorrida();
  return <ProveedorValorCorrida value={valor}>{children}</ProveedorValorCorrida>;
};

export { ProveedorCorrida, ProveedorValorCorrida, useCorridaActual };

import type { ReactNode } from "react";
import { useOfertas, type ValorOfertas } from "../hooks/useOfertas";
import { crearContexto } from "./crearContexto";

const [ProveedorValorOfertas, useOfertasActuales] = crearContexto<ValorOfertas>("OfertasContext");

interface ProveedorOfertasProps {
  children: ReactNode;
}

const ProveedorOfertas = ({ children }: ProveedorOfertasProps) => {
  const valor = useOfertas();
  return <ProveedorValorOfertas value={valor}>{children}</ProveedorValorOfertas>;
};

export { ProveedorOfertas, ProveedorValorOfertas, useOfertasActuales };

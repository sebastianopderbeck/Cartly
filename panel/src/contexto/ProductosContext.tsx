import type { ReactNode } from "react";
import { useProductos, type ValorProductos } from "../hooks/useProductos";
import { crearContexto } from "./crearContexto";

const [ProveedorValorProductos, useProductosActuales] = crearContexto<ValorProductos>("ProductosContext");

interface ProveedorProductosProps {
  children: ReactNode;
}

const ProveedorProductos = ({ children }: ProveedorProductosProps) => {
  const valor = useProductos();
  return <ProveedorValorProductos value={valor}>{children}</ProveedorValorProductos>;
};

export { ProveedorProductos, ProveedorValorProductos, useProductosActuales };

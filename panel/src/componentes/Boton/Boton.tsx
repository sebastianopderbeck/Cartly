import clsx from "clsx";
import type { ButtonHTMLAttributes } from "react";
import styles from "./Boton.module.css";

export type VarianteBoton = "primario" | "secundario" | "peligro" | "texto";

interface BotonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: VarianteBoton;
}

const Boton = ({ variante = "secundario", type = "button", className, ...resto }: BotonProps) => (
  <button type={type} className={clsx(styles.boton, styles[variante], className)} {...resto} />
);

export default Boton;

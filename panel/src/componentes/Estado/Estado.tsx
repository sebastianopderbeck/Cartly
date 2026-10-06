import clsx from "clsx";
import type { ReactNode } from "react";
import type { Tono } from "../../tipos";
import styles from "./Estado.module.css";

interface EstadoProps {
  tono: Tono;
  children: ReactNode;
}

const Estado = ({ tono, children }: EstadoProps) => (
  <span className={clsx(styles.estado, styles[tono])}>{children}</span>
);

export default Estado;

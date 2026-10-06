import clsx from "clsx";
import type { ReactNode } from "react";
import type { Tono } from "../../tipos";
import styles from "./Aviso.module.css";

interface AvisoProps {
  tono: Tono;
  children: ReactNode;
}

const Aviso = ({ tono, children }: AvisoProps) => (
  <div role={tono === "error" ? "alert" : "status"} className={clsx(styles.contenedor, styles[tono])}>
    {children}
  </div>
);

export default Aviso;

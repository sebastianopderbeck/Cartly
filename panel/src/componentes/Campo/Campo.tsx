import type { ReactNode } from "react";
import styles from "./Campo.module.css";

interface CampoProps {
  id: string;
  etiqueta: string;
  ayuda?: string;
  error?: string;
  children: ReactNode;
}

const Campo = ({ id, etiqueta, ayuda, error, children }: CampoProps) => (
  <div className={styles.campo}>
    <label htmlFor={id} className={styles.etiqueta}>
      {etiqueta}
    </label>
    {children}
    {ayuda && <p className={styles.ayuda}>{ayuda}</p>}
    {error && (
      <p className={styles.error} role="alert">
        {error}
      </p>
    )}
  </div>
);

export default Campo;

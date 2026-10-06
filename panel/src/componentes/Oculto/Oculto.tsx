import type { ReactNode } from "react";
import styles from "./Oculto.module.css";

interface OcultoProps {
  children: ReactNode;
}

const Oculto = ({ children }: OcultoProps) => <span className={styles.oculto}>{children}</span>;

export default Oculto;

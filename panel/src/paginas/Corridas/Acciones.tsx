import Boton, { type VarianteBoton } from "../../componentes/Boton/Boton";
import { NOMBRE_CORRIDA } from "../../etiquetas";
import type { TipoCorrida } from "../../tipos";
import styles from "./Corridas.module.css";

const ACCIONES: { tipo: TipoCorrida; descripcion: string; variante: VarianteBoton }[] = [
  { tipo: "sugerir", descripcion: "Lee tu lista y completa productos. No toca el carrito.", variante: "secundario" },
  { tipo: "start", descripcion: "Carga el carrito real de Coto con tu lista.", variante: "primario" },
  { tipo: "login", descripcion: "Abre el Chrome de compras para iniciar sesión.", variante: "secundario" },
];

interface AccionesProps {
  deshabilitado: boolean;
  bloqueadas?: TipoCorrida[];
  onCorrer: (tipo: TipoCorrida) => void;
}

const Acciones = ({ deshabilitado, bloqueadas = [], onCorrer }: AccionesProps) => (
  <ul className={styles.acciones}>
    {ACCIONES.map(({ tipo, descripcion, variante }) => (
      <li key={tipo} className={styles.accion}>
        <Boton variante={variante} disabled={deshabilitado || bloqueadas.includes(tipo)} onClick={() => onCorrer(tipo)}>
          {NOMBRE_CORRIDA[tipo]}
        </Boton>
        <p className={styles.descripcion}>{descripcion}</p>
      </li>
    ))}
  </ul>
);

export default Acciones;

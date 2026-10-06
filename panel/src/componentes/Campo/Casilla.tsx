import styles from "./Campo.module.css";

interface CasillaProps {
  id: string;
  etiqueta: string;
  ayuda?: string;
  marcada: boolean;
  onCambiar: (marcada: boolean) => void;
}

const Casilla = ({ id, etiqueta, ayuda, marcada, onCambiar }: CasillaProps) => (
  <div className={styles.casilla}>
    <input id={id} type="checkbox" checked={marcada} onChange={(evento) => onCambiar(evento.target.checked)} />
    <label htmlFor={id} className={styles.etiqueta}>
      {etiqueta}
    </label>
    {ayuda && <p className={styles.ayuda}>{ayuda}</p>}
  </div>
);

export default Casilla;

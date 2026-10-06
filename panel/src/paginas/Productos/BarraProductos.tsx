import clsx from "clsx";
import Boton from "../../componentes/Boton/Boton";
import Oculto from "../../componentes/Oculto/Oculto";
import type { Filtro } from "../../productos";
import styles from "./Productos.module.css";

const FILTROS: { id: Filtro; etiqueta: string }[] = [
  { id: "revisar", etiqueta: "Para revisar" },
  { id: "todos", etiqueta: "Todos" },
  { id: "ignorados", etiqueta: "Ignorados" },
];

interface BarraProductosProps {
  texto: string;
  filtro: Filtro;
  contadores: Record<Filtro, number>;
  deshabilitado: boolean;
  onTexto: (texto: string) => void;
  onFiltro: (filtro: Filtro) => void;
  onAgregar: () => void;
}

const BarraProductos = ({
  texto,
  filtro,
  contadores,
  deshabilitado,
  onTexto,
  onFiltro,
  onAgregar,
}: BarraProductosProps) => (
  <div className={styles.barra}>
    <label className={styles.buscador}>
      <Oculto>Filtrar productos</Oculto>
      <input
        type="search"
        value={texto}
        placeholder="Filtrar por clave, nombre o PLU"
        onChange={(evento) => onTexto(evento.target.value)}
      />
    </label>
    <div role="group" aria-label="Mostrar" className={styles.filtros}>
      {FILTROS.map(({ id, etiqueta }) => (
        <button
          key={id}
          type="button"
          aria-pressed={id === filtro}
          className={clsx(styles.filtro, { [styles.filtroActivo]: id === filtro })}
          onClick={() => onFiltro(id)}
        >
          {etiqueta} <span className={styles.cantidad}>{contadores[id]}</span>
        </button>
      ))}
    </div>
    <Boton variante="primario" onClick={onAgregar} disabled={deshabilitado}>
      Agregar
    </Boton>
  </div>
);

export default BarraProductos;

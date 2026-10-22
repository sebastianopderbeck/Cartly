import clsx from "clsx";
import type { SubcategoriaOfertas } from "../../tipos";
import styles from "./Ofertas.module.css";

interface SubcategoriasProps {
  subcategorias: SubcategoriaOfertas[];
  elegida: string | null;
  onElegir: (subcategoria: string | null) => void;
}

const Subcategorias = ({ subcategorias, elegida, onElegir }: SubcategoriasProps) => (
  <div role="group" aria-label="Subcategorías" className={styles.chips}>
    <button
      type="button"
      aria-pressed={elegida === null}
      className={clsx(styles.chip, { [styles.chipElegido]: elegida === null })}
      onClick={() => onElegir(null)}
    >
      Todas
    </button>
    {subcategorias.map(({ nombre, cantidad }) => (
      <button
        key={nombre}
        type="button"
        aria-pressed={nombre === elegida}
        className={clsx(styles.chip, { [styles.chipElegido]: nombre === elegida })}
        onClick={() => onElegir(nombre)}
      >
        {nombre} ({cantidad})
      </button>
    ))}
  </div>
);

export default Subcategorias;

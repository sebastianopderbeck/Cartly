import clsx from "clsx";
import { TUYO } from "../../ofertas";
import type { CategoriaOfertas } from "../../tipos";
import styles from "./Ofertas.module.css";

interface CategoriasProps {
  categorias: CategoriaOfertas[];
  cantidadTuyas: number;
  seleccion: string;
  onElegir: (seleccion: string) => void;
}

const Categorias = ({ categorias, cantidadTuyas, seleccion, onElegir }: CategoriasProps) => {
  const opciones = [{ id: TUYO, nombre: "★ Lo tuyo", cantidad: cantidadTuyas }, ...categorias];

  return (
    <nav aria-label="Categorías">
      <ul className={styles.categorias}>
        {opciones.map(({ id, nombre, cantidad }) => (
          <li key={id}>
            <button
              type="button"
              aria-current={id === seleccion ? "true" : undefined}
              className={clsx(styles.categoria, {
                [styles.tuyo]: id === TUYO,
                [styles.categoriaElegida]: id === seleccion,
              })}
              onClick={() => onElegir(id)}
            >
              {nombre} <span className={styles.cantidad}>({cantidad})</span>
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
};

export default Categorias;

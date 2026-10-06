import Oculto from "../../componentes/Oculto/Oculto";
import { armarHash } from "../../navegacion";
import type { Producto, ProductoMapeado } from "../../tipos";
import FilaProducto from "./FilaProducto";
import styles from "./Productos.module.css";

interface ListadoProductosProps {
  total: number;
  visibles: Producto[];
  deshabilitado: boolean;
  onEditar: (clave: string) => void;
  onMarcarRevisado: (producto: ProductoMapeado) => void;
}

const ListadoProductos = ({ total, visibles, deshabilitado, onEditar, onMarcarRevisado }: ListadoProductosProps) => {
  if (total === 0) {
    return (
      <p className={styles.mensaje}>
        Todavía no hay productos. Corré <a href={armarHash("corridas")}>Sugerir</a> para completarlos desde tu lista.
      </p>
    );
  }
  if (visibles.length === 0) return <p className={styles.mensaje}>No hay productos que coincidan.</p>;

  return (
    <div className={styles.tablaContenedor}>
      <table className={styles.tabla}>
        <thead>
          <tr>
            <th scope="col">Clave</th>
            <th scope="col">Producto</th>
            <th scope="col">PLU</th>
            <th scope="col">Cantidad</th>
            <th scope="col">Estado</th>
            <th scope="col">
              <Oculto>Acciones</Oculto>
            </th>
          </tr>
        </thead>
        <tbody>
          {visibles.map((producto) => (
            <FilaProducto
              key={producto.clave}
              producto={producto}
              deshabilitado={deshabilitado}
              onEditar={onEditar}
              onMarcarRevisado={onMarcarRevisado}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default ListadoProductos;

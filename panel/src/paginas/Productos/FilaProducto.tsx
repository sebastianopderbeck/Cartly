import Boton from "../../componentes/Boton/Boton";
import Estado from "../../componentes/Estado/Estado";
import { textoCantidad } from "../../formato";
import { esIgnorado } from "../../productos";
import type { Producto, ProductoMapeado, Tono } from "../../tipos";
import styles from "./Productos.module.css";

interface FilaProductoProps {
  producto: Producto;
  deshabilitado: boolean;
  onEditar: (clave: string) => void;
  onMarcarRevisado: (producto: ProductoMapeado) => void;
}

const estadoDe = (producto: Producto): { texto: string; tono: Tono } => {
  if (esIgnorado(producto)) return { texto: "IGNORADO", tono: "neutro" };
  if (producto.revisar) return { texto: "REVISAR", tono: "aviso" };
  return { texto: "OK", tono: "ok" };
};

const descripcionDe = (producto: Producto) => {
  if (esIgnorado(producto)) return "No se compra en Coto";
  return producto.nombre || "Sin producto elegido";
};

const FilaProducto = ({ producto, deshabilitado, onEditar, onMarcarRevisado }: FilaProductoProps) => {
  const estado = estadoDe(producto);
  const mapeado = esIgnorado(producto) ? null : producto;
  const marcable = mapeado !== null && mapeado.revisar === true && mapeado.plu !== "" ? mapeado : null;
  const cantidad = mapeado ? textoCantidad(mapeado.cantidad, mapeado.pesable) : "";

  return (
    <tr>
      <th scope="row" className={styles.clave}>
        {producto.clave}
      </th>
      <td>{descripcionDe(producto)}</td>
      <td className={styles.plu}>{mapeado?.plu}</td>
      <td>{cantidad}</td>
      <td>
        <Estado tono={estado.tono}>{estado.texto}</Estado>
      </td>
      <td>
        <div className={styles.acciones}>
          {marcable && (
            <Boton
              variante="texto"
              disabled={deshabilitado}
              onClick={() => onMarcarRevisado(marcable)}
              aria-label={`Marcar ${producto.clave} como revisado`}
              title="Está bien: marcar como revisado"
            >
              ✓
            </Boton>
          )}
          <Boton variante="texto" disabled={deshabilitado} onClick={() => onEditar(producto.clave)}>
            Editar
          </Boton>
        </div>
      </td>
    </tr>
  );
};

export default FilaProducto;

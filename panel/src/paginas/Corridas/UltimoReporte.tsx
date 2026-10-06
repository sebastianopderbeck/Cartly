import type { ErrorApi } from "../../api";
import Aviso from "../../componentes/Aviso/Aviso";
import Boton from "../../componentes/Boton/Boton";
import Estado from "../../componentes/Estado/Estado";
import { ESTADO_RESULTADO } from "../../etiquetas";
import { formatearFecha, formatearPesos, textoCantidad } from "../../formato";
import type { EstadoResultado, Reporte, ResultadoReporte } from "../../tipos";
import styles from "./Corridas.module.css";

const REVISABLES = new Set<EstadoResultado>(["nuevo", "noEncontrado", "error"]);

interface FilaResultadoProps {
  resultado: ResultadoReporte;
  onRevisar: (resultado: ResultadoReporte) => void;
}

const FilaResultado = ({ resultado, onRevisar }: FilaResultadoProps) => {
  const estado = ESTADO_RESULTADO[resultado.estado];
  const producto = resultado.producto
    ? `${resultado.producto.nombre} ${textoCantidad(resultado.cantidad ?? undefined, Boolean(resultado.producto.pesable))}`
    : "";
  const revisable = REVISABLES.has(resultado.estado);

  return (
    <li className={styles.resultado}>
      <Estado tono={estado.tono}>{estado.texto}</Estado>
      <span className={styles.original}>{resultado.original}</span>
      <span className={styles.producto}>{producto}</span>
      <span>
        {revisable && (
          <Boton variante="texto" onClick={() => onRevisar(resultado)}>
            Revisar
          </Boton>
        )}
      </span>
      {resultado.mensaje && <span className={styles.mensajeResultado}>{resultado.mensaje}</span>}
    </li>
  );
};

interface UltimoReporteProps {
  reporte: Reporte | null;
  cargando: boolean;
  error: ErrorApi | null;
  onRevisar: (resultado: ResultadoReporte) => void;
}

const UltimoReporte = ({ reporte, cargando, error, onRevisar }: UltimoReporteProps) => {
  if (cargando) return <p className={styles.nota}>Cargando el último reporte…</p>;
  if (error) return <Aviso tono="error">{error.message}</Aviso>;
  if (!reporte) return <p className={styles.nota}>Todavía no hay reportes. Corré Sugerir o Llenar carrito.</p>;

  const resumen = [formatearFecha(reporte.fecha), reporte.resumen, reporte.total ? formatearPesos(reporte.total) : null]
    .filter(Boolean)
    .join(" · ");

  return (
    <section className={styles.bloque} aria-labelledby="titulo-reporte">
      <header className={styles.encabezado}>
        <h2 id="titulo-reporte" className={styles.titulo}>
          Último reporte
        </h2>
        {reporte.simulado && <Estado tono="neutro">simulación</Estado>}
      </header>
      <p className={styles.resumen}>{resumen}</p>
      <ul className={styles.resultados}>
        {reporte.resultados.map((resultado) => (
          <FilaResultado key={resultado.id} resultado={resultado} onRevisar={onRevisar} />
        ))}
      </ul>
    </section>
  );
};

export default UltimoReporte;

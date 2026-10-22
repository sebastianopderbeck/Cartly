import Aviso from "../../componentes/Aviso/Aviso";
import Boton from "../../componentes/Boton/Boton";
import { formatearAntiguedad, formatearDia } from "../../formato";
import { armarHash } from "../../navegacion";
import type { HistorialOfertas, ResultadoOfertas } from "../../tipos";
import styles from "./Ofertas.module.css";

interface AvisoHistorialProps {
  historial: HistorialOfertas;
}

const AvisoHistorial = ({ historial: { pedidos, actualizado } }: AvisoHistorialProps) => {
  const comoActualizar = (
    <>
      iniciá sesión en Coto (<a href={armarHash("corridas")}>Corridas</a> → Iniciar sesión) y revisá de nuevo.
    </>
  );

  if (pedidos > 0 && actualizado) {
    return (
      <Aviso tono="aviso">
        Usando tu historial al {formatearDia(actualizado)}. Para actualizarlo, {comoActualizar}
      </Aviso>
    );
  }
  return <Aviso tono="aviso">Para ver lo que compraste antes, {comoActualizar}</Aviso>;
};

interface BarraOfertasProps {
  resultado: ResultadoOfertas;
  texto: string;
  revisando: boolean;
  deshabilitado: boolean;
  onTexto: (texto: string) => void;
  onRevisar: () => void;
}

const BarraOfertas = ({
  resultado: { ofertas, sucursal, fecha, historial },
  texto,
  revisando,
  deshabilitado,
  onTexto,
  onRevisar,
}: BarraOfertasProps) => {
  const antiguedad = formatearAntiguedad(fecha);
  const resumen = `${ofertas.length} ofertas de super · sucursal ${sucursal} · buscadas ${antiguedad}`;
  const textoRevisar = revisando ? "Buscando…" : "Revisar ofertas";

  return (
    <>
      <div className={styles.barra}>
        <p className={styles.resumen}>{resumen}</p>
        <input
          type="search"
          aria-label="Buscar en ofertas"
          placeholder="Buscar en ofertas…"
          className={styles.buscador}
          value={texto}
          onChange={(evento) => onTexto(evento.target.value)}
        />
        <Boton onClick={onRevisar} disabled={revisando || deshabilitado}>
          {textoRevisar}
        </Boton>
      </div>
      {!historial.disponible && <AvisoHistorial historial={historial} />}
    </>
  );
};

export default BarraOfertas;

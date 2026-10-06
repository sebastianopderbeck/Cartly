import { useEffect, useRef } from "react";
import Boton from "../../componentes/Boton/Boton";
import Estado from "../../componentes/Estado/Estado";
import { ESTADO_CORRIDA, NOMBRE_CORRIDA } from "../../etiquetas";
import { useTranscurrido } from "../../hooks/useTranscurrido";
import type { Corrida } from "../../tipos";
import styles from "./Corridas.module.css";

interface LogProps {
  corrida: Corrida;
  onCancelar: () => void;
}

const Log = ({ corrida, onCancelar }: LogProps) => {
  const contenedor = useRef<HTMLDivElement>(null);
  const duracion = useTranscurrido(corrida.inicio, corrida.fin);
  const estado = ESTADO_CORRIDA[corrida.estado];
  const corriendo = corrida.estado === "corriendo";

  useEffect(() => {
    const elemento = contenedor.current;
    if (elemento) elemento.scrollTop = elemento.scrollHeight;
  }, [corrida.lineas]);

  return (
    <section className={styles.bloque} aria-labelledby="titulo-log">
      <header className={styles.encabezado}>
        <h2 id="titulo-log" className={styles.titulo}>
          {NOMBRE_CORRIDA[corrida.tipo]}
        </h2>
        <Estado tono={estado.tono}>{estado.texto}</Estado>
        <span className={styles.duracion}>{duracion}</span>
        <span className={styles.separador} />
        {corriendo && (
          <Boton variante="peligro" onClick={onCancelar}>
            Cancelar
          </Boton>
        )}
      </header>
      <div ref={contenedor} className={styles.lineas} role="log" aria-live="polite">
        {corrida.lineas.map(({ n, texto }) => (
          <div key={n}>{texto}</div>
        ))}
      </div>
    </section>
  );
};

export default Log;

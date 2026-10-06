import Aviso from "../../componentes/Aviso/Aviso";
import { useCorridaActual } from "../../contexto/CorridaContext";
import { useAccionesCorrida } from "../../hooks/useAccionesCorrida";
import { useReporte } from "../../hooks/useReporte";
import Acciones from "./Acciones";
import Log from "./Log";
import UltimoReporte from "./UltimoReporte";
import styles from "./Corridas.module.css";

const Corridas = () => {
  const { corrida, enCurso } = useCorridaActual();
  const { datos: reporte, cargando, error } = useReporte();
  const { error: errorAccion, correr, cancelarCorrida, revisar } = useAccionesCorrida();

  return (
    <div className={styles.corridas}>
      <Acciones deshabilitado={enCurso} onCorrer={correr} />
      {errorAccion && <Aviso tono="error">{errorAccion}</Aviso>}
      {corrida && <Log corrida={corrida} onCancelar={cancelarCorrida} />}
      <UltimoReporte reporte={reporte} cargando={cargando} error={error} onRevisar={revisar} />
    </div>
  );
};

export default Corridas;

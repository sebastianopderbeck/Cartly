import Aviso from "../../componentes/Aviso/Aviso";
import { useCorridaActual } from "../../contexto/CorridaContext";
import { useOfertasActuales } from "../../contexto/OfertasContext";
import { useAccionesCorrida } from "../../hooks/useAccionesCorrida";
import { useReporte } from "../../hooks/useReporte";
import type { TipoCorrida } from "../../tipos";
import Acciones from "./Acciones";
import Log from "./Log";
import UltimoReporte from "./UltimoReporte";
import styles from "./Corridas.module.css";

const BLOQUEADAS_REVISANDO: TipoCorrida[] = ["sugerir", "start"];

const Corridas = () => {
  const { corrida, enCurso } = useCorridaActual();
  const { datos: reporte, cargando, error } = useReporte();
  const { revisando } = useOfertasActuales();
  const { error: errorAccion, correr, cancelarCorrida, revisar } = useAccionesCorrida();

  return (
    <div className={styles.corridas}>
      <Acciones
        deshabilitado={enCurso}
        bloqueadas={revisando ? BLOQUEADAS_REVISANDO : []}
        onCorrer={correr}
      />
      {revisando && (
        <Aviso tono="aviso">Revisando ofertas… Sugerir y Llenar carrito se habilitan cuando termine.</Aviso>
      )}
      {errorAccion && <Aviso tono="error">{errorAccion}</Aviso>}
      {corrida && <Log corrida={corrida} onCancelar={cancelarCorrida} />}
      <UltimoReporte reporte={reporte} cargando={cargando} error={error} onRevisar={revisar} />
    </div>
  );
};

export default Corridas;

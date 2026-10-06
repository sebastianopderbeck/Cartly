import type { FormEvent } from "react";
import Aviso from "../../componentes/Aviso/Aviso";
import Boton from "../../componentes/Boton/Boton";
import { useAjustes } from "../../hooks/useAjustes";
import CampoAjuste from "./CampoAjuste";
import { GRUPOS } from "./campos";
import styles from "./Ajustes.module.css";

const Ajustes = () => {
  const { formulario, cargando, error, errores, guardando, aviso, hayCambios, cambiar, guardar } = useAjustes();

  if (cargando) return <p className={styles.mensaje}>Cargando ajustes…</p>;
  if (error) return <Aviso tono="error">{error.message}</Aviso>;
  if (!formulario) return null;

  const textoGuardar = guardando ? "Guardando…" : "Guardar";
  const alEnviar = (evento: FormEvent) => {
    evento.preventDefault();
    guardar();
  };

  return (
    <form className={styles.formulario} onSubmit={alEnviar}>
      {GRUPOS.map(({ titulo, campos }) => (
        <fieldset key={titulo} className={styles.grupo}>
          <legend className={styles.titulo}>{titulo}</legend>
          {campos.map((definicion) => (
            <CampoAjuste
              key={definicion.campo}
              definicion={definicion}
              valor={formulario[definicion.campo]}
              error={errores[definicion.campo]}
              onCambiar={cambiar}
            />
          ))}
        </fieldset>
      ))}
      <div className={styles.pie}>
        {aviso && <Aviso tono={aviso.tono}>{aviso.texto}</Aviso>}
        <Boton variante="primario" type="submit" disabled={!hayCambios || guardando}>
          {textoGuardar}
        </Boton>
      </div>
    </form>
  );
};

export default Ajustes;

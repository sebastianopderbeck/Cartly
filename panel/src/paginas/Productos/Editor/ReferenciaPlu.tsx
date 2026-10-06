import { type KeyboardEvent, useState } from "react";
import Aviso from "../../../componentes/Aviso/Aviso";
import Boton from "../../../componentes/Boton/Boton";
import Campo from "../../../componentes/Campo/Campo";
import { useReferencia } from "../../../hooks/useReferencia";
import type { DetalleProducto } from "../../../tipos";
import styles from "./Editor.module.css";

interface ReferenciaPluProps {
  deshabilitado: boolean;
  onResolver: (detalle: DetalleProducto) => void;
}

const ReferenciaPlu = ({ deshabilitado, onResolver }: ReferenciaPluProps) => {
  const [referencia, setReferencia] = useState("");
  const { buscando, error, resolver } = useReferencia(onResolver);
  const puedeUsar = referencia.trim() !== "" && !buscando && !deshabilitado;
  const textoBoton = buscando ? "Buscando…" : "Usar";

  const usar = () => resolver(referencia.trim());
  const alPresionar = (evento: KeyboardEvent<HTMLInputElement>) => {
    if (evento.key !== "Enter") return;
    evento.preventDefault();
    if (puedeUsar) usar();
  };

  return (
    <div className={styles.busqueda}>
      <Campo
        id="referencia-plu"
        etiqueta="PLU o link del producto"
        ayuda="Pegá el link de la página del producto en Coto o su número de PLU."
      >
        <div className={styles.fila}>
          <input
            id="referencia-plu"
            value={referencia}
            onChange={(evento) => setReferencia(evento.target.value)}
            onKeyDown={alPresionar}
          />
          <Boton onClick={usar} disabled={!puedeUsar}>
            {textoBoton}
          </Boton>
        </div>
      </Campo>
      {error && <Aviso tono="error">{error}</Aviso>}
    </div>
  );
};

export default ReferenciaPlu;

import clsx from "clsx";
import { type KeyboardEvent, useState } from "react";
import Aviso from "../../../componentes/Aviso/Aviso";
import Boton from "../../../componentes/Boton/Boton";
import Campo from "../../../componentes/Campo/Campo";
import { formatearPesos } from "../../../formato";
import { type EstadoBusqueda, useBusqueda } from "../../../hooks/useBusqueda";
import type { ResultadoBusqueda } from "../../../tipos";
import styles from "./Editor.module.css";

const detalleDe = ({ plu, precio, pesable }: ResultadoBusqueda) =>
  [`PLU ${plu}`, precio === null ? null : formatearPesos(precio), pesable ? "por kg" : null].filter(Boolean).join(" · ");

interface ResultadosBusquedaProps {
  estado: EstadoBusqueda;
  error: string | null;
  resultados: ResultadoBusqueda[];
  pluElegido: string;
  onElegir: (resultado: ResultadoBusqueda) => void;
  onReintentar: () => void;
}

const ResultadosBusqueda = ({ estado, error, resultados, pluElegido, onElegir, onReintentar }: ResultadosBusquedaProps) => {
  if (estado === "inicial") return null;
  if (estado === "buscando") {
    return (
      <p className={styles.nota} role="status">
        Buscando en Coto… La primera vez abre el Chrome de compras y puede tardar unos segundos.
      </p>
    );
  }
  if (estado === "error") {
    return (
      <Aviso tono="error">
        {error}{" "}
        <Boton variante="texto" onClick={onReintentar}>
          Reintentar
        </Boton>
      </Aviso>
    );
  }
  if (!resultados.length) return <p className={styles.nota}>Sin resultados. Probá con otras palabras.</p>;

  return (
    <ul className={styles.resultados}>
      {resultados.map((resultado) => {
        const elegido = resultado.plu === pluElegido;
        return (
          <li key={resultado.plu} className={clsx(styles.resultado, { [styles.resultadoElegido]: elegido })}>
            <div>
              <p className={styles.nombreResultado}>{resultado.nombre}</p>
              <p className={styles.detalleResultado}>{detalleDe(resultado)}</p>
            </div>
            <Boton onClick={() => onElegir(resultado)} disabled={elegido}>
              {elegido ? "Elegido" : "Elegir"}
            </Boton>
          </li>
        );
      })}
    </ul>
  );
};

interface BuscadorCotoProps {
  textoInicial: string;
  pluElegido: string;
  deshabilitado: boolean;
  onElegir: (resultado: ResultadoBusqueda) => void;
}

const BuscadorCoto = ({ textoInicial, pluElegido, deshabilitado, onElegir }: BuscadorCotoProps) => {
  const [texto, setTexto] = useState(textoInicial);
  const { resultados, estado, error, buscar } = useBusqueda();
  const puedeBuscar = texto.trim() !== "" && estado !== "buscando" && !deshabilitado;

  const buscarTexto = () => buscar(texto.trim());
  const alPresionar = (evento: KeyboardEvent<HTMLInputElement>) => {
    if (evento.key !== "Enter") return;
    evento.preventDefault();
    if (puedeBuscar) buscarTexto();
  };

  return (
    <div className={styles.busqueda}>
      <Campo id="buscar-coto" etiqueta="Buscar en Coto">
        <div className={styles.fila}>
          <input
            id="buscar-coto"
            type="search"
            value={texto}
            onChange={(evento) => setTexto(evento.target.value)}
            onKeyDown={alPresionar}
          />
          <Boton onClick={buscarTexto} disabled={!puedeBuscar}>
            Buscar
          </Boton>
        </div>
      </Campo>
      <ResultadosBusqueda
        estado={estado}
        error={error}
        resultados={resultados}
        pluElegido={pluElegido}
        onElegir={onElegir}
        onReintentar={buscarTexto}
      />
    </div>
  );
};

export default BuscadorCoto;

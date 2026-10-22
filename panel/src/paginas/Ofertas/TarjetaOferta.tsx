import clsx from "clsx";
import { useState } from "react";
import { aErrorApi } from "../../api";
import Boton from "../../componentes/Boton/Boton";
import { formatearPesos } from "../../formato";
import { esTuya } from "../../ofertas";
import type { Oferta } from "../../tipos";
import styles from "./Ofertas.module.css";

interface TarjetaOfertaProps {
  oferta: Oferta;
  deshabilitado?: boolean;
  onAgregar: (plu: string) => Promise<void>;
}

const textoComprado = (veces: number) => (veces === 1 ? "Comprado 1 vez" : `Comprado ${veces} veces`);

const textoBoton = (enLista: boolean, guardando: boolean) => {
  if (enLista) return "✓ En la lista";
  if (guardando) return "Agregando…";
  return "+ Lista";
};

const TarjetaOferta = ({
  oferta,
  oferta: { plu, nombre, imagen, etiqueta, precio, precioNormal, condicion, enProductos, vecesComprado, enLista },
  deshabilitado = false,
  onAgregar,
}: TarjetaOfertaProps) => {
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const tuya = esTuya(oferta);

  const agregar = async () => {
    setGuardando(true);
    setError(null);
    try {
      await onAgregar(plu);
    } catch (causa) {
      setError(aErrorApi(causa).message);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <article className={clsx(styles.tarjeta, { [styles.tuya]: tuya })}>
      {imagen ? (
        <img className={styles.foto} src={imagen} alt={nombre} loading="lazy" />
      ) : (
        <span className={clsx(styles.foto, styles.sinFoto)} />
      )}
      <span className={styles.etiqueta}>{etiqueta}</span>
      {tuya && (
        <div className={styles.marcas}>
          {enProductos && <span className={clsx(styles.marca, styles.marcaProductos)}>En tus productos</span>}
          {vecesComprado > 0 && (
            <span className={clsx(styles.marca, styles.marcaComprado)}>{textoComprado(vecesComprado)}</span>
          )}
        </div>
      )}
      <h3 className={styles.nombre} title={nombre}>
        {nombre}
      </h3>
      <p className={styles.precios}>
        <strong className={styles.precio}>{formatearPesos(precio)}</strong>
        {precioNormal !== null && <s className={styles.precioNormal}>{formatearPesos(precioNormal)}</s>}
      </p>
      {condicion && <p className={styles.condicion}>{condicion}</p>}
      <div className={styles.pie}>
        <Boton
          variante={tuya ? "primario" : "secundario"}
          className={clsx(styles.agregar, { [styles.enLista]: enLista })}
          disabled={deshabilitado || guardando || enLista}
          onClick={agregar}
        >
          {textoBoton(enLista, guardando)}
        </Boton>
        {error && (
          <p role="alert" className={styles.errorTarjeta}>
            {error}
          </p>
        )}
      </div>
    </article>
  );
};

export default TarjetaOferta;

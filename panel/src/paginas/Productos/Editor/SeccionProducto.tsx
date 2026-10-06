import clsx from "clsx";
import { useState } from "react";
import Campo from "../../../componentes/Campo/Campo";
import Casilla from "../../../componentes/Campo/Casilla";
import type { DetalleProducto, Errores } from "../../../tipos";
import { type Borrador, type Eleccion, pasoDeCantidad } from "./borrador";
import BuscadorCoto from "./BuscadorCoto";
import ReferenciaPlu from "./ReferenciaPlu";
import styles from "./Editor.module.css";

type Modo = "buscar" | "referencia";

const MODOS: { id: Modo; etiqueta: string }[] = [
  { id: "buscar", etiqueta: "Buscar en Coto" },
  { id: "referencia", etiqueta: "PLU o link" },
];

interface SeccionProductoProps {
  borrador: Borrador;
  errores: Errores;
  nombreManual: boolean;
  deshabilitado: boolean;
  onCambiar: <K extends keyof Borrador>(campo: K, valor: Borrador[K]) => void;
  onElegir: (eleccion: Eleccion) => void;
  onResolverReferencia: (detalle: DetalleProducto) => void;
}

const SeccionProducto = ({
  borrador,
  errores,
  nombreManual,
  deshabilitado,
  onCambiar,
  onElegir,
  onResolverReferencia,
}: SeccionProductoProps) => {
  const [modo, setModo] = useState<Modo>("buscar");
  const paso = pasoDeCantidad(borrador.pesable);
  const elegido = borrador.plu ? `${borrador.nombre || "Sin nombre"} · PLU ${borrador.plu}` : "Todavía no elegiste un producto.";
  const ayudaCantidad = borrador.pesable
    ? "En kilos, de a 0,25. Vacío es 1 kg. Si la lista dice otra cantidad, se usa esa."
    : "Vacío es 1. Si la lista dice otra cantidad, se usa esa.";
  const selector =
    modo === "buscar" ? (
      <BuscadorCoto
        textoInicial={borrador.clave}
        pluElegido={borrador.plu}
        deshabilitado={deshabilitado}
        onElegir={onElegir}
      />
    ) : (
      <ReferenciaPlu deshabilitado={deshabilitado} onResolver={onResolverReferencia} />
    );

  return (
    <>
      <div className={styles.elegido}>
        <p className={styles.etiquetaElegido}>Producto en Coto</p>
        <p className={styles.valorElegido}>{elegido}</p>
        {errores.plu && (
          <p className={styles.error} role="alert">
            {errores.plu}
          </p>
        )}
      </div>
      {nombreManual && (
        <Campo
          id="nombre"
          etiqueta="Nombre"
          ayuda="Coto no devolvió el nombre de ese PLU: escribilo vos."
          error={errores.nombre}
        >
          <input id="nombre" value={borrador.nombre} onChange={(evento) => onCambiar("nombre", evento.target.value)} />
        </Campo>
      )}
      <div role="group" aria-label="Cómo elegir el producto" className={styles.modos}>
        {MODOS.map(({ id, etiqueta }) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === modo}
            className={clsx(styles.modo, { [styles.modoActivo]: id === modo })}
            onClick={() => setModo(id)}
          >
            {etiqueta}
          </button>
        ))}
      </div>
      {selector}
      <Campo id="cantidad" etiqueta="Cantidad por defecto" ayuda={ayudaCantidad} error={errores.cantidad}>
        <input
          id="cantidad"
          type="number"
          inputMode="decimal"
          min={paso}
          step={paso}
          placeholder="1"
          value={borrador.cantidad}
          aria-invalid={errores.cantidad ? true : undefined}
          onChange={(evento) => onCambiar("cantidad", evento.target.value)}
        />
      </Campo>
      <Casilla
        id="pesable"
        etiqueta="Se vende por kilo"
        marcada={borrador.pesable}
        onCambiar={(marcada) => onCambiar("pesable", marcada)}
      />
    </>
  );
};

export default SeccionProducto;

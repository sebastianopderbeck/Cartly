import { useEffect } from "react";
import Aviso from "../../componentes/Aviso/Aviso";
import Boton from "../../componentes/Boton/Boton";
import Oculto from "../../componentes/Oculto/Oculto";
import { useCorridaActual } from "../../contexto/CorridaContext";
import { useOfertasActuales } from "../../contexto/OfertasContext";
import { contarTuyas, TUYO } from "../../ofertas";
import BarraOfertas from "./BarraOfertas";
import Categorias from "./Categorias";
import GrillaOfertas from "./GrillaOfertas";
import Subcategorias from "./Subcategorias";
import { useFiltroOfertas } from "./useFiltroOfertas";
import styles from "./Ofertas.module.css";

interface ErrorOfertasProps {
  mensaje: string;
  accion?: string;
  deshabilitado: boolean;
  onAccion: () => void;
}

const ErrorOfertas = ({ mensaje, accion = "Reintentar", deshabilitado, onAccion }: ErrorOfertasProps) => (
  <Aviso tono="error">
    <div className={styles.conAccion}>
      {mensaje}
      <Boton onClick={onAccion} disabled={deshabilitado}>
        {accion}
      </Boton>
    </div>
  </Aviso>
);

const mensajeVacio = (buscado: string, seleccion: string) => {
  if (buscado) return `No hay ofertas que coincidan con “${buscado}”.`;
  if (seleccion === TUYO) return "Hoy no hay ofertas de cosas que compraste.";
  return "No hay ofertas en esta categoría.";
};

const Ofertas = () => {
  const { resultado, cargando, error, revisando, errorRevision, necesitaRevisar, revisar, agregar } =
    useOfertasActuales();
  const { bloqueaEdicion } = useCorridaActual();
  const { texto, buscado, seleccion, categoria, subcategoria, visibles, setTexto, setSubcategoria, elegir } =
    useFiltroOfertas(resultado);

  useEffect(() => {
    if (necesitaRevisar && !bloqueaEdicion) revisar();
  }, [necesitaRevisar, bloqueaEdicion, revisar]);

  if (cargando) return <p className={styles.mensaje}>Cargando ofertas…</p>;
  if (!resultado && revisando) {
    return (
      <p className={styles.mensaje}>
        Buscando ofertas en Coto… la primera vez también baja tu historial de pedidos y puede tardar un minuto.
      </p>
    );
  }
  if (!resultado && errorRevision) {
    return <ErrorOfertas mensaje={errorRevision.message} deshabilitado={bloqueaEdicion} onAccion={revisar} />;
  }
  if (!resultado && error) {
    return (
      <ErrorOfertas
        mensaje={error.message}
        accion="Revisar ofertas"
        deshabilitado={bloqueaEdicion}
        onAccion={revisar}
      />
    );
  }
  if (!resultado) {
    return (
      <Boton variante="primario" onClick={revisar} disabled={bloqueaEdicion}>
        Revisar ofertas
      </Boton>
    );
  }

  const vacio = mensajeVacio(buscado, seleccion);
  const subcategorias = categoria && !buscado ? categoria.subcategorias : null;

  return (
    <section className={styles.ofertas} aria-labelledby="titulo-ofertas">
      <h2 id="titulo-ofertas">
        <Oculto>Ofertas</Oculto>
      </h2>
      {errorRevision && (
        <ErrorOfertas mensaje={errorRevision.message} deshabilitado={bloqueaEdicion} onAccion={revisar} />
      )}
      {error && (
        <Aviso tono="aviso">
          No pude recargar las ofertas y puede que lo que ves esté desactualizado: {error.message}
        </Aviso>
      )}
      <BarraOfertas
        resultado={resultado}
        texto={texto}
        revisando={revisando}
        deshabilitado={bloqueaEdicion}
        onTexto={setTexto}
        onRevisar={revisar}
      />
      <div className={styles.columnas}>
        <Categorias
          categorias={resultado.categorias}
          cantidadTuyas={contarTuyas(resultado.ofertas)}
          seleccion={seleccion}
          onElegir={elegir}
        />
        <div className={styles.contenido}>
          {subcategorias && (
            <Subcategorias subcategorias={subcategorias} elegida={subcategoria} onElegir={setSubcategoria} />
          )}
          <GrillaOfertas ofertas={visibles} deshabilitado={bloqueaEdicion} vacio={vacio} onAgregar={agregar} />
        </div>
      </div>
    </section>
  );
};

export default Ofertas;

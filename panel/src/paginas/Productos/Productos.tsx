import { useState } from "react";
import { aErrorApi } from "../../api";
import Aviso from "../../componentes/Aviso/Aviso";
import Oculto from "../../componentes/Oculto/Oculto";
import { useCorridaActual } from "../../contexto/CorridaContext";
import { useProductosActuales } from "../../contexto/ProductosContext";
import { useNavegacion } from "../../navegacion";
import { contarPorFiltro, type Filtro, filtrarProductos, filtroInicial, sinRevisar } from "../../productos";
import type { ProductoMapeado } from "../../tipos";
import BarraProductos from "./BarraProductos";
import Editor from "./Editor/Editor";
import ListadoProductos from "./ListadoProductos";
import styles from "./Productos.module.css";

const Productos = () => {
  const { productos, cargando, error, guardar } = useProductosActuales();
  const { bloqueaEdicion } = useCorridaActual();
  const { parametros, ir } = useNavegacion();
  const [filtro, setFiltro] = useState<Filtro | null>(null);
  const [texto, setTexto] = useState("");
  const [errorAccion, setErrorAccion] = useState<string | null>(null);

  if (cargando) return <p className={styles.mensaje}>Cargando productos…</p>;
  if (error) return <Aviso tono="error">{error.message}</Aviso>;

  const filtroActivo = filtro ?? filtroInicial(productos);
  const visibles = filtrarProductos(productos, filtroActivo, texto);
  const claveEditada = parametros.get("editar");
  const claveNueva = parametros.get("agregar");
  const productoEditado = productos.find(({ clave }) => clave === claveEditada);
  const editorAbierto = claveNueva !== null || productoEditado !== undefined;
  const claveDelEditor = productoEditado ? `editar-${productoEditado.clave}` : `agregar-${claveNueva}`;

  const editar = (clave: string) => ir("productos", { editar: clave });
  const agregar = () => ir("productos", { agregar: "" });
  const cerrarEditor = () => ir("productos");
  const marcarRevisado = async (producto: ProductoMapeado) => {
    setErrorAccion(null);
    try {
      await guardar(producto.clave, sinRevisar(producto));
    } catch (causa) {
      setErrorAccion(aErrorApi(causa).message);
    }
  };

  return (
    <section className={styles.productos} aria-labelledby="titulo-productos">
      <h2 id="titulo-productos">
        <Oculto>Productos</Oculto>
      </h2>
      <BarraProductos
        texto={texto}
        filtro={filtroActivo}
        contadores={contarPorFiltro(productos)}
        deshabilitado={bloqueaEdicion}
        onTexto={setTexto}
        onFiltro={setFiltro}
        onAgregar={agregar}
      />
      {errorAccion && <Aviso tono="error">{errorAccion}</Aviso>}
      <ListadoProductos
        total={productos.length}
        visibles={visibles}
        deshabilitado={bloqueaEdicion}
        onEditar={editar}
        onMarcarRevisado={marcarRevisado}
      />
      {editorAbierto && (
        <Editor
          key={claveDelEditor}
          producto={productoEditado}
          claveNueva={claveNueva ?? ""}
          bloqueado={bloqueaEdicion}
          onCerrar={cerrarEditor}
        />
      )}
    </section>
  );
};

export default Productos;

import clsx from "clsx";
import type { ComponentType } from "react";
import Aviso from "./componentes/Aviso/Aviso";
import { ProveedorCorrida, useCorridaActual } from "./contexto/CorridaContext";
import { ProveedorOfertas } from "./contexto/OfertasContext";
import { ProveedorProductos, useProductosActuales } from "./contexto/ProductosContext";
import { NOMBRE_CORRIDA } from "./etiquetas";
import { armarHash, type Pestana, useNavegacion } from "./navegacion";
import Ajustes from "./paginas/Ajustes/Ajustes";
import Corridas from "./paginas/Corridas/Corridas";
import Ofertas from "./paginas/Ofertas/Ofertas";
import Productos from "./paginas/Productos/Productos";
import { contarPorFiltro } from "./productos";
import styles from "./App.module.css";

const PESTANAS: { id: Pestana; etiqueta: string }[] = [
  { id: "productos", etiqueta: "Productos" },
  { id: "ofertas", etiqueta: "Ofertas" },
  { id: "ajustes", etiqueta: "Ajustes" },
  { id: "corridas", etiqueta: "Corridas" },
];

const PAGINAS: Record<Pestana, ComponentType> = {
  productos: Productos,
  ofertas: Ofertas,
  ajustes: Ajustes,
  corridas: Corridas,
};

const Panel = () => {
  const { pestana } = useNavegacion();
  const { conectado, corrida, bloqueaEdicion } = useCorridaActual();
  const { productos } = useProductosActuales();
  const paraRevisar = contarPorFiltro(productos).revisar;
  const corriendo = corrida?.estado === "corriendo";
  const corridaQueBloquea = bloqueaEdicion && pestana !== "corridas" ? corrida : null;
  const pestanas = PESTANAS.map(({ id, etiqueta }) => ({
    id,
    etiqueta,
    activa: id === pestana,
    contador: id === "productos" ? paraRevisar : 0,
    corriendo: id === "corridas" && corriendo,
  }));
  const Pagina = PAGINAS[pestana];

  return (
    <div className={styles.panel}>
      <header className={styles.encabezado}>
        <h1 className={styles.titulo}>Compras Coto</h1>
        <nav aria-label="Secciones">
          <ul className={styles.pestanas}>
            {pestanas.map(({ id, etiqueta, activa, contador, corriendo: marcarCorriendo }) => (
              <li key={id}>
                <a
                  href={armarHash(id)}
                  aria-current={activa ? "page" : undefined}
                  className={clsx(styles.pestana, { [styles.activa]: activa })}
                >
                  {etiqueta}
                  {contador > 0 && <span className={styles.contador}>{contador}</span>}
                  {marcarCorriendo && <span className={styles.punto} aria-label="Hay una corrida en curso" />}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </header>
      {!conectado && (
        <Aviso tono="error">
          El panel no responde. ¿Sigue corriendo <code>npm run panel</code>?
        </Aviso>
      )}
      {corridaQueBloquea && (
        <Aviso tono="aviso">
          Corriendo {NOMBRE_CORRIDA[corridaQueBloquea.tipo]}… <a href={armarHash("corridas")}>ver log</a>
        </Aviso>
      )}
      <main className={styles.contenido}>
        <Pagina />
      </main>
    </div>
  );
};

const App = () => (
  <ProveedorCorrida>
    <ProveedorProductos>
      <ProveedorOfertas>
        <Panel />
      </ProveedorOfertas>
    </ProveedorProductos>
  </ProveedorCorrida>
);

export default App;

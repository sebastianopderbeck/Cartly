import { type FormEvent, useRef } from "react";
import Aviso from "../../../componentes/Aviso/Aviso";
import Boton from "../../../componentes/Boton/Boton";
import Campo from "../../../componentes/Campo/Campo";
import Casilla from "../../../componentes/Campo/Casilla";
import { useAtraparFoco } from "../../../hooks/useAtraparFoco";
import type { Producto } from "../../../tipos";
import SeccionProducto from "./SeccionProducto";
import { useEditor } from "./useEditor";
import styles from "./Editor.module.css";

interface EditorProps {
  producto?: Producto;
  claveNueva?: string;
  bloqueado: boolean;
  onCerrar: () => void;
}

const Editor = ({ producto, claveNueva = "", bloqueado, onCerrar }: EditorProps) => {
  const editor = useEditor({ producto, claveNueva, onCerrar });
  const panel = useRef<HTMLElement>(null);
  useAtraparFoco(panel, editor.cerrar);

  const { borrador, errores } = editor;
  const titulo = editor.esNuevo ? "Agregar producto" : `Editar "${borrador.clave}"`;
  const deshabilitado = bloqueado || editor.ocupado;
  const textoGuardar = editor.ocupado ? "Guardando…" : "Guardar";

  const alEnviar = (evento: FormEvent) => {
    evento.preventDefault();
    editor.guardar();
  };

  return (
    <div className={styles.fondo} onMouseDown={editor.cerrar}>
      <aside
        ref={panel}
        className={styles.panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-editor"
        onMouseDown={(evento) => evento.stopPropagation()}
      >
        <header className={styles.encabezado}>
          <h2 id="titulo-editor" className={styles.titulo}>
            {titulo}
          </h2>
          <Boton variante="texto" onClick={editor.cerrar} aria-label="Cerrar">
            ✕
          </Boton>
        </header>
        <form className={styles.formulario} onSubmit={alEnviar}>
          {bloqueado && <Aviso tono="aviso">Hay una corrida en curso. Vas a poder guardar cuando termine.</Aviso>}
          {editor.esNuevo && (
            <Campo
              id="clave"
              etiqueta="Clave"
              ayuda="Cómo aparece en tu lista de Recordatorios, sin la cantidad."
              error={errores.clave}
            >
              <input id="clave" value={borrador.clave} onChange={(evento) => editor.cambiar("clave", evento.target.value)} />
            </Campo>
          )}
          <Casilla
            id="ignorar"
            etiqueta="Ignorar: no lo compro en Coto"
            marcada={borrador.ignorar}
            onCambiar={(marcada) => editor.cambiar("ignorar", marcada)}
          />
          {!borrador.ignorar && (
            <SeccionProducto
              borrador={borrador}
              errores={errores}
              nombreManual={editor.nombreManual}
              deshabilitado={deshabilitado}
              onCambiar={editor.cambiar}
              onElegir={editor.elegir}
              onResolverReferencia={editor.resolverReferencia}
            />
          )}
          {editor.errorGeneral && <Aviso tono="error">{editor.errorGeneral}</Aviso>}
          <footer className={styles.pie}>
            {!editor.esNuevo && (
              <Boton variante="peligro" onClick={editor.borrar} disabled={deshabilitado}>
                Borrar
              </Boton>
            )}
            <span className={styles.separador} />
            <Boton onClick={editor.cerrar}>Cancelar</Boton>
            <Boton variante="primario" type="submit" disabled={deshabilitado}>
              {textoGuardar}
            </Boton>
          </footer>
        </form>
      </aside>
    </div>
  );
};

export default Editor;

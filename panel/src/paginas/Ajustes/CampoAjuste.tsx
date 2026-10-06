import Campo from "../../componentes/Campo/Campo";
import Casilla from "../../componentes/Campo/Casilla";
import type { DefinicionCampo, FormularioAjustes } from "./campos";

interface CampoAjusteProps {
  definicion: DefinicionCampo;
  valor: string | boolean;
  error?: string;
  onCambiar: (campo: keyof FormularioAjustes, valor: string | boolean) => void;
}

const CampoAjuste = ({ definicion: { campo, etiqueta, ayuda, tipo }, valor, error, onCambiar }: CampoAjusteProps) => {
  if (tipo === "si-no") {
    return (
      <Casilla
        id={campo}
        etiqueta={etiqueta}
        ayuda={ayuda}
        marcada={valor === true}
        onCambiar={(marcada) => onCambiar(campo, marcada)}
      />
    );
  }

  const esNumero = tipo === "numero";
  return (
    <Campo id={campo} etiqueta={etiqueta} ayuda={ayuda} error={error}>
      <input
        id={campo}
        type={esNumero ? "number" : "text"}
        inputMode={esNumero ? "numeric" : undefined}
        value={String(valor)}
        aria-invalid={error ? true : undefined}
        onChange={(evento) => onCambiar(campo, evento.target.value)}
      />
    </Campo>
  );
};

export default CampoAjuste;

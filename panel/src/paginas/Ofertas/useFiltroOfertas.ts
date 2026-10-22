import { useCallback, useMemo, useState } from "react";
import { useNavegacion } from "../../navegacion";
import { ofertasVisibles, TUYO } from "../../ofertas";
import type { CategoriaOfertas, Oferta, ResultadoOfertas } from "../../tipos";

export interface FiltroDeOfertas {
  texto: string;
  buscado: string;
  seleccion: string;
  categoria: CategoriaOfertas | null;
  subcategoria: string | null;
  visibles: Oferta[];
  setTexto: (texto: string) => void;
  setSubcategoria: (subcategoria: string | null) => void;
  elegir: (seleccion: string) => void;
}

export const useFiltroOfertas = (resultado: ResultadoOfertas | null): FiltroDeOfertas => {
  const { parametros, ir } = useNavegacion();
  const [texto, setTexto] = useState("");
  const [subcategoria, setSubcategoria] = useState<string | null>(null);
  const categoriaPedida = parametros.get("categoria");
  const categoria = resultado?.categorias.find(({ id }) => id === categoriaPedida) ?? null;
  const seleccion = categoria?.id ?? TUYO;
  const [seleccionAnterior, setSeleccionAnterior] = useState(seleccion);

  if (seleccion !== seleccionAnterior) {
    setSeleccionAnterior(seleccion);
    setSubcategoria(null);
  }

  const ofertas = resultado?.ofertas;
  const visibles = useMemo(
    () => (ofertas ? ofertasVisibles(ofertas, { seleccion, subcategoria, texto }) : []),
    [ofertas, seleccion, subcategoria, texto],
  );

  const elegir = useCallback(
    (elegida: string) => (elegida === TUYO ? ir("ofertas") : ir("ofertas", { categoria: elegida })),
    [ir],
  );

  return {
    texto,
    buscado: texto.trim(),
    seleccion,
    categoria,
    subcategoria,
    visibles,
    setTexto,
    setSubcategoria,
    elegir,
  };
};

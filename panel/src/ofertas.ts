import { sinTildes } from "./productos";
import type { Oferta, ResultadoOfertas } from "./tipos";

export const TUYO = "tuyo";

interface FiltroOfertas {
  seleccion: string;
  subcategoria: string | null;
  texto: string;
}

export const esTuya = ({ vecesComprado, enProductos }: Oferta) => vecesComprado > 0 || enProductos;

export const ordenarTuyas = (ofertas: Oferta[]) =>
  ofertas
    .filter(esTuya)
    .sort(
      (a, b) =>
        b.vecesComprado - a.vecesComprado ||
        Number(b.enProductos) - Number(a.enProductos) ||
        a.nombre.localeCompare(b.nombre, "es"),
    );

export const contarTuyas = (ofertas: Oferta[]) => ofertas.filter(esTuya).length;

const tuyasPrimero = (ofertas: Oferta[]) => [...ordenarTuyas(ofertas), ...ofertas.filter((oferta) => !esTuya(oferta))];

export const ofertasVisibles = (ofertas: Oferta[], { seleccion, subcategoria, texto }: FiltroOfertas) => {
  const buscado = sinTildes(texto).trim();
  if (buscado) return tuyasPrimero(ofertas.filter(({ nombre }) => sinTildes(nombre).includes(buscado)));
  if (seleccion === TUYO) return ordenarTuyas(ofertas);
  return tuyasPrimero(
    ofertas.filter(
      (oferta) => oferta.categoriaId === seleccion && (!subcategoria || oferta.subcategoria === subcategoria),
    ),
  );
};

export const marcarEnLista = (resultado: ResultadoOfertas, plu: string): ResultadoOfertas => ({
  ...resultado,
  ofertas: resultado.ofertas.map((oferta) =>
    oferta.plu === plu ? { ...oferta, enLista: true, enProductos: true } : oferta,
  ),
});

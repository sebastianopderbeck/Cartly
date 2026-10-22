import { rutasDeAjustes } from "./ajustes.js";
import { rutasDeBusqueda } from "./busqueda.js";
import { rutasDeCorridas } from "./corridas.js";
import { rutasDeOfertas } from "./ofertas.js";
import { rutasDeProductos } from "./productos.js";
import { rutasDeReporte } from "./reporte.js";
import { crearRouter } from "./rutas.js";

export const crearApi = (contexto) =>
  crearRouter([
    ...rutasDeProductos(contexto),
    ...rutasDeAjustes(contexto),
    ...rutasDeReporte(contexto),
    ...rutasDeCorridas(contexto),
    ...rutasDeBusqueda(contexto),
    ...rutasDeOfertas(contexto),
  ]);

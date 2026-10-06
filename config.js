import { leerAjustes } from "./src/ajustes.js";
import {
  ARCHIVO_AJUSTES,
  ARCHIVO_PRODUCTOS,
  CARPETA_DATOS,
  PERFIL_CHROME,
  URL_CARRITO,
  URL_INICIO,
} from "./src/constantes.js";

const ajustes = await leerAjustes(ARCHIVO_AJUSTES);

export default {
  listaRecordatorios: ajustes.listaRecordatorios,
  sucursal: ajustes.sucursal,
  urlInicio: URL_INICIO,
  urlCarrito: URL_CARRITO,
  archivoProductos: ARCHIVO_PRODUCTOS,
  carpetaDatos: CARPETA_DATOS,
  chrome: {
    app: ajustes.appChrome,
    // Perfil de Chrome dedicado a las compras (queda logueado en Coto)
    perfil: PERFIL_CHROME,
    puerto: ajustes.puertoChrome,
  },
  esperaLoginMinutos: ajustes.esperaLoginMinutos,
  guardarNuevos: ajustes.guardarNuevos,
  pausaEntreProductosMs: ajustes.pausaEntreProductosMs,
  claveBusqueda: ajustes.claveBusqueda,
};

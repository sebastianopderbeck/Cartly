import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const raiz = path.dirname(fileURLToPath(import.meta.url));

export default {
  // Nombre de la lista en la app Recordatorios
  listaRecordatorios: "Compras",
  // Sucursal que Coto Digital usa para tu dirección de envío
  sucursal: "090",
  urlInicio: "https://www.coto.com.ar/",
  urlCarrito: "https://www.coto.com.ar/carrito",
  archivoProductos: path.join(raiz, "productos.json"),
  carpetaDatos: path.join(raiz, "data"),
  chrome: {
    app: "Google Chrome",
    // Perfil de Chrome dedicado a las compras (queda logueado en Coto)
    perfil: path.join(os.homedir(), "Library", "Application Support", "coto-cart-shortcut", "chrome"),
    puerto: 9333,
  },
  // Si no hay sesión iniciada, cuánto espera a que te loguees en la ventana de Chrome
  esperaLoginMinutos: 5,
  // Guarda en productos.json lo que encontró por búsqueda, marcado con "revisar": true
  guardarNuevos: true,
  pausaEntreProductosMs: 300,
  // Respaldo por si no se puede leer la clave pública de búsqueda desde el sitio
  claveBusqueda: null,
};

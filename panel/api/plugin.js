import path from "node:path";
import { ARCHIVO_AJUSTES, ARCHIVO_PRODUCTOS, CARPETA_DATOS, RAIZ } from "../../src/constantes.js";
import { crearClienteCoto } from "./coto.js";
import { crearCorridas } from "./corridas.js";
import { crearApi } from "./index.js";
import { crearOcupado } from "./ocupado.js";

export const panelApi = () => ({
  name: "coto-panel-api",
  configureServer: (server) => {
    const ocupado = crearOcupado();
    const corridas = crearCorridas({
      raiz: RAIZ,
      archivoLog: path.join(CARPETA_DATOS, "ultima-corrida.log"),
      ocupado,
    });
    const coto = crearClienteCoto({ archivoAjustes: ARCHIVO_AJUSTES });
    server.middlewares.use(
      crearApi({
        archivoProductos: ARCHIVO_PRODUCTOS,
        archivoAjustes: ARCHIVO_AJUSTES,
        carpetaDatos: CARPETA_DATOS,
        corridas,
        coto,
        ocupado,
      }),
    );
  },
});

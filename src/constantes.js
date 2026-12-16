import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
export const ARCHIVO_AJUSTES = path.join(RAIZ, "ajustes.json");
export const ARCHIVO_PRODUCTOS = path.join(RAIZ, "productos.json");
export const CARPETA_DATOS = path.join(RAIZ, "data");
export const URL_INICIO = "https://www.coto.com.ar/";
export const URL_CARRITO = "https://www.coto.com.ar/carrito";
export const PERFIL_CHROME = path.join(os.homedir(), "Library", "Application Support", "cartly", "chrome");
export const PUERTO_PANEL = 5273;
export const ETIQUETA_SERVIDOR_PANEL = "local.cartly.panel";
export const AGENTE_SERVIDOR_PANEL = path.join(os.homedir(), "Library", "LaunchAgents", `${ETIQUETA_SERVIDOR_PANEL}.plist`);

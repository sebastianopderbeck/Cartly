import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { ETIQUETA_SERVIDOR_PANEL, PUERTO_PANEL } from "./constantes.js";
import { notificar } from "./recordatorios.js";
import { arrancarServicio, asegurarPanel, urlPanel } from "./servidorPanel.js";

const url = urlPanel(PUERTO_PANEL);
const listo = await asegurarPanel({ url, arrancar: () => arrancarServicio(ETIQUETA_SERVIDOR_PANEL) }).catch(() => false);

if (!listo) {
  await notificar("No pude abrir el panel. Corré npm run acceso-directo o mirá data/panel.log", "Cartly");
  process.exit(1);
}

await promisify(execFile)("open", [url]);

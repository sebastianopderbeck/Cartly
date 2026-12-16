import path from "node:path";
import { AGENTE_SERVIDOR_PANEL, ETIQUETA_SERVIDOR_PANEL, RAIZ } from "./constantes.js";
import { instalarServicio, plistServidor } from "./servidorPanel.js";

await instalarServicio({
  etiqueta: ETIQUETA_SERVIDOR_PANEL,
  archivo: AGENTE_SERVIDOR_PANEL,
  contenido: plistServidor({ etiqueta: ETIQUETA_SERVIDOR_PANEL, script: path.join(RAIZ, "scripts", "servidor-panel.sh") }),
});

console.log(`Listo: launchd ya sabe levantar el panel (${AGENTE_SERVIDOR_PANEL}).`);

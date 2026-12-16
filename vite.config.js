import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { panelApi } from "./panel/api/plugin.js";
import { PUERTO_PANEL } from "./src/constantes.js";

export default defineConfig({
  root: "panel",
  plugins: [react(), panelApi()],
  server: { host: "127.0.0.1", port: PUERTO_PANEL, strictPort: true },
});

import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { panelApi } from "./panel/api/plugin.js";

export default defineConfig({
  root: "panel",
  plugins: [react(), panelApi()],
  server: { host: "127.0.0.1" },
});

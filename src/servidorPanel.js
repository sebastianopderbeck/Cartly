import { execFile } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { esperarHasta } from "./util.js";

const ejecutar = promisify(execFile);

const dominioUsuario = () => `gui/${process.getuid()}`;

const escaparXml = (texto) => texto.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

export const urlPanel = (puerto) => `http://127.0.0.1:${puerto}/`;

export const panelResponde = async (url) => {
  try {
    const respuesta = await fetch(new URL("api/ajustes", url), { signal: AbortSignal.timeout(2000) });
    return respuesta.ok;
  } catch {
    return false;
  }
};

export const asegurarPanel = async ({ url, arrancar, intentos = 60, intervaloMs = 250 }) => {
  if (await panelResponde(url)) return true;
  await arrancar();
  return esperarHasta(() => panelResponde(url), { intentos, intervaloMs });
};

export const plistServidor = ({ etiqueta, script }) => `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>${escaparXml(etiqueta)}</string>
  <key>ProgramArguments</key>
  <array>
    <string>/bin/zsh</string>
    <string>${escaparXml(script)}</string>
  </array>
  <key>RunAtLoad</key>
  <false/>
  <key>KeepAlive</key>
  <false/>
</dict>
</plist>
`;

export const instalarServicio = async ({ etiqueta, archivo, contenido }) => {
  await mkdir(path.dirname(archivo), { recursive: true });
  await writeFile(archivo, contenido);
  await ejecutar("launchctl", ["bootout", `${dominioUsuario()}/${etiqueta}`]).catch(() => undefined);
  const cargar = () => ejecutar("launchctl", ["bootstrap", dominioUsuario(), archivo]).then(() => true);
  if (!(await esperarHasta(cargar, { intentos: 10, intervaloMs: 300 }))) {
    throw new Error(`No pude cargar ${etiqueta} en launchd`);
  }
};

export const arrancarServicio = (etiqueta) => ejecutar("launchctl", ["kickstart", `${dominioUsuario()}/${etiqueta}`]);

import { mkdtemp } from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { crearRouter } from "../../panel/api/rutas.js";

export const carpetaTemporal = () => mkdtemp(path.join(os.tmpdir(), "coto-panel-"));

export const levantar = async (manejador) => {
  const servidor = http.createServer((req, res) =>
    manejador(req, res, () => {
      res.writeHead(418);
      res.end();
    }),
  );
  await new Promise((resolver) => servidor.listen(0, "127.0.0.1", resolver));
  const base = `http://127.0.0.1:${servidor.address().port}`;
  const pedir = async (metodo, ruta, cuerpo) => {
    const opciones =
      metodo === "GET"
        ? {}
        : { method: metodo, headers: { "Content-Type": "application/json", Origin: base }, body: JSON.stringify(cuerpo ?? {}) };
    const respuesta = await fetch(`${base}${ruta}`, opciones);
    return { status: respuesta.status, datos: await respuesta.json().catch(() => null) };
  };
  const cerrar = () => {
    servidor.closeAllConnections();
    return new Promise((resolver) => servidor.close(resolver));
  };
  return { base, pedir, cerrar };
};

export const levantarRutas = (rutas) => levantar(crearRouter(rutas));
